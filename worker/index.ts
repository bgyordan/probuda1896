// Cloudflare Worker: serves the static site (./dist) and handles /api/* —
// GitHub sign-in for the admin panel and the contact form.
import { EmailMessage } from 'cloudflare:email';
import { createMimeMessage, Mailbox } from 'mimetext';
import { load as yamlLoad } from 'js-yaml';

interface Env {
  ASSETS: Fetcher;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  MAIL?: SendEmail;
  CONTACT_TO?: string;   // verified destination address
  CONTACT_FROM?: string; // sender on the domain, e.g. forma@probuda-1896.bg
  TURNSTILE_SECRET?: string; // Cloudflare Turnstile secret (Worker secret); empty = check off
  REPO?: string;         // owner/name of the content repository
  USERS?: KVNamespace;   // admin panel: editors, sessions, saved GitHub key
  GITHUB_SAVE_TOKEN?: string; // long-lived fine-grained token (Contents: read/write on the repo) used for editors' saves
}

const SESSION = 'probuda_session';
const getCookie = (req: Request, name: string) =>
  new RegExp(`(?:^|;\\s*)${name}=([^;]+)`).exec(req.headers.get('Cookie') || '')?.[1];

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const page = (origin: string, status: 'success' | 'error', content: Record<string, string>) => {
  const msg = `authorization:github:${status}:${JSON.stringify(content)}`;
  return new Response(
    `<!doctype html><html lang="bg"><meta charset="utf-8"><body style="font-family:system-ui;padding:2rem"><p>${status === 'success' ? 'Влизане…' : 'Грешка при влизане: ' + esc(content.error || 'неизвестна причина') + '.'}</p>${status === 'error' ? '<p><a href="/admin/">Обратно към админ панела</a></p>' : ''}<script>
(() => {
  const origin = ${JSON.stringify(origin)};
  const msg = ${JSON.stringify(msg)};
  window.addEventListener('message', (e) => {
    if (e.origin === origin && e.data === 'authorizing:github') {
      window.opener && window.opener.postMessage(msg, origin);
    }
  });
  window.opener && window.opener.postMessage('authorizing:github', origin);
})();
</script></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Set-Cookie': 'cms_oauth_state=; Path=/api; Max-Age=0' } },
  );
};

const clean = (v: unknown, max: number) => String(v ?? '').replace(/\r/g, '').trim().slice(0, max);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function auth(request: Request, env: Env): Promise<Response> {
  if (!env.GITHUB_CLIENT_ID) return new Response('GITHUB_CLIENT_ID is not configured', { status: 500 });
  const url = new URL(request.url);
  // "s" prefix = sign-in for the simple admin panel (token kept in an HttpOnly cookie).
  const state = (url.searchParams.get('mode') === 'session' ? 's' : '') + crypto.randomUUID().replace(/-/g, '');
  const scope = url.searchParams.get('scope') === 'public_repo' ? 'public_repo' : 'repo';
  const gh = new URL('https://github.com/login/oauth/authorize');
  gh.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  gh.searchParams.set('redirect_uri', `${url.origin}/api/callback`);
  gh.searchParams.set('scope', scope);
  gh.searchParams.set('state', state);
  return new Response(null, {
    status: 302,
    headers: {
      Location: gh.toString(),
      'Set-Cookie': `cms_oauth_state=${state}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
    },
  });
}

async function callback(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookie = request.headers.get('Cookie') || '';
  const saved = /(?:^|;\s*)cms_oauth_state=(s?[a-f0-9]+)/.exec(cookie)?.[1];
  if (!code || !state || !saved || state !== saved) {
    return page(url.origin, 'error', { provider: 'github', error: 'изтекла или чужда сесия – отворете /admin/ и опитайте пак от същия адрес' });
  }
  const r = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'probuda-cms' },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: `${url.origin}/api/callback` }),
  });
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; error_description?: string };
  if (!j.access_token) return page(url.origin, 'error', { provider: 'github', error: !env.GITHUB_CLIENT_SECRET ? 'липсва GITHUB_CLIENT_SECRET в настройките на Worker-а' : (j.error_description || 'GitHub не върна ключ за достъп') });
  if (state.startsWith('s')) {
    if (!env.USERS) return new Response('USERS KV is not configured', { status: 500 });
    const repo = env.REPO || 'bgyordan/probuda1896';
    const [u, r] = await Promise.all([gh(j.access_token, 'user'), gh(j.access_token, `repos/${repo}`)]);
    const user = (await u.json().catch(() => ({}))) as { login?: string; name?: string; avatar_url?: string };
    const rj = (await r.json().catch(() => ({}))) as { permissions?: { push?: boolean } };
    const push = !!rj.permissions?.push;
    // A GitHub admin's key is kept so that editors who sign in with e-mail can save too.
    if (push) await env.USERS.put('svc:github', JSON.stringify({ token: j.access_token, login: user.login, at: Date.now() }));
    if (user.login) {
      const g = ((await env.USERS.get(`gh:${user.login}`, 'json')) as { lastLogin?: number } | null) || {};
      await env.USERS.put(`gh:${user.login}`, JSON.stringify({ prevLogin: g.lastLogin, lastLogin: Date.now() }));
      await logLogin(env.USERS, user.login, user.name || user.login, push, 'GitHub');
    }
    const sid = await newSession(env, { kind: 'github', token: j.access_token, login: user.login || '', name: user.name || user.login || '', avatar: user.avatar_url || '', push });
    const h = new Headers({ Location: '/admin/' });
    h.append('Set-Cookie', sessionCookie(sid));
    h.append('Set-Cookie', 'cms_oauth_state=; Path=/api; Max-Age=0');
    return new Response(null, { status: 302, headers: h });
  }
  // Sveltia ("Разширен режим") logins refresh the saved key too, so it is always the newest one.
  if (env.USERS) {
    const repo = env.REPO || 'bgyordan/probuda1896';
    const rr = await gh(j.access_token, `repos/${repo}`);
    const rj = (await rr.json().catch(() => ({}))) as { permissions?: { push?: boolean } };
    const ur = await gh(j.access_token, 'user');
    const user = (await ur.json().catch(() => ({}))) as { login?: string };
    if (rj.permissions?.push) await env.USERS.put('svc:github', JSON.stringify({ token: j.access_token, login: user.login, at: Date.now() }));
  }
  return page(url.origin, 'success', { provider: 'github', token: j.access_token });
}

const gh = (token: string, path: string, init: RequestInit = {}) =>
  fetch(`https://api.github.com/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'probuda-admin',
      'X-GitHub-Api-Version': '2022-11-28', ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });


// ---------- GitHub App: a permanent way for editors to save ----------
// Set up once from the admin panel (manifest flow): GitHub creates the app and hands its key
// straight to this Worker, so nobody has to copy tokens. Short-lived tokens are minted on demand.
type GhApp = { id: number; slug: string; pem: string; owner?: string };
const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === 'string' ? new TextEncoder().encode(b) : new Uint8Array(b);
  let bin = ''; for (const x of bytes) bin += String.fromCharCode(x);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
function derLen(n: number) { if (n < 128) return [n]; const out: number[] = []; while (n) { out.unshift(n & 255); n >>= 8; } return [0x80 | out.length, ...out]; }
const der = (tag: number, body: number[]) => [tag, ...derLen(body.length), ...body];
function pemToPkcs8(pem: string): Uint8Array {
  const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
  const raw = [...Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))];
  if (/BEGIN PRIVATE KEY/.test(pem)) return new Uint8Array(raw);
  // PKCS#1 -> PKCS#8
  const algo = der(0x30, [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00]);
  return new Uint8Array(der(0x30, [0x02, 0x01, 0x00, ...algo, ...der(0x04, raw)]));
}
async function appJwt(app: GhApp) {
  const key = await crypto.subtle.importKey('pkcs8', pemToPkcs8(app.pem), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const data = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(JSON.stringify({ iat: now - 60, exp: now + 540, iss: app.id }))}`;
  return `${data}.${b64url(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(data)))}`;
}
async function appToken(env: Env): Promise<string | null> {
  const kv = env.USERS; if (!kv) return null;
  const cached = await kv.get('ghapp:token');
  if (cached) return cached;
  const app = (await kv.get('ghapp', 'json')) as GhApp | null;
  if (!app) return null;
  try {
    const jwt = await appJwt(app);
    const inst = await gh(jwt, `repos/${env.REPO || 'bgyordan/probuda1896'}/installation`);
    if (!inst.ok) return null;
    const { id } = (await inst.json()) as { id: number };
    const tr = await gh(jwt, `app/installations/${id}/access_tokens`, { method: 'POST', body: '{}' });
    if (!tr.ok) return null;
    const { token } = (await tr.json()) as { token: string };
    await kv.put('ghapp:token', token, { expirationTtl: 50 * 60 });
    return token;
  } catch { return null; }
}

// ---------- admin panel: sessions, e-mail + password editors ----------
type Sess =
  | { kind: 'github'; token: string; login: string; name: string; avatar: string; push: boolean }
  | { kind: 'pw'; email: string; name: string; admin: boolean; units?: string[] };
// units: звената, които служителят може да редактира. Празно = може всичко (стар режим).
type User = { email: string; name: string; hash: string; salt: string; admin?: boolean; units?: string[]; created: number; lastLogin?: number; prevLogin?: number };

const DAY = 86400;
const SESSION_TTL = 30 * DAY;
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const randomHex = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sessionCookie = (sid: string) => `${SESSION}=${sid}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL}`;
// Вход с потребителско име (напр. galina) или с имейл – и двете се пазят с малки букви.
const normEmail = (e: unknown) => clean(e, 200).toLowerCase().replace(/\s/g, '');
const validLogin = (l: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(l) || /^[\p{L}\p{N}._\-]{3,40}$/u.test(l);
const loginProblem = (l: string) => !l ? 'Попълнете полето „Потребителско име“.' : l.length < 3 ? 'Потребителското име трябва да е поне 3 знака.' : l.length > 40 ? 'Потребителското име е твърде дълго (до 40 знака).' : 'Потребителското име може да съдържа само букви, цифри, точка, тире и долна черта (или да е имейл).';
const gitEmail = (l: string) => (l.includes('@') ? l : `${l}@users.probuda-1896.bg`);

// ---------- дневник и кошче ----------
// Ключовете започват с обърнато време, за да излизат най-новите първи. Данните са в metadata (до 1 KB),
// за да се чете целият списък с една заявка. Без IP адреси и устройства.
const LOG_TTL = 365 * DAY;
const TRASH_TTL = 30 * DAY;
const revTs = () => String(9_999_999_999_999 - Date.now()).padStart(13, '0');
async function logLogin(kv: KVNamespace, who: string, name: string, ok: boolean, via: 'парола' | 'GitHub') {
  try { await kv.put(`log:login:${revTs()}:${randomHex(3)}`, '', { expirationTtl: LOG_TTL, metadata: { t: Date.now(), who: who.slice(0, 60), name: name.slice(0, 80), ok, via } }); } catch {}
}
const TRASHABLE = /^src\/content\/(posts|events|documents|team|units)\/[^/]+\.(md|ya?ml)$/;

async function newSession(env: Env, s: Sess) {
  const sid = randomHex(32);
  await env.USERS!.put(`sess:${sid}`, JSON.stringify(s), { expirationTtl: SESSION_TTL });
  return sid;
}
async function hashPassword(password: string, saltHex: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = Uint8Array.from(saltHex.match(/../g)!.map((x) => parseInt(x, 16)));
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256));
}
function sameString(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const isAdmin = (s: Sess) => (s.kind === 'github' ? s.push : s.admin);
const publicUser = (u: User) => ({ email: u.email, name: u.name, admin: !!u.admin, units: u.admin ? [] : u.units || [], created: u.created, lastLogin: u.lastLogin || null });
const cleanUnits = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map(String).filter((x) => /^[a-z0-9-]{1,40}$/.test(x)))].slice(0, 20) : []);

// ---------- права по звена ----------
// Служител със звена може да променя само: страницата на своето звено, новини и събития,
// отбелязани само с негови звена, и да качва нови снимки/файлове. Всичко се проверява тук, на сървъра.
const b64text = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
function frontUnits(text: string): string[] {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  try { const d = (m ? yamlLoad(m[1]) : {}) as { units?: unknown }; return Array.isArray(d?.units) ? d.units.map(String) : []; } catch { return []; }
}
function yamlField(text: string, key: string): string {
  try { const d = yamlLoad(text) as Record<string, unknown>; return String(d?.[key] ?? ''); } catch { return ''; }
}
async function unitGuard(token: string, repo: string, units: string[], method: string, sub: string, body: string | undefined): Promise<string | null> {
  const NO = 'Нямате права да променяте това. Можете да редактирате само страницата и новините на своето звено.';
  const m = /^contents\/(.+)$/.exec(sub.split('?')[0]);
  if (!m) return NO;
  const path = decodeURIComponent(m[1]);
  if (path.includes('..')) return NO;
  const b = body ? (JSON.parse(body) as { content?: string; sha?: string }) : {};
  const current = async () => {
    const r = await gh(token, `repos/${repo}/contents/${m[1]}`);
    if (!r.ok) return null;
    const j = (await r.json()) as { content?: string };
    return j.content ? b64text(j.content) : null;
  };
  // Нови снимки и файлове – да, подмяна на съществуващи – не.
  if (/^public\/uploads\/[^/]+(\/[^/]+)*$/.test(path)) return method === 'PUT' && !b.sha ? null : NO;
  // Страницата на собственото звено (без смяна на адреса ѝ).
  const um = /^src\/content\/units\/([a-z0-9-]+)\.yml$/.exec(path);
  if (um) {
    if (method !== 'PUT' || !units.includes(um[1]) || !b.content) return NO;
    const old = await current();
    if (old !== null && yamlField(old, 'page') !== yamlField(b64text(b.content), 'page')) return 'Адресът на страницата на звеното може да се смени само от администратор.';
    return null;
  }
  // Новини и събития на звеното.
  if (/^src\/content\/(posts|events)\/[^/]+\.md$/.test(path)) {
    if (method === 'PUT') {
      const next = b.content ? frontUnits(b64text(b.content)) : [];
      if (!next.length || next.some((u) => !units.includes(u))) return 'Изберете своето звено в „Звено“, преди да запишете.';
    }
    if (method === 'DELETE' || b.sha) {
      const old = await current();
      if (old !== null && !frontUnits(old).some((u) => units.includes(u))) return 'Това е новина на друго звено – не можете да я променяте.';
    }
    return null;
  }
  return NO;
}

async function adminApi(request: Request, env: Env, pathname: string): Promise<Response> {
  const url = new URL(request.url);
  if (request.method !== 'GET') {
    const origin = request.headers.get('Origin');
    if (!origin || new URL(origin).host !== url.host || request.headers.get('X-Probuda') !== '1') return json({ error: 'Bad origin' }, 403);
  }
  const kv = env.USERS;
  if (!kv) return json({ error: 'Хранилището за потребители още не е настроено.' }, 503);
  const sid = getCookie(request, SESSION);
  const body = async () => ((await request.json().catch(() => ({}))) as Record<string, unknown>);

  if (pathname === '/api/logout') {
    if (sid && /^[a-f0-9]{64}$/.test(sid)) await kv.delete(`sess:${sid}`);
    return new Response('{}', { headers: { 'Content-Type': 'application/json', 'Set-Cookie': `${SESSION}=; Path=/api; Max-Age=0` } });
  }

  if (pathname === '/api/login' && request.method === 'POST') {
    const b = await body();
    const email = normEmail(b.email);
    const password = String(b.password ?? '');
    const failKey = `fail:${email}`;
    const fails = Number((await kv.get(failKey)) || 0);
    if (fails >= 8) return json({ error: 'Твърде много неуспешни опита. Опитайте пак след 15 минути.' }, 429);
    const u = email && ((await kv.get(`user:${email}`, 'json')) as User | null);
    const ok = !!u && sameString(await hashPassword(password, u.salt), u.hash);
    if (!ok || !u) {
      await kv.put(failKey, String(fails + 1), { expirationTtl: 900 });
      await logLogin(kv, email || '(празно)', u ? u.name : '', false, 'парола');
      return json({ error: 'Грешно потребителско име или парола.' }, 401);
    }
    await kv.delete(failKey);
    await logLogin(kv, u.email, u.name, true, 'парола');
    u.prevLogin = u.lastLogin; u.lastLogin = Date.now();
    await kv.put(`user:${u.email}`, JSON.stringify(u));
    const newSid = await newSession(env, { kind: 'pw', email: u.email, name: u.name, admin: !!u.admin, units: u.admin ? [] : u.units || [] });
    return new Response('{"ok":true}', { headers: { 'Content-Type': 'application/json', 'Set-Cookie': sessionCookie(newSid) } });
  }

  if (pathname === '/api/github-app/created') {
    // Coming back from github.com: the one-time state proves the admin started this.
    const code = url.searchParams.get('code') || '';
    const state = url.searchParams.get('state') || '';
    if (!/^[a-f0-9]{32}$/.test(state) || !(await kv.get(`ghapp-state:${state}`)) || !/^[\w-]+$/.test(code)) return new Response('Невалидна заявка. Опитайте пак от админ панела.', { status: 400 });
    await kv.delete(`ghapp-state:${state}`);
    const r = await fetch(`https://api.github.com/app-manifests/${code}/conversions`, { method: 'POST', headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'probuda-admin' } });
    const j = (await r.json().catch(() => ({}))) as { id?: number; slug?: string; pem?: string; owner?: { login?: string } };
    if (!j.id || !j.pem || !j.slug) return new Response('GitHub не върна ключ. Опитайте пак от админ панела.', { status: 502 });
    await kv.put('ghapp', JSON.stringify({ id: j.id, slug: j.slug, pem: j.pem, owner: j.owner?.login }));
    await kv.delete('ghapp:token');
    return Response.redirect(`https://github.com/apps/${j.slug}/installations/new`, 302);
  }
  if (pathname === '/api/github-app/installed') {
    await kv.delete('ghapp:token');
    return Response.redirect(`${url.origin}/admin/#/users`, 302);
  }

  const sess = sid && /^[a-f0-9]{64}$/.test(sid) ? ((await kv.get(`sess:${sid}`, 'json')) as Sess | null) : null;
  if (!sess) return json({ error: 'login' }, 401);
  const repo = env.REPO || 'bgyordan/probuda1896';

  if (pathname === '/api/me') {
    if (sess.kind === 'github') {
      if (!sess.push) return json({ error: 'noaccess', login: sess.login }, 403);
      const g = (await kv.get(`gh:${sess.login}`, 'json')) as { prevLogin?: number } | null;
      return json({ kind: 'github', login: sess.login, name: sess.name, avatar: sess.avatar, admin: true, repo, prevLogin: g?.prevLogin || null });
    }
    const u = (await kv.get(`user:${sess.email}`, 'json')) as User | null;
    if (!u) { await kv.delete(`sess:${sid}`); return json({ error: 'login' }, 401); }
    return json({ kind: 'pw', login: u.email, name: u.name, avatar: '', admin: !!u.admin, units: u.admin ? [] : u.units || [], repo, prevLogin: u.prevLogin || null });
  }


  if (pathname === '/api/github-app/setup') {
    if (!isAdmin(sess)) return json({ error: 'Само администратор.' }, 403);
    const state = randomHex(16);
    await kv.put(`ghapp-state:${state}`, '1', { expirationTtl: 1800 });
    const o = url.origin;
    const manifest = {
      name: `probuda-1896-site-${randomHex(2)}`, url: o, public: true,
      hook_attributes: { url: `${o}/api/none`, active: false },
      redirect_url: `${o}/api/github-app/created`, setup_url: `${o}/api/github-app/installed`,
      default_permissions: { contents: 'write', actions: 'read', metadata: 'read' },
    };
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const html = `<!doctype html><meta charset="utf-8"><title>GitHub</title><body style="font-family:system-ui;padding:40px;color:#13396a">
<p>Пренасочване към GitHub…</p>
<form id="f" method="post" action="https://github.com/settings/apps/new?state=${state}"><input type="hidden" name="manifest" value="${esc(JSON.stringify(manifest))}"><button>Продължи</button></form>
<script>document.getElementById('f').submit()</script>`;
    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }

  if (pathname === '/api/password' && request.method === 'POST') {
    if (sess.kind !== 'pw') return json({ error: 'Паролата се сменя само за вход с имейл.' }, 400);
    const b = await body();
    const u = (await kv.get(`user:${sess.email}`, 'json')) as User | null;
    if (!u || !sameString(await hashPassword(String(b.old ?? ''), u.salt), u.hash)) return json({ error: 'Старата парола е грешна.' }, 400);
    const pw = String(b.password ?? '');
    if (pw.length < 8) return json({ error: 'Новата парола трябва да е поне 8 знака.' }, 400);
    u.salt = randomHex(16); u.hash = await hashPassword(pw, u.salt);
    await kv.put(`user:${u.email}`, JSON.stringify(u));
    return json({ ok: true });
  }

  if (pathname === '/api/log/logins') {
    if (!isAdmin(sess)) return json({ error: 'Само администратор.' }, 403);
    const list = await kv.list({ prefix: 'log:login:', limit: 300 });
    return json({ items: list.keys.map((k) => k.metadata).filter(Boolean) });
  }
  if (pathname === '/api/trash' && request.method === 'GET') {
    if (!isAdmin(sess)) return json({ error: 'Само администратор.' }, 403);
    const list = await kv.list({ prefix: 'trash:', limit: 200 });
    return json({ items: list.keys.map((k) => ({ key: k.name, ...(k.metadata as object) })) });
  }
  if (pathname === '/api/trash/restore' && request.method === 'POST') {
    if (!isAdmin(sess)) return json({ error: 'Само администратор.' }, 403);
    const b = await body();
    const key = String(b.key || '');
    if (!key.startsWith('trash:')) return json({ error: 'Няма такъв запис.' }, 400);
    const item = (await kv.get(key, 'json')) as { path: string; text: string; title: string } | null;
    if (!item || !TRASHABLE.test(item.path)) return json({ error: 'Записът вече не е в кошчето.' }, 404);
    const svc = (await kv.get('svc:github', 'json')) as { token?: string } | null;
    const token = sess.kind === 'github' ? sess.token : env.GITHUB_SAVE_TOKEN || (await appToken(env)) || svc?.token;
    if (!token) return json({ error: 'Записването още не е настроено.' }, 503);
    let bin = ''; for (const x of new TextEncoder().encode(item.text)) bin += String.fromCharCode(x);
    const content = btoa(bin);
    // Ако на същото място вече има друг файл, възстановяваме до него с „-2“, „-3“…
    let path = item.path;
    for (let n = 2; n < 20; n++) {
      const ex = await gh(token, `repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`);
      if (ex.status === 404) break;
      path = item.path.replace(/(\.[^.]+)$/, `-${n}$1`);
    }
    const r = await gh(token, `repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`, { method: 'PUT', body: JSON.stringify({ message: `Възстановено: ${item.title} (${sess.name})`, content, ...(sess.kind === 'pw' ? { author: { name: sess.name, email: gitEmail(sess.email) } } : {}) }) });
    if (!r.ok) return json({ error: 'GitHub не прие възстановяването. Опитайте пак.' }, 502);
    await kv.delete(key);
    return json({ ok: true, path });
  }

  if (pathname === '/api/users') {
    if (!isAdmin(sess)) return json({ error: 'Само администратор може да управлява служителите.' }, 403);
    if (request.method === 'GET') {
      const list = await kv.list({ prefix: 'user:' });
      const users = (await Promise.all(list.keys.map((k) => kv.get(k.name, 'json')))).filter(Boolean) as User[];
      const svc = (await kv.get('svc:github', 'json')) as { login?: string; at?: number } | null;
      return json({ users: users.map(publicUser).sort((a, b) => a.name.localeCompare(b.name)), saver: svc ? { login: svc.login, at: svc.at } : null, permanent: !!env.GITHUB_SAVE_TOKEN || !!(await appToken(env)), appSlug: ((await kv.get('ghapp', 'json')) as GhApp | null)?.slug || null });
    }
    if (request.method === 'POST') {
      const b = await body();
      const email = normEmail(b.email);
      if (!validLogin(email)) return json({ error: loginProblem(email) }, 400);
      const name = clean(b.name, 80).replace(/\n/g, ' ') || email;
      const existing = (await kv.get(`user:${email}`, 'json')) as User | null;
      const pw = String(b.password ?? '');
      if (!existing && pw.length < 8) return json({ error: 'Паролата трябва да е поне 8 знака.' }, 400);
      if (pw && pw.length < 8) return json({ error: 'Паролата трябва да е поне 8 знака.' }, 400);
      if (sess.kind === 'pw' && sess.email === email && !b.admin) return json({ error: 'Не можете да махнете собствените си права на администратор.' }, 400);
      const u: User = existing || { email, name, hash: '', salt: '', created: Date.now() };
      u.name = name; u.admin = !!b.admin; u.units = u.admin ? [] : cleanUnits(b.units);
      if (pw) { u.salt = randomHex(16); u.hash = await hashPassword(pw, u.salt); }
      await kv.put(`user:${email}`, JSON.stringify(u));
      return json({ ok: true, user: publicUser(u) });
    }
    if (request.method === 'DELETE') {
      const email = normEmail(url.searchParams.get('email'));
      if (sess.kind === 'pw' && sess.email === email) return json({ error: 'Не можете да изтриете собствения си профил.' }, 400);
      await kv.delete(`user:${email}`);
      return json({ ok: true });
    }
    return json({ error: 'Method' }, 405);
  }

  if (!pathname.startsWith('/api/repo/')) return json({ error: 'Not found' }, 404);
  const sub = pathname.slice('/api/repo/'.length);
  if (!/^(contents\/|git\/trees\/|actions\/runs|commits)/.test(sub) || sub.includes('..')) return json({ error: 'Not allowed' }, 403);
  if (!['GET', 'PUT', 'DELETE'].includes(request.method)) return json({ error: 'Method' }, 405);
  let token: string;
  if (sess.kind === 'github') {
    if (!sess.push) return json({ error: 'noaccess', login: sess.login }, 403);
    token = sess.token;
  } else {
    const svc = (await kv.get('svc:github', 'json')) as { token?: string } | null;
    const t = env.GITHUB_SAVE_TOKEN || (await appToken(env)) || svc?.token;
    if (!t) return json({ error: 'Записването още не е настроено. Моля, кажете на администратора.' }, 503);
    token = t;
  }
  let reqBody: string | undefined;
  if (request.method !== 'GET') {
    reqBody = await request.text();
    if (sess.kind === 'pw') {
      // Правата се взимат от профила (не от сесията), за да важат веднага след промяна.
      const u = (await kv.get(`user:${sess.email}`, 'json')) as User | null;
      if (!u) return json({ error: 'login' }, 401);
      const units = u.admin ? [] : u.units || [];
      if (units.length) {
        const why = await unitGuard(token, repo, units, request.method, sub, reqBody);
        if (why) return json({ error: why }, 403);
      }
      // Record who made the change.
      const b = JSON.parse(reqBody || '{}');
      b.message = `${b.message || 'Промяна'} (${sess.name})`;
      b.author = { name: sess.name, email: gitEmail(sess.email) };
      reqBody = JSON.stringify(b);
    }
  }
  // Преди изтриване пазим копие в кошчето за 30 дни.
  const delPath = request.method === 'DELETE' && /^contents\//.test(sub) ? decodeURIComponent(sub.slice('contents/'.length)) : '';
  if (delPath && TRASHABLE.test(delPath)) {
    try {
      const cur = await gh(token, `repos/${repo}/${sub}`);
      if (cur.ok) {
        const cj = (await cur.json()) as { content?: string };
        const text = new TextDecoder().decode(Uint8Array.from(atob((cj.content || '').replace(/\s/g, '')), (c) => c.charCodeAt(0)));
        const title = (/^(?:title|name):\s*"?(.+?)"?\s*$/m.exec(text)?.[1] || delPath.split('/').pop() || '').slice(0, 120);
        const kind = delPath.split('/')[2];
        await kv.put(`trash:${revTs()}:${randomHex(3)}`, JSON.stringify({ path: delPath, text, title }), { expirationTtl: TRASH_TTL, metadata: { t: Date.now(), title, kind, who: sess.name } });
      }
    } catch {}
  }
  let res = await gh(token, `repos/${repo}/${sub}${url.search}`, { method: request.method, body: reqBody });
  // The long-lived token failed (revoked/expired): fall back to the last admin's GitHub key.
  if (res.status === 401 && sess.kind === 'pw') {
    await kv.delete('ghapp:token');
    const svc = (await kv.get('svc:github', 'json')) as { token?: string } | null;
    if (svc?.token && svc.token !== token) res = await gh(svc.token, `repos/${repo}/${sub}${url.search}`, { method: request.method, body: reqBody });
  }
  if (res.status === 401 && sess.kind === 'pw') return json({ error: 'Записването временно не работи (изтекъл ключ към GitHub). Не затваряйте страницата и кажете на администратора.' }, 503);
  return new Response(res.body, { status: res.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

function looksLikeSpam(text: string): boolean {
  const links = (text.match(/https?:\/\/|www\./gi) || []).length;
  if (links > 2) return true;
  if (/\[url[=\]]|<a\s+href/i.test(text)) return true;
  // Links in a message with no Cyrillic at all are almost always spam on this Bulgarian site.
  if (links > 0 && !/[\u0400-\u04FF]/.test(text)) return true;
  return false;
}

async function turnstileOk(secret: string, token: unknown, request: Request): Promise<boolean> {
  if (typeof token !== 'string' || !token) return false;
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) body.append('remoteip', ip);
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const j = (await r.json()) as { success?: boolean };
    return j.success === true;
  } catch {
    return true; // Turnstile itself is down: don't block real people; the other checks still apply.
  }
}

async function contact(request: Request, env: Env): Promise<Response> {
  const origin = request.headers.get('Origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: 'Bad origin' }, 403);
  const f = await request.formData().catch(() => null);
  if (!f) return json({ error: 'Bad request' }, 400);
  // Bots get a fake "ok" so they don't learn what stopped them.
  if (clean(f.get('website'), 100)) return json({ ok: true }); // honeypot
  const t = Number(f.get('t'));
  if (!t || Date.now() - t < 3000) return json({ ok: true }); // posted without the page's script, or faster than a human
  const name = clean(f.get('name'), 120).replace(/\n/g, ' ');
  const email = clean(f.get('email'), 200).replace(/\s/g, '');
  const phone = clean(f.get('phone'), 40).replace(/\n/g, ' ');
  const subject = clean(f.get('subject'), 200).replace(/\n/g, ' ');
  const message = clean(f.get('message'), 5000);
  if (!name || !message || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Моля, попълнете задължителните полета.' }, 400);
  if (!env.MAIL || !env.CONTACT_TO || !env.CONTACT_FROM) return json({ error: 'Формата още не е настроена.' }, 503);
  if (looksLikeSpam(`${name} ${subject} ${message}`)) return json({ ok: true });
  if (env.TURNSTILE_SECRET && !(await turnstileOk(env.TURNSTILE_SECRET, f.get('cf-turnstile-response'), request))) {
    return json({ error: 'Моля, потвърдете, че не сте робот, и опитайте отново.' }, 403);
  }

  const msg = createMimeMessage();
  msg.setSender({ name: 'Сайт probuda-1896.bg', addr: env.CONTACT_FROM });
  msg.setRecipient(env.CONTACT_TO);
  msg.setHeader('Reply-To', new Mailbox({ name: name.replace(/[<>",]/g, ''), addr: email }));
  msg.setSubject(`Съобщение от сайта: ${subject || name}`);
  msg.addMessage({
    contentType: 'text/plain',
    data: `Име: ${name}\nИмейл: ${email}\nТелефон: ${phone || '-'}\nТема: ${subject || '-'}\n\n${message}\n`,
  });
  try {
    await env.MAIL.send(new EmailMessage(env.CONTACT_FROM, env.CONTACT_TO, msg.asRaw()));
  } catch {
    return json({ error: 'Изпращането не успя.' }, 502);
  }
  return json({ ok: true });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname, hostname } = new URL(request.url);
    // One address for everything (sign-in only works on probuda-1896.bg).
    if (hostname === 'www.probuda-1896.bg') { const u = new URL(request.url); u.hostname = 'probuda-1896.bg'; return Response.redirect(u.toString(), 301); }
    if (pathname === '/api/auth' && request.method === 'GET') return auth(request, env);
    if (pathname === '/api/callback' && request.method === 'GET') return callback(request, env);
    if (pathname === '/api/contact' && request.method === 'POST') return contact(request, env);
    if (['/api/me', '/api/logout', '/api/login', '/api/password', '/api/users'].includes(pathname) || pathname.startsWith('/api/repo/') || pathname.startsWith('/api/github-app/')) return adminApi(request, env, pathname);
    if (pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    if (pathname === '/admin/pro/config.yml') {
      // Sign-in must go through the domain the admin is opened on (workers.dev preview or probuda-1896.bg).
      const res = await env.ASSETS.fetch(request);
      const origin = new URL(request.url).origin;
      const text = (await res.text()).replace(/^(\s*base_url:).*$/m, `$1 ${origin}`);
      return new Response(text, { headers: { 'Content-Type': 'text/yaml; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

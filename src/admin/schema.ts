// What can be edited, described in plain Bulgarian.
import type { Field } from './forms';

export const CATEGORIES = ['Актуално', 'Важни обяви', 'Моменти от нашата работа', 'Събития'];
// Звената идват от сайта (вградени в страницата на админ панела при публикуване).
export type UnitInfo = { id: string; name: string; short: string; page: string; color: string };
export const UNITS: UnitInfo[] = (() => { try { return JSON.parse(document.getElementById('units-data')?.textContent || '[]'); } catch { return []; } })();
export const unitOptions = (only?: string[]) => UNITS.filter((u) => !only?.length || only.includes(u.id)).map((u) => ({ value: u.id, label: u.short, color: u.color }));
export const TEAM_GROUPS = ['Настоятелство', 'Администрация', 'Специалисти'].map((g) => ({ value: g, label: g }));

const TITLE_HINT = 'Думи между *звездички* излизат в цветен курсив.';
const label: Field = { key: 'label', label: 'Малък надпис над секцията', type: 'text' };
const heading: Field = { key: 'heading', label: 'Заглавие', type: 'text', hint: TITLE_HINT };
const buttons: Field = { key: 'buttons', label: 'Бутони', type: 'list', itemLabel: 'Бутон', fields: [
  { key: 'text', label: 'Надпис на бутона', type: 'text' },
  { key: 'link', label: 'Води към', type: 'text', placeholder: '/kontakti/' },
] };
const stats: Field = { key: 'stats', label: 'Числа', type: 'list', itemLabel: 'Число', fields: [
  { key: 'value', label: 'Число', type: 'text', placeholder: '90+' },
  { key: 'label', label: 'Какво означава', type: 'text' },
] };

export const SECTION_TYPES: Record<string, { name: string; icon: string; desc: string; fields: Field[] }> = {
  text: { name: 'Текст', icon: '📝', desc: 'Заглавие и текст, по желание с каре отстрани', fields: [
    label, heading, { key: 'body', label: 'Текст', type: 'rich' },
    { key: 'aside_big', label: 'Каре отстрани: голямо число', type: 'text' },
    { key: 'aside_title', label: 'Каре отстрани: заглавие', type: 'text' },
    { key: 'aside_items', label: 'Каре отстрани: списък', type: 'strings', addLabel: 'Добави точка' },
    { key: 'aside_contacts', label: 'Покажи телефона и имейла в карето', type: 'bool' },
    { key: 'aside_note', label: 'Каре отстрани: бележка', type: 'textarea' },
    { key: 'facts', label: 'Каре отстрани: кратка информация', type: 'list', itemLabel: 'Ред', summary: (o: any) => [o.label, o.value].filter(Boolean).join(': '), fields: [
      { key: 'label', label: 'Какво', type: 'text', placeholder: 'Репетиции' },
      { key: 'value', label: 'Стойност', type: 'text', placeholder: 'Вторник и четвъртък, 18:00' },
    ] },
  ] },
  cards: { name: 'Карти', icon: '🗂', desc: 'Няколко карти с заглавие и кратък текст', fields: [
    label, heading, { key: 'intro', label: 'Въвеждащ текст', type: 'rich', small: true },
    { key: 'style', label: 'Вид на картите', type: 'select', options: [
      { value: 'plain', label: 'Обикновени' }, { value: 'numbered', label: 'С номера 01, 02, 03…' },
      { value: 'links', label: 'Връзки със стрелка' }, { value: 'arches', label: 'Снимка или икона в рамка' }, { value: 'groups', label: 'Колективи (кръгче с буква)' }, { value: 'calendar', label: 'Календар (билети)' }, { value: 'steps', label: 'Големи карти (Включи се)' }] },
    { key: 'columns', label: 'Карти на ред', type: 'select', options: [{ value: 3, label: '3' }, { value: 2, label: '2' }, { value: 4, label: '4' }, { value: 6, label: '6' }] },
    { key: 'items', label: 'Карти', type: 'list', itemLabel: 'Карта', fields: [
      { key: 'meta', label: 'Малък надпис (по желание)', type: 'text' },
      { key: 'title', label: 'Заглавие', type: 'text' },
      { key: 'text', label: 'Текст', type: 'textarea' },
      { key: 'link', label: 'Води към (по желание)', type: 'text', placeholder: '/kontakti/' },
      { key: 'image', label: 'Снимка (за вид „Снимка или икона“)', type: 'image' },
      { key: 'icon', label: 'Икона, ако няма снимка', type: 'select', options: [
        { value: '', label: '—' }, { value: 'folk', label: 'Шевица' }, { value: 'theatre', label: 'Театрални маски' }, { value: 'book', label: 'Книга' },
        { value: 'needle', label: 'Игла и конец' }, { value: 'star', label: 'Звезда' }, { value: 'drop', label: 'Капка вода' }, { value: 'music', label: 'Ноти' }, { value: 'sun', label: 'Слънце' }] },
    ] },
    { key: 'note', label: 'Бележка под картите', type: 'text' },
  ] },
  spotlight: { name: 'Прожектор (театър)', icon: '🎭', desc: 'Тъмна секция със завеса – за нещо, с което се гордеем', fields: [
    label, heading, { key: 'body', label: 'Текст', type: 'rich' },
    { key: 'facts', label: 'Табелки вдясно', type: 'list', itemLabel: 'Табелка', summary: (o: any) => [o.label, o.value].filter(Boolean).join(': '), fields: [
      { key: 'label', label: 'Малък надпис', type: 'text' }, { key: 'value', label: 'Текст', type: 'text' }] },
    buttons] },
  units: { name: 'Звената', icon: '🎭', desc: 'Картите на всички звена (театър, фолклор…) – попълват се сами', fields: [label, heading] },
  stats: { name: 'Числа', icon: '🔢', desc: 'Големи числа с кратко описание', fields: [label, heading, stats] },
  mission: { name: 'Тъмно каре', icon: '🟩', desc: 'Тъмнозелено каре с текст и числа', fields: [label, heading, { key: 'text', label: 'Текст', type: 'textarea' }, stats] },
  list: { name: 'Списък', icon: '📋', desc: 'Номериран списък или етикети', fields: [
    label, heading,
    { key: 'style', label: 'Вид', type: 'select', options: [{ value: 'values', label: 'Номериран списък' }, { value: 'chips', label: 'Етикети' }] },
    { key: 'items', label: 'Точки', type: 'strings', addLabel: 'Добави точка' },
  ] },
  quote: { name: 'Цитат', icon: '❝', desc: 'Голям цитат в средата', fields: [
    { key: 'text', label: 'Цитат', type: 'textarea' },
    { key: 'cite', label: 'Подпис под цитата (по желание)', type: 'text' }, buttons,
  ] },
  timeline: { name: 'Хронология', icon: '📜', desc: 'Години или дати с текст – за „История“ и „Традиции“', fields: [
    label, heading,
    { key: 'style', label: 'Вид', type: 'select', options: [{ value: 'years', label: 'Години (История)' }, { value: 'calendar', label: 'Дати (Традиции)' }] },
    { key: 'items', label: 'Точки', type: 'list', itemLabel: 'Точка', summary: (o: any) => [o.meta, o.title].filter(Boolean).join(' – '), fields: [
      { key: 'meta', label: 'Година или дата', type: 'text', placeholder: '1927 или 24 юни / Еньовден' },
      { key: 'title', label: 'Заглавие', type: 'text' },
      { key: 'text', label: 'Текст', type: 'rich' },
      { key: 'song_title', label: 'Песен: заглавие (по желание)', type: 'text' },
      { key: 'song', label: 'Песен: текст (всеки стих на нов ред)', type: 'textarea' },
      { key: 'link', label: 'Връзка „Прочети повече“ (по желание)', type: 'text', placeholder: '/автентично-лазаруване/' },
    ] },
  ] },
  gallery: { name: 'Галерия', icon: '🖼', desc: 'Снимки с надписи; кликване ги отваря на цял екран', fields: [
    label, heading,
    { key: 'images', label: 'Снимки', type: 'list', itemLabel: 'Снимка', summary: (o: any) => o.caption || '', fields: [
      { key: 'src', label: 'Снимка', type: 'image' },
      { key: 'caption', label: 'Надпис (по желание)', type: 'text' },
    ] },
  ] },
  cta: { name: 'Зелено каре с бутон', icon: '📣', desc: 'Призив за действие с бутон', fields: [
    heading, { key: 'text', label: 'Текст', type: 'textarea' }, buttons,
    { key: 'contacts', label: 'Покажи телефона и имейла', type: 'bool' },
  ] },
  team: { name: 'Екипът', icon: 'users', desc: 'Показва хората от раздел „Екип“', fields: [label, heading, { key: 'group', label: 'Само група (празно = всички)', type: 'select', options: [{ value: '', label: 'Всички' }, ...TEAM_GROUPS] }, { key: 'profiles', label: 'Покажи и пълните биографии', type: 'bool' }] },
  documents: { name: 'Документите', icon: 'file', desc: 'Показва файловете от раздел „Документи“', fields: [label, heading] },
  posts: { name: 'Последни новини', icon: 'news', desc: 'Показва последните новини', fields: [
    label, heading, { key: 'count', label: 'Колко да се показват', type: 'number' },
    { key: 'filters', label: 'Покажи бутони за категориите', type: 'bool' },
    { key: 'empty', label: 'Текст, когато още няма новини (празно = секцията се скрива)', type: 'text' },
  ] },
  events: { name: 'Събития', icon: 'calendar', desc: 'Показва предстоящите събития (отминалите се скриват сами)', fields: [
    label, heading, { key: 'count', label: 'Колко да се показват (празно = всички)', type: 'number' },
    { key: 'empty', label: 'Текст, когато няма предстоящи събития', type: 'text' },
  ] },
  contact: { name: 'Контакти и форма', icon: '✉️', desc: 'Адрес, телефони, работно време, форма и карта (данните са в „Контакти и меню“)', fields: [
    label, heading, { key: 'form', label: 'Покажи формата за съобщение (без нея – адрес и карта един до друг)', type: 'bool' },
  ] },
};

export const HERO_FIELDS: Field[] = [
  { key: 'label', label: 'Малък надпис над заглавието', type: 'text' },
  { key: 'title', label: 'Голямо заглавие', type: 'text', hint: TITLE_HINT, big: true },
  { key: 'subtitle', label: 'Подзаглавие', type: 'text' },
  { key: 'text', label: 'Текст до заглавието', type: 'rich', small: true },
  { key: 'image', label: 'Снимка в кръга (само за началната страница)', type: 'image' },
  { key: 'watermark', label: 'Ред под заглавието (напр. от 1896 година)', type: 'text' },
  buttons,
];

export const PAGES: { file: string; name: string; url: string }[] = [
  { file: 'home', name: 'Начало', url: '/' },
  { file: 'vklyuchi-se', name: 'Включи се', url: '/vklyuchi-se/' },
  { file: 'za-nas', name: 'За читалището', url: '/za-nas/' },
  { file: 'istoriq', name: 'История', url: '/istoriq/' },
  { file: 'rakovodstvo', name: 'Екип', url: '/ръководство/' },
  { file: 'dokumenti', name: 'Документи', url: '/документи/' },
  { file: 'daritelstvo', name: 'Дарителство', url: '/дарителство/' },
  { file: 'dejnosti', name: 'Дейности', url: '/dejnosti/' },
  { file: 'novini', name: 'Новини', url: '/novini/' },
  { file: 'galeria', name: 'Галерия', url: '/галерия/' },
  { file: 'kontakti', name: 'Контакти', url: '/kontakti/' },
  { file: 'poveritelnost', name: 'Поверителност', url: '/poveritelnost/' },
];

export type Coll = {
  key: string; name: string; one: string; dir: string; ext: 'md' | 'yml'; icon: string; addLabel: string;
  titleKey: string; dateKey?: string; imageKey?: string; url?: (id: string, data: Record<string, any>) => string; sortKey: string; sortDesc?: boolean;
  fields: Field[]; bodyLabel?: string; defaults: () => Record<string, any>;
};

export const COLLECTIONS: Coll[] = [
  { key: 'posts', name: 'Новини', one: 'новина', dir: 'src/content/posts', ext: 'md', icon: 'news', addLabel: 'Напиши новина',
    titleKey: 'title', dateKey: 'date', imageKey: 'image', url: (id) => `/${id}/`, sortKey: 'date', sortDesc: true,
    bodyLabel: 'Текст на новината',
    defaults: () => ({ date: new Date().toISOString().slice(0, 10), categories: ['Актуално'] }),
    fields: [
      { key: 'title', label: 'Заглавие', type: 'text', big: true, placeholder: 'Напишете заглавие…' },
      { key: 'date', label: 'Дата', type: 'date' },
      { key: 'units', label: 'Звено', type: 'chips', options: [], hint: 'От кое звено е новината – театър, фолклор… Показва се и на страницата на звеното.' },
      { key: 'categories', label: 'Категория', type: 'chips', options: CATEGORIES, hint: 'Изберете една или повече.' },
      { key: 'image', label: 'Снимки', type: 'photos', galleryKey: 'gallery', hint: 'Главната снимка (със звездичка) стои най-горе и в списъка с новини. Останалите се показват като галерия под текста.' },
    ] },
  { key: 'events', name: 'Събития', one: 'събитие', dir: 'src/content/events', ext: 'md', icon: 'calendar', addLabel: 'Добави събитие',
    titleKey: 'title', dateKey: 'start', imageKey: 'image', url: (id) => `/event/${id}/`, sortKey: 'start', sortDesc: true,
    bodyLabel: 'Описание на събитието',
    defaults: () => ({ start: new Date().toISOString().slice(0, 10) }),
    fields: [
      { key: 'title', label: 'Име на събитието', type: 'text', big: true },
      { key: 'start', label: 'Начална дата', type: 'date' },
      { key: 'end', label: 'Крайна дата (ако е повече от един ден)', type: 'date' },
      { key: 'time', label: 'Час', type: 'text', placeholder: '10:00 – 17:00' },
      { key: 'location', label: 'Място', type: 'text', placeholder: 'Читалищният салон' },
      { key: 'units', label: 'Звено', type: 'chips', options: [], hint: 'Кое звено организира събитието. Показва се и на страницата на звеното.' },
      { key: 'image', label: 'Снимки', type: 'photos', galleryKey: 'gallery', hint: 'Главната снимка (със звездичка) стои най-горе. Останалите се показват като галерия.' },
      { key: 'link', label: 'Връзка за записване (по желание)', type: 'url', placeholder: 'https://…' },
    ] },
  { key: 'units', name: 'Звена', one: 'звено', dir: 'src/content/units', ext: 'yml', icon: 'layout', addLabel: 'Добави звено',
    titleKey: 'name', imageKey: 'image', url: (_id, d) => `/${d.page}/`, sortKey: 'order',
    defaults: () => ({ order: 10, color: '#1d4660', icon: 'sun' }),
    fields: [
      { key: 'name', label: 'Пълно име', type: 'text', big: true, placeholder: 'Театър „Стоян Ангелов-Чингиза“' },
      { key: 'image', label: 'Главна снимка', type: 'image', hint: 'Ако няма снимка, се показва иконата на звеното.' },
      { key: 'short', label: 'Кратко име (за менюто и етикетите)', type: 'text', placeholder: 'Театър' },
      { key: 'tagline', label: 'Едно изречение под името', type: 'text' },
      { key: 'since', label: 'Основано през (година)', type: 'text', placeholder: '1905' },
      { key: 'about', label: 'Кои сме', type: 'rich' },
      { key: 'people', label: 'Кой води звеното', type: 'list', itemLabel: 'Човек', summary: (o: any) => [o.name, o.role].filter(Boolean).join(', '), fields: [
        { key: 'name', label: 'Име', type: 'text' }, { key: 'role', label: 'Роля', type: 'text', placeholder: 'Хореограф' }, { key: 'phone', label: 'Телефон (по желание)', type: 'text' }] },
      { key: 'schedule', label: 'Кога се събирате (репетиции, работно време)', type: 'list', itemLabel: 'Ред', summary: (o: any) => [o.day, o.time].filter(Boolean).join(' '), fields: [
        { key: 'day', label: 'Ден', type: 'text', placeholder: 'Вторник и четвъртък' }, { key: 'time', label: 'Час', type: 'text', placeholder: '18:00 – 20:00' }, { key: 'place', label: 'Място', type: 'text', placeholder: 'Голямата зала' }] },
      { key: 'audience', label: 'За кого', type: 'text', placeholder: 'Деца от 7 до 12 години' },
      { key: 'facts', label: 'Награди и още факти', type: 'list', itemLabel: 'Ред', summary: (o: any) => [o.label, o.value].filter(Boolean).join(': '), fields: [
        { key: 'label', label: 'Надпис', type: 'text', placeholder: 'Голяма награда' }, { key: 'value', label: 'Текст', type: 'text' }] },
      { key: 'gallery', label: 'Снимки на звеното', type: 'list', itemLabel: 'Снимка', summary: (o: any) => o.caption || o.src || '', fields: [
        { key: 'src', label: 'Снимка', type: 'image' }, { key: 'caption', label: 'Надпис (по желание)', type: 'text' }] },
      { key: 'join', label: 'Как да се включат', type: 'textarea' },
      { key: 'description', label: 'Описание за Google', type: 'textarea' },
      { key: 'page', label: 'Адрес на страницата (само администратор)', type: 'text', hint: 'Без наклонени черти, напр. театрална-група. Смяната чупи старите връзки.' },
      { key: 'color', label: 'Цвят (само администратор)', type: 'text', placeholder: '#7a1f3d' },
      { key: 'icon', label: 'Икона, ако няма снимка (само администратор)', type: 'select', options: [
        { value: 'sun', label: 'Слънце' }, { value: 'folk', label: 'Шевица' }, { value: 'theatre', label: 'Театрални маски' }, { value: 'book', label: 'Книга' },
        { value: 'needle', label: 'Игла и конец' }, { value: 'star', label: 'Звезда' }, { value: 'drop', label: 'Капка вода' }, { value: 'music', label: 'Ноти' }] },
      { key: 'order', label: 'Подредба (1 = първо)', type: 'number' },
    ] },
  { key: 'team', name: 'Екип', one: 'член на екипа', dir: 'src/content/team', ext: 'md', icon: 'users', addLabel: 'Добави човек',
    titleKey: 'name', imageKey: 'photo', sortKey: 'order', bodyLabel: 'Биография',
    defaults: () => ({ order: 10 }),
    fields: [
      { key: 'name', label: 'Име и фамилия', type: 'text', big: true },
      { key: 'role', label: 'Длъжност', type: 'text', placeholder: 'Член на настоятелството' },
      { key: 'short', label: 'Кратко описание под снимката', type: 'text', placeholder: 'Ръководител на хора' },
      { key: 'tagline', label: 'Надпис над биографията', type: 'text', placeholder: 'Самодеец от 1980 г.' },
      { key: 'group', label: 'Група', type: 'select', options: TEAM_GROUPS },
      { key: 'phone', label: 'Телефон (по желание)', type: 'text', placeholder: '0888 00 00 00' },
      { key: 'photo', label: 'Снимка', type: 'image' },
      { key: 'order', label: 'Подредба (1 = първи)', type: 'number' },
    ] },
  { key: 'documents', name: 'Документи', one: 'документ', dir: 'src/content/documents', ext: 'yml', icon: 'file', addLabel: 'Качи документ',
    titleKey: 'title', sortKey: 'order',
    defaults: () => ({ order: 10 }),
    fields: [
      { key: 'title', label: 'Име на документа', type: 'text', big: true },
      { key: 'description', label: 'Кратко описание', type: 'text' },
      { key: 'file', label: 'Файл', type: 'file', hint: 'Ако няма файл, документът се показва като „Предстои“.' },
      { key: 'order', label: 'Подредба (1 = първи)', type: 'number' },
    ] },
];

export const SETTINGS_FIELDS: Field[] = [
  { key: 'phone', label: 'Телефон', type: 'text' },
  { key: 'phone2', label: 'Втори телефон', type: 'text' },
  { key: 'email', label: 'Имейл', type: 'email' },
  { key: 'address', label: 'Адрес', type: 'text' },
  { key: 'eik', label: 'Булстат', type: 'text' },
  { key: 'facebook', label: 'Facebook страница', type: 'url' },
  { key: 'hours', label: 'Работно време', type: 'list', itemLabel: 'Ред', summary: (o: any) => [o.day, o.time].filter(Boolean).join(': '), fields: [
    { key: 'day', label: 'Дни', type: 'text', placeholder: 'Понеделник – Петък' },
    { key: 'time', label: 'Часове', type: 'text', placeholder: '09:00 – 17:00' },
  ] },
  { key: 'people', label: 'Ръководство (показва се на „Контакти“)', type: 'list', itemLabel: 'Човек', summary: (o: any) => [o.role, o.name].filter(Boolean).join(': '), fields: [
    { key: 'role', label: 'Длъжност', type: 'text', placeholder: 'Председател' },
    { key: 'name', label: 'Име', type: 'text' },
  ] },
  { key: 'about', label: 'Кратък текст във футъра', type: 'textarea' },
  { key: 'footer_text', label: 'Текст в най-долната част', type: 'text', hint: '{year} се заменя с текущата година.' },
  { key: 'menu', label: 'Главно меню', type: 'list', itemLabel: 'Бутон в менюто', fields: [
    { key: 'text', label: 'Надпис', type: 'text' },
    { key: 'link', label: 'Води към', type: 'text' },
    { key: 'children', label: 'Падащо подменю', type: 'list', itemLabel: 'Подточка', fields: [
      { key: 'text', label: 'Надпис', type: 'text' }, { key: 'link', label: 'Води към', type: 'text' }] },
  ] },
];

# Generates public/admin/pro/config.yml (Sveltia CMS). Run: python3 scripts/cms-config.py
import yaml, sys
REPO = sys.argv[1] if len(sys.argv) > 1 else 'bgyordan/probuda1896'
import glob, os
UNITS = sorted(os.path.basename(f)[:-4] for f in glob.glob(os.path.join(os.path.dirname(__file__), '..', 'src', 'content', 'units', '*.yml')))
CATS = ['Актуално', 'Важни обяви', 'Моменти от нашата работа', 'Събития']
SITE = 'https://probuda-1896.bg'

def s(name, label, **kw): return {'name': name, 'label': label, 'widget': 'string', **kw}
def t(name, label, **kw): return {'name': name, 'label': label, 'widget': 'text', **kw}
def mdw(name, label, **kw): return {'name': name, 'label': label, 'widget': 'markdown', 'buttons': ['bold', 'italic', 'link', 'heading-two', 'heading-three', 'bulleted-list', 'numbered-list', 'quote'], **kw}
def b(name, label, **kw): return {'name': name, 'label': label, 'widget': 'boolean', 'required': False, **kw}
def img(name, label, **kw): return {'name': name, 'label': label, 'widget': 'image', 'required': False, **kw}
def opt(f): return {**f, 'required': False}
link = [s('text', 'Текст'), s('link', 'Връзка (напр. /kontakti/)'), b('outline', 'Прозрачен бутон')]
stat = [s('value', 'Число / стойност'), s('label', 'Описание')]
item = [opt(s('meta', 'Надзаглавие')), opt(s('title', 'Заглавие')), opt(t('text', 'Текст')), opt(s('link', 'Връзка')), img('image', 'Снимка (за карти със снимка)'), opt(s('icon', 'Икона (folk, theatre, book, needle, star, drop, music, sun)'))]
TITLE_HINT = 'Думи между *звездички* се показват в цветен курсив.'
lbl = opt(s('label', 'Малък надпис над секцията'))
head = opt(s('heading', 'Заглавие', hint=TITLE_HINT))

types = [
  {'name': 'text', 'label': 'Текст', 'widget': 'object', 'fields': [lbl, head, opt(mdw('body', 'Текст')),
    opt(s('aside_big', 'Странично каре: голямо число')), opt(s('aside_title', 'Странично каре: заглавие')),
    {'name': 'aside_items', 'label': 'Странично каре: списък', 'widget': 'list', 'required': False},
    b('aside_contacts', 'Странично каре: покажи телефон и имейл'), opt(t('aside_note', 'Странично каре: бележка')),
    {'name': 'facts', 'label': 'Странично каре: кратка информация', 'widget': 'list', 'required': False, 'summary': '{{fields.label}}: {{fields.value}}', 'fields': [s('label', 'Какво'), s('value', 'Стойност')]}]},
  {'name': 'cards', 'label': 'Карти', 'widget': 'object', 'fields': [lbl, head, opt(mdw('intro', 'Въвеждащ текст')),
    {'name': 'style', 'label': 'Вид', 'widget': 'select', 'required': False, 'options': [
      {'label': 'Обикновени', 'value': 'plain'}, {'label': 'Номерирани (01, 02…)', 'value': 'numbered'},
      {'label': 'Връзки със стрелка', 'value': 'links'}, {'label': 'Снимка или икона в рамка', 'value': 'arches'}, {'label': 'Колективи (кръгче с буква)', 'value': 'groups'}, {'label': 'Календар (билети)', 'value': 'calendar'}, {'label': 'Големи карти', 'value': 'steps'}]},
    {'name': 'columns', 'label': 'Колони', 'widget': 'select', 'options': [2, 3, 4, 6], 'default': 3, 'required': False},
    {'name': 'items', 'label': 'Карти', 'widget': 'list', 'fields': item, 'summary': '{{fields.title}}'},
    opt(s('note', 'Бележка под картите'))]},
  {'name': 'stats', 'label': 'Числа (статистика)', 'widget': 'object', 'fields': [lbl, head,
    {'name': 'stats', 'label': 'Числа', 'widget': 'list', 'fields': stat, 'summary': '{{fields.value}} {{fields.label}}'}]},
  {'name': 'mission', 'label': 'Тъмно каре с мисия и числа', 'widget': 'object', 'fields': [lbl, head, opt(t('text', 'Текст')),
    {'name': 'stats', 'label': 'Числа', 'widget': 'list', 'fields': stat, 'required': False}]},
  {'name': 'list', 'label': 'Списък (ценности / етикети)', 'widget': 'object', 'fields': [lbl, head,
    {'name': 'style', 'label': 'Вид', 'widget': 'select', 'required': False, 'options': [{'label': 'Номериран списък', 'value': 'values'}, {'label': 'Етикети', 'value': 'chips'}]},
    {'name': 'items', 'label': 'Елементи', 'widget': 'list'}]},
  {'name': 'spotlight', 'label': 'Прожектор (театър)', 'widget': 'object', 'fields': [lbl, head, opt(mdw('body', 'Текст')),
    {'name': 'facts', 'label': 'Табелки', 'widget': 'list', 'required': False, 'fields': [s('label', 'Малък надпис'), s('value', 'Текст')]},
    {'name': 'buttons', 'label': 'Бутони', 'widget': 'list', 'fields': link, 'required': False}]},
  {'name': 'quote', 'label': 'Цитат', 'widget': 'object', 'fields': [t('text', 'Цитат'), opt(s('cite', 'Подпис под цитата')),
    {'name': 'buttons', 'label': 'Бутони', 'widget': 'list', 'fields': link, 'required': False}]},
  {'name': 'timeline', 'label': 'Хронология / календар', 'widget': 'object', 'fields': [lbl, head,
    {'name': 'style', 'label': 'Вид', 'widget': 'select', 'required': False, 'options': [{'label': 'Години (История)', 'value': 'years'}, {'label': 'Дати (Традиции)', 'value': 'calendar'}]},
    {'name': 'items', 'label': 'Точки', 'widget': 'list', 'summary': '{{fields.meta}} – {{fields.title}}', 'fields': [
      s('meta', 'Година или дата'), s('title', 'Заглавие'), opt(mdw('text', 'Текст')),
      opt(s('song_title', 'Песен: заглавие')), opt(t('song', 'Песен: текст (всеки ред на нов ред)')), opt(s('link', 'Връзка „Прочети повече“'))]}]},
  {'name': 'gallery', 'label': 'Галерия със снимки', 'widget': 'object', 'fields': [lbl, head,
    {'name': 'images', 'label': 'Снимки', 'widget': 'list', 'required': False, 'summary': '{{fields.caption}}', 'fields': [img('src', 'Снимка'), opt(s('caption', 'Надпис'))]}]},
  {'name': 'cta', 'label': 'Призив (зелено каре с бутон)', 'widget': 'object', 'fields': [s('heading', 'Заглавие', hint=TITLE_HINT), opt(t('text', 'Текст')),
    {'name': 'buttons', 'label': 'Бутони', 'widget': 'list', 'fields': link, 'required': False}, b('contacts', 'Покажи телефон и имейл')]},
  {'name': 'units', 'label': 'Звената (карти)', 'widget': 'object', 'fields': [lbl, head]},
  {'name': 'team', 'label': 'Екип (от раздел „Екип“)', 'widget': 'object', 'fields': [lbl, head, opt(s('group', 'Само група (Настоятелство, Администрация, Специалисти)')), b('profiles', 'Покажи и пълните биографии')]},
  {'name': 'documents', 'label': 'Документи (от раздел „Документи“)', 'widget': 'object', 'fields': [lbl, head]},
  {'name': 'posts', 'label': 'Последни публикации', 'widget': 'object', 'fields': [lbl, head,
    {'name': 'count', 'label': 'Брой', 'widget': 'number', 'default': 3, 'value_type': 'int'}, b('filters', 'Покажи филтър по категории')]},
  {'name': 'events', 'label': 'Предстоящи събития', 'widget': 'object', 'fields': [lbl, head, {'name': 'count', 'label': 'Колко (празно = всички)', 'widget': 'number', 'required': False}, opt(s('empty', 'Текст, когато няма събития'))]},
  {'name': 'contact', 'label': 'Контакти + форма', 'widget': 'object', 'fields': [lbl, head, b('form', 'Покажи формата (без нея – адрес и карта)')]},
]
page_fields = [
  {'name': 'slug', 'label': 'Адрес', 'widget': 'hidden'},
  s('title', 'Заглавие (в менюто и раздела на браузъра)'),
  opt(t('description', 'Описание за Google (до 160 знака)')),
  {'name': 'hero', 'label': 'Горна част (заглавие)', 'widget': 'object', 'collapsed': False, 'fields': [
    opt(s('label', 'Малък надпис')), s('title', 'Голямо заглавие', hint=TITLE_HINT), opt(s('subtitle', 'Подзаглавие')),
    opt(mdw('text', 'Текст')), opt(s('watermark', 'Ред под заглавието (напр. от 1896 година)')),
    {'name': 'style', 'label': 'Вид', 'widget': 'select', 'required': False, 'options': [{'label': 'Светъл', 'value': 'plain'}, {'label': 'Голяма снимка', 'value': 'image'}]},
    img('image', 'Снимка (за вид „Голяма снимка“)'),
    {'name': 'buttons', 'label': 'Бутони', 'widget': 'list', 'fields': link, 'required': False},
    {'name': 'links', 'label': 'Карти вдясно (само при снимка)', 'widget': 'list', 'fields': item, 'required': False},
    {'name': 'stats', 'label': 'Числа под снимката', 'widget': 'list', 'fields': stat, 'required': False}]},
  opt(mdw('body', 'Основен текст (за прости страници)')),
  {'name': 'sections', 'label': 'Секции на страницата', 'widget': 'list', 'required': False, 'types': types, 'typeKey': 'type', 'summary': '{{fields.label}} {{fields.heading}}'},
]
PAGES = [('home', 'Начало'), ('vklyuchi-se', 'Включи се'), ('za-nas', 'За читалището'), ('istoriq', 'История'), ('rakovodstvo', 'Екип'),
         ('dokumenti', 'Документи'), ('daritelstvo', 'Дарителство'), ('dejnosti', 'Дейности'),
         ('novini', 'Новини'), ('galeria', 'Галерия'), ('kontakti', 'Контакти'), ('poveritelnost', 'Поверителност')]

config = {
  'backend': {'name': 'github', 'repo': REPO, 'branch': 'main', 'base_url': SITE, 'auth_endpoint': 'api/auth',
              'commit_messages': {'create': 'Ново: {{slug}}', 'update': 'Промяна: {{slug}}', 'delete': 'Изтрито: {{slug}}', 'uploadMedia': 'Качен файл: {{path}}', 'deleteMedia': 'Изтрит файл: {{path}}'}},
  'site_url': SITE, 'display_url': SITE, 'logo': {'src': '/logo.png'},
  'media_folder': 'public/uploads', 'public_folder': '/uploads',
  'slug': {'encoding': 'unicode', 'clean_accents': False, 'sanitize_replacement': '-'},
  'collections': [
    {'name': 'posts', 'label': 'Новини', 'label_singular': 'публикация', 'folder': 'src/content/posts', 'create': True,
     'slug': '{{title}}', 'extension': 'md', 'format': 'frontmatter', 'sortable_fields': ['date', 'title'],
     'summary': '{{title}} ({{date | date(\'DD.MM.YYYY\')}})', 'preview_path': '/{{slug}}/',
     'fields': [s('title', 'Заглавие'), {'name': 'date', 'label': 'Дата', 'widget': 'datetime', 'time_format': False, 'date_format': 'DD.MM.YYYY', 'format': 'YYYY-MM-DD'},
       {'name': 'units', 'label': 'Звено', 'widget': 'select', 'multiple': True, 'required': False, 'options': UNITS}, {'name': 'categories', 'label': 'Категории', 'widget': 'select', 'multiple': True, 'options': CATS, 'default': ['Актуално']},
       img('image', 'Главна снимка'), img('gallery', 'Още снимки (галерия)', multiple=True), opt(t('excerpt', 'Кратко резюме (за списъка и Google)')), b('draft', 'Чернова (не се показва на сайта)'),
       mdw('body', 'Текст', buttons=None)]},
    {'name': 'events', 'label': 'Събития', 'label_singular': 'събитие', 'folder': 'src/content/events', 'create': True,
     'slug': '{{title}}', 'extension': 'md', 'format': 'frontmatter', 'summary': '{{title}} ({{start | date(\'DD.MM.YYYY\')}})',
     'fields': [s('title', 'Заглавие'), {'name': 'start', 'label': 'Начална дата', 'widget': 'datetime', 'time_format': False, 'date_format': 'DD.MM.YYYY', 'format': 'YYYY-MM-DD'},
       {'name': 'end', 'label': 'Крайна дата', 'widget': 'datetime', 'time_format': False, 'date_format': 'DD.MM.YYYY', 'format': 'YYYY-MM-DD', 'required': False},
       opt(s('time', 'Час (напр. 10:00 – 17:00)')), opt(s('location', 'Място')), {'name': 'units', 'label': 'Звено', 'widget': 'select', 'multiple': True, 'required': False, 'options': UNITS}, img('image', 'Снимка'), img('gallery', 'Още снимки (галерия)', multiple=True), opt(s('link', 'Връзка за регистрация')),
       mdw('body', 'Описание', buttons=None)]},
    {'name': 'units', 'label': 'Звена', 'label_singular': 'звено', 'folder': 'src/content/units', 'create': True, 'extension': 'yml', 'format': 'yaml', 'identifier_field': 'name', 'sortable_fields': ['order', 'name'],
     'fields': [s('name', 'Пълно име'), s('short', 'Кратко име'), s('page', 'Адрес на страницата (напр. театрална-група)'), {'name': 'order', 'label': 'Подредба', 'widget': 'number', 'value_type': 'int', 'default': 10},
       s('color', 'Цвят (#7a1f3d)'), opt(s('icon', 'Икона (theatre, folk, book, needle, star, drop, music, sun)')), img('image', 'Главна снимка'), opt(s('tagline', 'Едно изречение')), opt(s('since', 'Основано през')),
       opt(s('audience', 'За кого')), opt(mdw('about', 'Кои сме')),
       {'name': 'people', 'label': 'Кой води', 'widget': 'list', 'required': False, 'fields': [s('name', 'Име'), opt(s('role', 'Роля')), opt(s('phone', 'Телефон'))]},
       {'name': 'schedule', 'label': 'Кога', 'widget': 'list', 'required': False, 'fields': [s('day', 'Ден'), opt(s('time', 'Час')), opt(s('place', 'Място'))]},
       {'name': 'facts', 'label': 'Факти', 'widget': 'list', 'required': False, 'fields': [s('label', 'Надпис'), s('value', 'Текст')]},
       {'name': 'gallery', 'label': 'Снимки', 'widget': 'list', 'required': False, 'fields': [img('src', 'Снимка'), opt(s('caption', 'Надпис'))]},
       opt(t('join', 'Как да се включат')), opt(t('description', 'Описание за Google'))]},
    {'name': 'team', 'label': 'Екип', 'label_singular': 'член на екипа', 'folder': 'src/content/team', 'create': True, 'slug': '{{name}}',
     'identifier_field': 'name', 'summary': '{{name}} – {{role}}', 'sortable_fields': ['order', 'name'],
     'fields': [s('name', 'Име'), opt(s('role', 'Позиция (напр. Председател на УС)')), opt(s('short', 'Кратко описание (под снимката)')),
       opt(s('tagline', 'Надпис над биографията')), {'name': 'group', 'label': 'Група', 'widget': 'select', 'options': ['Настоятелство', 'Администрация', 'Специалисти'], 'required': False}, opt(s('phone', 'Телефон')), img('photo', 'Снимка'), {'name': 'order', 'label': 'Подредба (1 = първи)', 'widget': 'number', 'value_type': 'int', 'default': 10},
       mdw('body', 'Биография', required=False)]},
    {'name': 'documents', 'label': 'Документи', 'label_singular': 'документ', 'folder': 'src/content/documents', 'create': True, 'slug': '{{title}}',
     'extension': 'yml', 'format': 'yaml', 'sortable_fields': ['order', 'title'],
     'fields': [s('title', 'Име на документа'), opt(s('description', 'Описание')),
       {'name': 'file', 'label': 'Файл (PDF)', 'widget': 'file', 'required': False, 'hint': 'Ако няма файл, документът се показва като „Предстои“.'},
       {'name': 'order', 'label': 'Подредба', 'widget': 'number', 'value_type': 'int', 'default': 10}]},
    {'name': 'pages', 'label': 'Страници', 'label_singular': 'страница', 'files': [
       {'name': n, 'label': l, 'file': f'src/content/pages/{n}.yml', 'fields': page_fields} for n, l in PAGES]},
    {'name': 'settings', 'label': 'Настройки на сайта', 'files': [
       {'name': 'site', 'label': 'Контакти, меню и общи', 'file': 'src/data/settings.yml', 'fields': [
         s('site_name', 'Име на сайта'), s('tagline', 'Подзаглавие'), img('logo', 'Лого'),
         s('phone', 'Телефон'), s('email', 'Имейл'), opt(s('facebook', 'Facebook страница')),
         s('footer_text', 'Текст в долния край', hint='{year} се заменя с текущата година.'),
         {'name': 'menu', 'label': 'Главно меню', 'widget': 'list', 'summary': '{{fields.text}}', 'fields': [
           s('text', 'Текст'), s('link', 'Връзка'),
           {'name': 'children', 'label': 'Подменю', 'widget': 'list', 'required': False, 'fields': [s('text', 'Текст'), s('link', 'Връзка')]}]},
         opt(s('phone2', 'Втори телефон')), opt(s('address', 'Адрес')), opt(s('eik', 'Булстат')), opt(t('about', 'Кратък текст във футъра')),
         {'name': 'hours', 'label': 'Работно време', 'widget': 'list', 'required': False, 'summary': '{{fields.day}}: {{fields.time}}', 'fields': [s('day', 'Дни'), s('time', 'Часове')]},
         {'name': 'people', 'label': 'Ръководство (на „Контакти“)', 'widget': 'list', 'required': False, 'summary': '{{fields.role}}: {{fields.name}}', 'fields': [s('role', 'Длъжност'), s('name', 'Име')]},
         opt(s('map', 'Карта (адрес за вграждане от Google Maps)')),
         {'name': 'join_button', 'label': 'Бутон „Включи се“ в менюто', 'widget': 'object', 'required': False, 'fields': [s('text', 'Текст'), s('link', 'Връзка')]},
         {'name': 'categories', 'label': 'Категории на новините', 'widget': 'list', 'summary': '{{fields.name}}',
          'hint': 'Ако добавите категория, добавете я и в настройката на „Новини и статии“ (помолете администратора).',
          'fields': [s('name', 'Име'), s('slug', 'Адрес (латиница, напр. novini)')]}]}]},
  ],
}
for c in config['collections']:
    for f in c.get('fields', []):
        if f.get('buttons') is None: f.pop('buttons', None)
open('public/admin/pro/config.yml', 'w').write('# Generated by scripts/cms-config.py – edit that file instead.\n' + yaml.dump(config, allow_unicode=True, sort_keys=False, width=200))
print('ok')

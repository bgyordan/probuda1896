import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const link = z.object({ text: z.string(), link: z.string(), outline: z.boolean().optional() });
const item = z.object({
  title: z.string().optional(), text: z.string().optional(), link: z.string().optional(), meta: z.string().optional(),
  song_title: z.string().optional(), song: z.string().optional(), image: z.string().optional(), icon: z.string().optional(),
});
const stat = z.object({ value: z.coerce.string(), label: z.string() });

const section = z.object({
  type: z.enum(['text', 'cards', 'stats', 'mission', 'list', 'quote', 'cta', 'team', 'documents', 'posts', 'events', 'contact', 'timeline', 'gallery', 'spotlight', 'units']),
  label: z.string().optional(),
  heading: z.string().optional(),
  intro: z.string().optional(),
  text: z.string().optional(),
  body: z.string().optional(),
  note: z.string().optional(),
  style: z.string().optional(),
  columns: z.coerce.number().optional(),
  count: z.coerce.number().optional(),
  filters: z.boolean().optional(),
  profiles: z.boolean().optional(),
  contacts: z.boolean().optional(),
  items: z.array(z.union([z.string(), item])).optional(),
  stats: z.array(stat).optional(),
  buttons: z.array(link).optional(),
  aside_title: z.string().optional(),
  aside_big: z.coerce.string().optional(),
  aside_items: z.array(z.string()).optional(),
  aside_contacts: z.boolean().optional(),
  aside_note: z.string().optional(),
  cite: z.string().optional(),
  empty: z.string().optional(),
  map: z.boolean().optional(),
  form: z.boolean().optional(),
  facts: z.array(z.object({ label: z.string(), value: z.coerce.string() })).optional(),
  group: z.string().optional(),
  images: z.array(z.object({ src: z.string(), caption: z.string().optional() })).optional(),
}).passthrough();

const pages = defineCollection({
  loader: glob({ pattern: '*.{yml,yaml}', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    description: z.string().optional(),
    hero: z.object({
      style: z.string().optional(),
      image: z.string().optional(),
      label: z.string().optional(),
      watermark: z.string().optional(),
      title: z.string(),
      subtitle: z.string().optional(),
      text: z.string().optional(),
      buttons: z.array(link).optional(),
      links: z.array(item).optional(),
      stats: z.array(stat).optional(),
    }),
    sections: z.array(section).default([]),
    body: z.string().optional(),
  }),
});

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    categories: z.array(z.string()).default([]),
    image: z.string().optional(),
    gallery: z.array(z.string()).default([]),
    excerpt: z.string().optional(),
    units: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

const events = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/events' }),
  schema: z.object({
    title: z.string(),
    start: z.coerce.date(),
    end: z.coerce.date().optional(),
    time: z.string().optional(),
    location: z.string().optional(),
    image: z.string().optional(),
    gallery: z.array(z.string()).default([]),
    link: z.string().optional(),
    units: z.array(z.string()).default([]),
  }),
});

const team = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/team' }),
  schema: z.object({
    name: z.string(), role: z.string().optional(), short: z.string().optional(), tagline: z.string().optional(),
    photo: z.string().optional(), group: z.string().optional(), phone: z.string().optional(), order: z.coerce.number().default(99),
  }),
});

const documents = defineCollection({
  loader: glob({ pattern: '**/*.{yml,yaml}', base: './src/content/documents' }),
  schema: z.object({
    title: z.string(), description: z.string().optional(), file: z.string().optional(), order: z.coerce.number().default(99),
  }),
});

// Звената на читалището (театър, фолклор, библиотека…). Всяко има своя страница,
// свои новини и събития и може да има свои редактори в админ панела.
const units = defineCollection({
  loader: glob({ pattern: '*.{yml,yaml}', base: './src/content/units' }),
  schema: z.object({
    name: z.string(),
    short: z.string(),
    page: z.string(), // адресът на страницата, напр. театрална-група (полето не се казва slug, за да остане името на файла като id)
    order: z.coerce.number().default(99),
    color: z.string().default('#1d4660'),
    icon: z.string().optional(),
    image: z.string().optional(),
    tagline: z.string().optional(),
    since: z.coerce.string().optional(),
    audience: z.string().optional(),
    about: z.string().optional(),
    people: z.array(z.object({ name: z.string(), role: z.string().optional(), phone: z.coerce.string().optional() })).default([]),
    schedule: z.array(z.object({ day: z.string(), time: z.string().optional(), place: z.string().optional() })).default([]),
    facts: z.array(z.object({ label: z.string(), value: z.coerce.string() })).default([]),
    gallery: z.array(z.object({ src: z.string(), caption: z.string().optional() })).default([]),
    join: z.string().optional(),
    description: z.string().optional(),
  }),
});

export const collections = { pages, posts, events, team, documents, units };

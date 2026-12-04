import { defineConfig } from 'astro/config';
import hideEmails from './scripts/hide-emails.mjs';

export default defineConfig({
  site: 'https://probuda-1896.bg',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [hideEmails()],
});

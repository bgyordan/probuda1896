import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://probuda-1896.bg',
  trailingSlash: 'always',
  build: { format: 'directory' },
});

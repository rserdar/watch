// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import icon from 'astro-icon';

const repository = process.env.GITHUB_REPOSITORY?.split('/');
const githubDefault =
  repository && repository[1] !== `${repository[0]}.github.io`
    ? `/${repository[1]}/`
    : '/';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  output: 'static',
  // Kart/önceki-sonraki bağlantıları üzerine gelinince ya da dokunulunca önceden yüklenir.
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  base: process.env.SITE_BASE ?? githubDefault,
  vite: {
    plugins: [tailwindcss()],
  },
  integrations: [icon()],
});

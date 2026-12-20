// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import icon from 'astro-icon';

const repository = process.env.GITHUB_REPOSITORY?.split('/');
const githubDefault =
  repository && repository[1] !== `${repository[0]}.github.io`
    ? `/${repository[1]}/`
    : '/';

// dev.serdar.cc üzerinden dışarı açılan dev sunucusu mu? (npm run dev:public)
const isPublicDev = process.env.DEV_PUBLIC === '1';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  output: 'static',
  // Kart/önceki-sonraki bağlantıları üzerine gelinince ya da dokunulunca önceden yüklenir.
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  base: process.env.SITE_BASE ?? githubDefault,
  // code-server proxy'si (npm run preview:cs) için; yalnızca dev/preview sunucusunu etkiler.
  server: { host: true, port: 4321, allowedHosts: ['ide.serdar.cc'] },
  vite: {
    plugins: [tailwindcss()],
    server: {
      // Port doluysa başka porta kaymasın; dışarı açılan port 4321 sabit.
      strictPort: true,
      // dev.serdar.cc üzerinden gelen istekler için.
      allowedHosts: ['dev.serdar.cc'],
      // Yalnızca `npm run dev:public` (DEV_PUBLIC=1) ile: dev.serdar.cc arkasında tarayıcı
      // HMR websocket'ine HTTPS (443) üzerinden bağlansın. Yerelde Vite varsayılanı kalır.
      hmr: isPublicDev ? { protocol: 'wss', clientPort: 443 } : undefined,
    },
  },
  integrations: [icon()],
});

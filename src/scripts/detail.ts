import { initFavorites } from './favorites';
import { GALLERY_URL_KEY } from './gallery-state';

initFavorites();

// İlgili temalardan birine geçerken, morph tıklanan karttan başlasın.
document.querySelector('[data-related]')?.addEventListener('click', (event) => {
  const thumb = (event.target as Element).closest('a')?.querySelector<HTMLElement>('[data-thumb]');
  const main = document.querySelector<HTMLElement>('[data-detail-thumb]');
  if (!thumb || !main) return;
  main.style.viewTransitionName = 'none';
  thumb.style.viewTransitionName = 'face-thumb';
});

interface NavigationHistoryEntryLike {
  key: string;
  url: string | null;
  index: number;
}

interface NavigationLike {
  currentEntry: NavigationHistoryEntryLike | null;
  entries(): NavigationHistoryEntryLike[];
  traverseTo(key: string): unknown;
}

const back = document.querySelector<HTMLAnchorElement>('[data-back]');

if (back) {
  // Galerinin son hâli (filtreler URL'de) varsa, bağlantı oraya dönsün.
  try {
    const saved = sessionStorage.getItem(GALLERY_URL_KEY);
    if (saved && new URL(saved).origin === location.origin) back.href = saved;
  } catch {
    // sessionStorage kapalı olabilir.
  }

  // Destekleyen tarayıcılarda gerçek geçmiş kaydına dön: sayfa bfcache'ten
  // kaydırma konumu ve yüklenmiş kartlarla birlikte aynen gelir.
  back.addEventListener('click', (event) => {
    const navigation = (window as { navigation?: NavigationLike }).navigation;
    const current = navigation?.currentEntry;
    if (!navigation || !current) return;
    const galleryPath = new URL(back.href).pathname;
    const entry = navigation
      .entries()
      .filter((item) => item.index < current.index && item.url && new URL(item.url).pathname === galleryPath)
      .at(-1);
    if (entry) {
      event.preventDefault();
      navigation.traverseTo(entry.key);
    }
  });
}

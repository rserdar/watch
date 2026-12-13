/** Favoriler: localStorage'da paket anahtarlarıyla tutulur (eski sürümle uyumlu). */
const STORAGE_KEY = 'saat-tema-galerisi:favoriler:v1';
export const FAVORITES_CHANGE = 'favorites:change';

export function readFavorites(): Set<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return new Set(
      Array.isArray(saved) ? saved.filter((key): key is string => typeof key === 'string') : []
    );
  } catch {
    return new Set();
  }
}

function writeFavorites(favorites: Set<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...favorites]));
  } catch {
    // Gizli mod / kota: sessizce yok say.
  }
}

export function syncFavoriteButtons(favorites = readFavorites()): void {
  for (const button of document.querySelectorAll<HTMLElement>('[data-favorite]')) {
    const saved = favorites.has(button.dataset.favorite ?? '');
    const title = button.dataset.title ?? '';
    button.hidden = false;
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute(
      'aria-label',
      saved ? `${title}: favorilerden çıkar` : `${title}: favorilere ekle`
    );
    const label = button.querySelector('[data-favorite-label]');
    if (label) label.textContent = saved ? 'Favoride' : 'Favorile';
  }
}

function notify(): void {
  syncFavoriteButtons();
  document.dispatchEvent(new CustomEvent(FAVORITES_CHANGE));
}

export function initFavorites(): void {
  syncFavoriteButtons();

  document.addEventListener('click', (event) => {
    const button = (event.target as Element | null)?.closest<HTMLElement>('[data-favorite]');
    const key = button?.dataset.favorite;
    if (!key) return;
    const favorites = readFavorites();
    if (!favorites.delete(key)) favorites.add(key);
    writeFavorites(favorites);
    notify();
  });

  // Başka sekmede değişirse ya da detaydan geri dönülürse (bfcache) eşitle.
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) notify();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) notify();
  });
}

import { normalize } from '../lib/text';
import { withBase } from '../lib/url';
import { FAVORITES_CHANGE, initFavorites, readFavorites } from './favorites';
import { GALLERY_URL_KEY } from './gallery-state';

/**
 * Kartların hepsi sunucuda (Astro) üretilir; bu betik yalnızca filtreler,
 * sıralar ve sayfalar. Durum URL'de tutulur: ?g=apps&e=Analog,Pil&q=…&s=name
 */

type View = 'strong' | 'apps' | 'all' | 'direct' | 'favorites' | 'archived';
const VIEWS: readonly View[] = ['strong', 'apps', 'all', 'direct', 'favorites', 'archived'];
const DEFAULT_VIEW: View = 'strong';

const grid = document.getElementById('grid');
if (grid) initGallery(grid);

function initGallery(grid: HTMLElement): void {
  const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.getElementById(id) as T;

  const search = byId<HTMLInputElement>('search');
  const sort = byId<HTMLSelectElement>('sort');
  const more = byId<HTMLButtonElement>('more');
  const count = byId('count');
  const empty = byId('empty');
  const emptyText = byId('empty-text');
  const sheet = byId<HTMLDialogElement>('filter-sheet');
  const sheetApply = byId<HTMLButtonElement>('filter-apply');
  const filterBadge = byId('filter-badge');
  const developerFilter = byId('developer-filter');
  const viewButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-filter]')];
  const tagButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-tag]')];

  const step = Number(byId('main').dataset.pageSize) || 24;
  const format = new Intl.NumberFormat('tr-TR').format;
  const collator = new Intl.Collator('tr', { sensitivity: 'base', numeric: true });

  const cards = [...grid.querySelectorAll<HTMLElement>('[data-face]')];
  const recentOrder = cards.toSorted((a, b) => Number(a.dataset.order) - Number(b.dataset.order));
  let nameOrder: HTMLElement[] | null = null;

  // ---- Durum ----------------------------------------------------------------
  const params = new URLSearchParams(location.search);
  const state = {
    view: VIEWS.includes(params.get('g') as View) ? (params.get('g') as View) : DEFAULT_VIEW,
    tags: new Set((params.get('e') ?? '').split(',').filter(Boolean)),
    query: params.get('q') ?? '',
    sort: params.get('s') === 'name' ? 'name' : 'recent',
    developer: params.get('d') ?? '',
  };
  const developerName =
    cards.find((card) => card.dataset.developer === state.developer)?.dataset.developerName ?? '';
  let limit = step;
  let appliedSort = 'recent';

  search.value = state.query;
  sort.value = state.sort;

  // ---- Açıklama araması: ilk aramada tembel yüklenir ----------------------
  let descriptions: Record<string, string> = {};
  let indexRequest: Promise<void> | null = null;
  function loadSearchIndex(): void {
    indexRequest ??= fetch(withBase('arama.json'))
      .then((response) => (response.ok ? response.json() : {}))
      .then((data: Record<string, string>) => {
        descriptions = data;
        if (state.query) render();
      })
      .catch(() => {});
  }
  if (state.query) loadSearchIndex();

  // ---- Filtre ---------------------------------------------------------------
  function inView(card: HTMLElement, favorites: Set<string>): boolean {
    const { kind, direct, key } = card.dataset;
    if (state.view === 'archived') return kind === 'archived';
    if (state.view === 'favorites') return favorites.has(key ?? '');
    if (kind === 'archived') return false;
    switch (state.view) {
      case 'strong':
        return kind === 'strong';
      case 'apps':
        return kind === 'app';
      case 'direct':
        return direct === '1';
      default:
        return true;
    }
  }

  function hasTags(card: HTMLElement): boolean {
    if (state.tags.size === 0) return true;
    const tags = card.dataset.tags ? card.dataset.tags.split('|') : [];
    if (state.tags.has('untagged')) return tags.length === 0;
    return [...state.tags].every((tag) => tags.includes(tag));
  }

  function matchesQuery(card: HTMLElement, terms: string[]): boolean {
    if (terms.length === 0) return true;
    const text = `${card.dataset.title} ${descriptions[card.dataset.id ?? ''] ?? ''}`;
    return terms.every((term) => text.includes(term));
  }

  // ---- Çizim ----------------------------------------------------------------
  function render(): void {
    if (appliedSort !== state.sort) {
      nameOrder ??= recentOrder.toSorted((a, b) =>
        collator.compare(a.dataset.name ?? '', b.dataset.name ?? '')
      );
      grid.append(...(state.sort === 'name' ? nameOrder : recentOrder));
      appliedSort = state.sort;
    }

    const favorites = readFavorites();
    const normalized = normalize(state.query.trim());
    const terms = normalized ? normalized.split(/\s+/) : [];
    let matched = 0;

    for (const card of grid.children as HTMLCollectionOf<HTMLElement>) {
      const ok =
        inView(card, favorites) &&
        (!state.developer || card.dataset.developer === state.developer) &&
        hasTags(card) &&
        matchesQuery(card, terms);
      if (ok) matched++;
      card.hidden = !ok || matched > limit;
    }

    const shown = Math.min(matched, limit);
    count.textContent =
      `${format(matched)} sonuç` + (shown < matched ? ` · ${format(shown)} gösteriliyor` : '');
    sheetApply.textContent = matched ? `${format(matched)} sonucu göster` : 'Sonuç yok';
    more.hidden = matched <= limit;
    empty.hidden = matched !== 0;
    emptyText.textContent =
      state.view === 'favorites' && favorites.size === 0
        ? 'Bir karttaki yıldızı seçerek favorilerine ekleyebilirsin.'
        : 'Daha kısa bir ad yazmayı, etiketleri temizlemeyi veya Tümü görünümünü dene.';

    syncControls();
    writeUrl();
  }

  function syncControls(): void {
    for (const button of viewButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === state.view));
    }
    for (const button of tagButtons) {
      const id = button.dataset.tag ?? 'all';
      const pressed = id === 'all' ? state.tags.size === 0 : state.tags.has(id);
      button.setAttribute('aria-pressed', String(pressed));
    }
    developerFilter.hidden = !state.developer;
    byId('developer-filter-name').textContent = developerName || state.developer;
    // Mobilde "Play linkli" yalnızca filtre sayfasında seçilebildiği için rozette sayılır.
    const active = state.tags.size + (state.view === 'direct' ? 1 : 0);
    filterBadge.hidden = active === 0;
    filterBadge.textContent = String(active);
  }

  function writeUrl(): void {
    const next = new URLSearchParams();
    if (state.view !== DEFAULT_VIEW) next.set('g', state.view);
    if (state.tags.size) next.set('e', [...state.tags].join(','));
    if (state.query.trim()) next.set('q', state.query.trim());
    if (state.sort !== 'recent') next.set('s', state.sort);
    if (state.developer) next.set('d', state.developer);
    const query = next.toString();
    const url = `${location.pathname}${query ? `?${query}` : ''}`;
    if (url !== `${location.pathname}${location.search}`) history.replaceState(history.state, '', url);
    try {
      sessionStorage.setItem(GALLERY_URL_KEY, location.href);
    } catch {
      // yok say
    }
  }

  function reset(): void {
    limit = step;
    render();
  }

  // ---- Olaylar --------------------------------------------------------------
  for (const button of viewButtons) {
    button.addEventListener('click', () => {
      state.view = (button.dataset.filter as View) ?? DEFAULT_VIEW;
      // Alt sekme çubuğundan geçişte yeni listenin başından başla.
      if (button.closest('[data-bottom-nav]')) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        button.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      }
      reset();
    });
  }

  for (const button of tagButtons) {
    button.addEventListener('click', () => {
      const id = button.dataset.tag ?? 'all';
      if (id === 'all') {
        state.tags.clear();
      } else if (id === 'untagged') {
        const had = state.tags.has('untagged');
        state.tags.clear();
        if (!had) state.tags.add('untagged');
      } else {
        state.tags.delete('untagged');
        if (!state.tags.delete(id)) state.tags.add(id);
      }
      reset();
    });
  }

  byId('developer-filter-clear').addEventListener('click', () => {
    state.developer = '';
    reset();
  });

  document.querySelector('[data-tag-clear]')?.addEventListener('click', () => {
    state.tags.clear();
    reset();
  });

  search.addEventListener('focus', loadSearchIndex, { once: true });
  search.addEventListener('input', () => {
    state.query = search.value;
    loadSearchIndex();
    reset();
  });

  sort.addEventListener('change', () => {
    state.sort = sort.value === 'name' ? 'name' : 'recent';
    reset();
  });

  // "/" ile aramaya odaklan (masaüstü).
  document.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement;
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
    if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    search.focus();
  });

  byId('filter-open').addEventListener('click', () => sheet.showModal());
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet) sheet.close();
  });

  // Sonraki sayfa: düğme + kaydırırken otomatik (sonsuz kaydırma).
  function showMore(focus: boolean): void {
    const firstNew = limit;
    limit += step;
    render();
    if (focus) {
      const visible = [...grid.children].filter((card) => !(card as HTMLElement).hidden);
      (visible[firstNew] as HTMLElement | undefined)
        ?.querySelector<HTMLElement>('a')
        ?.focus({ preventScroll: true });
    }
  }
  more.addEventListener('click', () => showMore(true));

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !more.hidden) showMore(false);
      },
      { rootMargin: '0px 0px 600px 0px' }
    ).observe(byId('more-zone'));
  }

  // Kart → detay geçişinde yalnızca tıklanan görsel morph olsun.
  grid.addEventListener('click', (event) => {
    const link = (event.target as Element).closest('a');
    const thumb = link?.querySelector<HTMLElement>('[data-thumb]');
    if (!thumb) return;
    for (const other of grid.querySelectorAll<HTMLElement>('[data-thumb]')) {
      other.style.viewTransitionName = '';
    }
    thumb.style.viewTransitionName = 'face-thumb';
  });

  initFavorites();
  document.addEventListener(FAVORITES_CHANGE, () => {
    if (state.view === 'favorites') render();
  });

  render();
}

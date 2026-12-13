interface FaceRecord {
  key: string;
  title: string;
  confidence: 'strong' | 'candidate' | 'app';
  linkType: 'verified' | 'direct' | 'search';
  url: string;
  thumb?: string;
  status?: number;
  reason?: string;
  search?: string;
}

interface GalleryDataset {
  faces: FaceRecord[];
  archived?: FaceRecord[];
  meta: {
    total: number;
    strong: number;
    candidates: number;
    apps?: number;
    direct: number;
  };
}

type FilterView =
  | 'strong'
  | 'apps'
  | 'all'
  | 'direct'
  | 'favorites'
  | 'archived';

const dataEl = document.getElementById('gallery-data');
if (dataEl?.textContent) {
  const dataset = JSON.parse(dataEl.textContent) as GalleryDataset;
  const { faces, meta } = dataset;
  const archived = dataset.archived ?? [];
  const byKey = new Map([...faces, ...archived].map((f) => [f.key, f]));
  const locale = new Intl.Collator('tr', { sensitivity: 'base', numeric: true });
  const numberFormat = new Intl.NumberFormat('tr-TR');

  const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.getElementById(id) as T;

  const grid = $('grid');
  const dlg = $<HTMLDialogElement>('detail');
  const search = $<HTMLInputElement>('search');
  const more = $<HTMLButtonElement>('more');
  const sort = $<HTMLSelectElement>('sort');
  const cardTemplate = $<HTMLTemplateElement>('card-template');
  const detailFavorite = $<HTMLButtonElement>('detail-favorite');
  const detailFavoriteLabel = $('detail-favorite-label');

  const storageKey = 'saat-tema-galerisi:favoriler:v1';
  const step = 24;
  const baseUrl = import.meta.env.BASE_URL.endsWith('/')
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;

  let limit = step;
  let view: FilterView = 'strong';
  let selected: FaceRecord | null = null;
  let triggerKey: string | null = null;
  let titleFilter = '';

  function normalize(value: string): string {
    return value
      .toLocaleLowerCase('tr')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/ı/g, 'i');
  }

  for (const f of faces) {
    f.search = normalize(f.title);
  }
  for (const f of archived) {
    f.search = normalize(f.title);
  }

  let favorites: Set<string>;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    favorites = new Set(
      Array.isArray(saved) ? saved.filter((key) => byKey.has(key)) : []
    );
  } catch {
    favorites = new Set();
  }

  function safeStore(): void {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...favorites]));
    } catch {
      // Ignore storage quota/privacy restrictions
    }
  }

  function drawDial(parent: HTMLElement): void {
    parent.setAttribute('aria-hidden', 'true');
    const names = [
      'ring',
      'tick top',
      'tick right',
      'tick bottom',
      'tick left',
      'hand hour',
      'hand minute',
      'pivot',
    ];
    const shell = document.createElement('span');
    shell.className = 'dial';
    for (const name of names) {
      const mark = document.createElement('span');
      mark.className = name;
      shell.append(mark);
    }
    const caption = document.createElement('span');
    caption.className = 'preview-caption';
    caption.textContent = 'Görsel yok';
    parent.replaceChildren(shell, caption);
  }

  function renderPreview(
    parent: HTMLElement,
    face: FaceRecord,
    eager = false
  ): void {
    if (face.thumb) {
      parent.removeAttribute('aria-hidden');
      const img = document.createElement('img');
      img.src = `${baseUrl}${face.thumb}`;
      img.alt = face.title;
      img.loading = eager ? 'eager' : 'lazy';
      img.decoding = 'async';
      img.className =
        'h-[78%] w-[78%] rounded-2xl object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]';
      parent.replaceChildren(img);
      return;
    }
    drawDial(parent);
  }

  function chooseColor(face: FaceRecord): string {
    let sum = 0;
    for (const char of face.key) {
      sum = (sum + (char.codePointAt(0) ?? 0) * 17) % 5;
    }
    return String(sum);
  }

  function label(face: FaceRecord): string {
    if (face.status === 404) return 'Adaya veda (404)';
    if (face.reason === 'no-image') return 'Adaya veda (Görselsiz)';
    if (face.confidence === 'app') return 'Wear OS Uygulaması';
    if (face.confidence === 'candidate') return 'İncelenecek';
    return face.linkType === 'verified'
      ? 'Play sayfası bulundu'
      : face.linkType === 'direct'
        ? 'Paket kimliği var'
        : 'Adla bulundu';
  }

  function setStar(button: HTMLElement, face: FaceRecord): void {
    const saved = favorites.has(face.key);
    button.setAttribute('aria-pressed', String(saved));
    if (button === detailFavorite) {
      detailFavoriteLabel.textContent = saved ? 'Favoride' : 'Favorile';
    }
    button.setAttribute(
      'aria-label',
      saved
        ? `${face.title}: favorilerden çıkar`
        : `${face.title}: favoriye ekle`
    );
  }

  function toggle(face: FaceRecord): void {
    if (!favorites.delete(face.key)) favorites.add(face.key);
    safeStore();
    if (view === 'favorites') {
      render();
    } else {
      const cardEl = [...grid.children].find(
        (x) => (x as HTMLElement).dataset.key === face.key
      );
      const starBtn = cardEl?.querySelector<HTMLElement>('.star');
      if (starBtn) setStar(starBtn, face);
    }
    if (dlg.open) setStar(detailFavorite, face);
  }

  function open(face: FaceRecord): void {
    selected = face;
    triggerKey = face.key;
    $('detail-title').textContent = face.title;
    $('detail-tag').textContent = label(face);
    const detailDial = $('detail-dial');
    detailDial.dataset.tone = chooseColor(face);
    renderPreview(detailDial, face, true);

    $('detail-note').textContent =
      face.status === 404
        ? 'Bu tema Google Play’den kaldırılmış (404). Takeout kaydı arşiv olarak saklanıyor.'
        : face.reason === 'no-image'
          ? 'Bu kaydın Google Play görseli bulunamadığı için arşive taşındı.'
          : face.linkType === 'verified'
          ? 'Bu başlık Google Play’deki uygulama sayfasıyla eşleştirildi.'
          : face.linkType === 'direct'
            ? 'Bu bağlantı, Takeout kaydındaki paket kimliğine dayanıyor. Mağaza kaydı kaldırılmış olabilir.'
            : 'Takeout bu kayıtta paket kimliği vermedi. Google Play aramasından doğru kadranı seç.';

    const link = $<HTMLAnchorElement>('play-link');
    link.href = face.url;
    $('play-link-label').textContent =
      face.linkType !== 'search' ? 'Google Play sayfası' : 'Google Play’de ara';
    setStar(detailFavorite, face);
    dlg.showModal();
  }

  function buildCard(face: FaceRecord): HTMLElement {
    const node = cardTemplate.content.firstElementChild!.cloneNode(
      true
    ) as HTMLElement;
    node.dataset.key = face.key;

    const preview = node.querySelector<HTMLElement>('.preview')!;
    preview.dataset.tone = chooseColor(face);
    renderPreview(preview, face);

    node.querySelector('.tag')!.textContent = label(face);
    node.querySelector('.card-title')!.textContent = face.title;
    node
      .querySelector('.open-card')!
      .addEventListener('click', () => open(face));

    const star = node.querySelector<HTMLElement>('.star')!;
    setStar(star, face);
    star.addEventListener('click', () => toggle(face));
    return node;
  }

  function render(): void {
    const terms = titleFilter ? titleFilter.split(/\s+/) : [];
    const source = view === 'archived' ? archived : faces;
    let chosen = source.filter(
      (f) =>
        (view === 'archived' ||
          view === 'all' ||
          (view === 'strong' && f.confidence === 'strong') ||
          (view === 'apps' && f.confidence === 'app') ||
          (view === 'direct' && f.linkType !== 'search') ||
          (view === 'favorites' && favorites.has(f.key))) &&
        terms.every((q) => f.search?.includes(q))
    );

    if (sort.value === 'name') {
      chosen = chosen.toSorted((a, b) => locale.compare(a.title, b.title));
    }

    const shown = chosen.slice(0, limit);
    grid.replaceChildren(...shown.map(buildCard));

    $('count').textContent =
      `${numberFormat.format(chosen.length)} sonuç` +
      (shown.length < chosen.length
        ? ` · ${shown.length} gösteriliyor`
        : '');

    $('empty').hidden = chosen.length !== 0;
    $('empty-text').textContent =
      view === 'favorites' && !favorites.size
        ? 'Bir karttaki yıldızı seçerek favorilerine ekleyebilirsin.'
        : 'Daha kısa bir ad yazmayı veya Tümü filtresini seçmeyi dene.';

    more.hidden = shown.length >= chosen.length;
  }

  $('total').textContent = numberFormat.format(meta.total);
  $('direct-total').textContent = numberFormat.format(meta.direct);

  const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-filter]')];
  tabs.forEach((tab) =>
    tab.addEventListener('click', () => {
      view = (tab.dataset.filter as FilterView) ?? 'strong';
      limit = step;
      tabs.forEach((t) => t.setAttribute('aria-pressed', String(t === tab)));
      render();
    })
  );

  search.addEventListener('input', () => {
    titleFilter = normalize(search.value.trim());
    limit = step;
    render();
  });

  sort.addEventListener('change', () => {
    limit = step;
    render();
  });

  more.addEventListener('click', () => {
    const next = grid.children.length;
    limit += step;
    render();
    (grid.children[next] as HTMLElement | undefined)
      ?.querySelector<HTMLElement>('.open-card')
      ?.focus({ preventScroll: true });
  });

  $('close-detail').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  dlg.addEventListener('close', () => {
    selected = null;
    const opener = [...grid.children].find(
      (x) => (x as HTMLElement).dataset.key === triggerKey
    ) as HTMLElement | undefined;
    (
      opener?.querySelector<HTMLElement>('.open-card') ||
      tabs.find((tab) => tab.dataset.filter === view)
    )?.focus();
  });

  detailFavorite.addEventListener('click', () => {
    if (selected) toggle(selected);
  });

  render();
}

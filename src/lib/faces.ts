import type { CollectionEntry } from 'astro:content';
import { getDeveloper } from '../data/developers';

export type Face = CollectionEntry<'faces'> | CollectionEntry<'archive'>;
export type FaceData = Face['data'];

/** Galeri görünümleri: istemci betiği aynı kimlikleri kullanır. */
export const VIEWS = [
  { id: 'strong', label: 'Temalar' },
  { id: 'apps', label: 'Uygulamalar' },
  { id: 'all', label: 'Tümü' },
  { id: 'direct', label: 'Play linkli' },
  { id: 'favorites', label: 'Favoriler' },
  { id: 'archived', label: 'Adaya veda edenler' },
] as const;

export type ViewId = (typeof VIEWS)[number]['id'];

/** Filtrede gösterilen etiketler (sıra önemli). */
export const FILTER_TAGS = [
  'Analog',
  'Dijital',
  'Hibrit',
  'Hava Durumu',
  'Adım Sayısı',
  'Pil',
  'Nabız',
  'AOD',
  'Tarih',
] as const;

export const TAG_STYLES: Record<string, string> = {
  Analog: 'border-amber-300/30 bg-amber-300/10 text-amber-200',
  Dijital: 'border-sky-300/30 bg-sky-300/10 text-sky-200',
  Hibrit: 'border-violet-300/30 bg-violet-300/10 text-violet-200',
  'Hava Durumu': 'border-cyan-300/30 bg-cyan-300/10 text-cyan-200',
  'Adım Sayısı': 'border-lime-300/30 bg-lime-300/10 text-lime-200',
  Pil: 'border-teal-300/30 bg-teal-300/10 text-teal-200',
  Nabız: 'border-rose-300/30 bg-rose-300/10 text-rose-200',
  AOD: 'border-slate-300/30 bg-slate-300/10 text-slate-200',
  Tarih: 'border-orange-300/30 bg-orange-300/10 text-orange-200',
  Uygulama: 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200',
};

export const DEFAULT_TAG_STYLE = 'border-edge bg-panel/70 text-muted';

/** Kartta / detayda gösterilecek rozetler. */
export function displayTags(face: FaceData): string[] {
  if (face.status === 404) return ['Adaya veda (404)'];
  if (face.reason === 'no-image') return ['Adaya veda (Görselsiz)'];
  if (face.tags.length > 0) return face.tags;
  if (face.confidence === 'app') return ['Uygulama'];
  return ['Saat Teması'];
}

/** Görselsiz kayıtlar için deterministik yer tutucu tonu (0–4). */
export function toneOf(key: string): string {
  let sum = 0;
  for (const char of key) {
    sum = (sum + (char.codePointAt(0) ?? 0) * 17) % 5;
  }
  return String(sum);
}

export function isArchived(face: FaceData): boolean {
  return face.status === 404 || face.reason === 'no-image';
}

export function noteFor(face: FaceData): string {
  if (face.status === 404) {
    return 'Bu tema Google Play’den kaldırılmış (404). Takeout kaydı arşiv olarak saklanıyor.';
  }
  if (face.reason === 'no-image') {
    return 'Bu kaydın Google Play görseli bulunamadığı için arşive taşındı.';
  }
  const text = face.fullDescription ?? face.description;
  if (text) return text;
  if (face.linkType === 'verified') {
    return 'Bu başlık Google Play’deki uygulama sayfasıyla eşleştirildi.';
  }
  if (face.linkType === 'direct') {
    return 'Bu bağlantı, Takeout kaydındaki paket kimliğine dayanıyor. Mağaza kaydı kaldırılmış olabilir.';
  }
  return 'Takeout bu kayıtta paket kimliği vermedi. Google Play aramasından doğru kadranı seç.';
}

export function playLabel(face: FaceData): string {
  return face.linkType === 'search' ? 'Google Play’de ara' : 'Google Play sayfası';
}

// ---- Geliştirici ------------------------------------------------------------

export interface FaceDeveloper {
  id: string;
  name: string;
  url?: string;
  /** `namespace`: geliştirici bilinmiyor, aynı paket ailesinden çıkarıldı. */
  source: 'developer' | 'namespace';
}

/** Birden çok geliştiricinin ortak kullandığı paket alanları: gruplanmaz. */
const SHARED_NAMESPACES = new Set(['com.watchfacestudio', 'com.google', 'com.samsung']);

export function developerOf(face: FaceData): FaceDeveloper | undefined {
  const known = getDeveloper(face);
  if (known) return { ...known, source: 'developer' };
  if (face.key.startsWith('title:')) return undefined;
  const [tld, owner] = face.key.split('.');
  const namespace = `${tld}.${owner}`;
  if (!owner || owner.length < 3 || SHARED_NAMESPACES.has(namespace.toLowerCase())) return undefined;
  return { id: `paket-${namespace.toLowerCase().replace(/\W+/g, '-')}`, name: namespace, source: 'namespace' };
}

const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');

/** `base` ayarına (GitHub Pages alt dizini vb.) saygı duyan yol üretir. */
export function withBase(path = ''): string {
  return `${base}${path.replace(/^\/+/, '')}`;
}

export function faceUrl(id: string): string {
  return withBase(`tema/${id}/`);
}

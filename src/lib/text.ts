/**
 * Sunucu (derleme) ve istemci tarafında ortak kullanılan metin yardımcıları.
 * Arama dizini ile istemci araması aynı `normalize` çıktısını kullanmalı.
 */

/** Büyük/küçük harf, aksan ve Türkçe ı/i farklarını yok sayan arama biçimi. */
export function normalize(value: string): string {
  return value
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i');
}

/** URL'de güvenle kullanılabilen, okunabilir kimlik üretir. */
export function slugify(value: string): string {
  return (
    normalize(value)
      .replace(/[^a-z0-9._]+/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '')
      .slice(0, 96) || 'tema'
  );
}

import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';
import { slugify } from './lib/text';

/**
 * Python betikleri (scripts/*.py) `src/data/*.json` dosyalarını üretir;
 * buradaki şema o dosyaların sözleşmesidir. Alan eklenirse önce burayı güncelle.
 */
const face = z.object({
  key: z.string(),
  title: z.string(),
  confidence: z.enum(['strong', 'candidate', 'app']),
  linkType: z.enum(['verified', 'direct', 'search']),
  url: z.string(),
  thumb: z.string().optional(),
  description: z.string().optional(),
  fullDescription: z.string().optional(),
  tags: z.array(z.string()).default([]),
  status: z.number().optional(),
  reason: z.string().optional(),
  /** İsteğe bağlı: verilirse src/data/developers.ts tahmini yerine kullanılır. */
  developer: z.object({ id: z.string(), name: z.string(), url: z.string().optional() }).optional(),
  /** Takeout'taki sıra: "Son edinilen" sıralaması için. */
  order: z.number(),
});

/** `{ meta, faces: [...] }` biçimini, URL-dostu benzersiz `id`'li diziye çevirir. */
function facesFrom(text: string) {
  const { faces } = JSON.parse(text) as { faces: Record<string, unknown>[] };
  const seen = new Set<string>();
  return faces.map((entry, order) => {
    const base = slugify(String(entry.key));
    let id = base;
    for (let n = 2; seen.has(id); n++) id = `${base}-${n}`;
    seen.add(id);
    return { ...entry, id, order };
  });
}

const faces = defineCollection({
  loader: file('src/data/temalar.json', { parser: facesFrom }),
  schema: face,
});

const archive = defineCollection({
  loader: file('src/data/adaya-veda-edenler.json', { parser: facesFrom }),
  schema: face,
});

export const collections = { faces, archive };

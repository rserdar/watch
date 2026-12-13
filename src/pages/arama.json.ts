import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { normalize } from '../lib/text';

/**
 * Açıklama metinleri HTML'i şişirmesin diye ayrı bir statik dosyada.
 * İstemci yalnızca kullanıcı aramaya başladığında indirir: `{ [id]: aranabilir metin }`.
 */
export const GET: APIRoute = async () => {
  const faces = await getCollection('faces');
  const index = Object.fromEntries(
    faces.map((face) => [
      face.id,
      normalize(`${face.data.fullDescription ?? face.data.description ?? ''}`),
    ])
  );
  return Response.json(index);
};

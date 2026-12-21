#!/usr/bin/env node
/**
 * Google Play'den her temanın yayıncısını (geliştirici) çeker ve
 * src/data/yayincilar.json dosyasına `{ "<paket>": { id, name, url } }` olarak yazar.
 *
 * Ayrı dosyada tutulur: import-takeout.py temalar.json'u yeniden üretse de kaybolmaz.
 * Önceden çekilen kayıtlar korunur; yalnızca eksikler istenir (`--all` hepsini yeniler).
 *
 * Kullanım: node scripts/fetch-developers.mjs [--all]
 */
import { readFile, writeFile } from 'node:fs/promises';

const ROOT = new URL('../', import.meta.url);
const SOURCES = ['src/data/temalar.json', 'src/data/adaya-veda-edenler.json'];
const OUTPUT = new URL('src/data/yayincilar.json', ROOT);
const CONCURRENCY = 8;
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
};

// Uygulama sayfasındaki ilk geliştirici bağlantısı: başlığın altındaki yayıncı adı.
const DEV_LINK_RE = /<a[^>]+href="(\/store\/apps\/(?:dev|developer)\?id=[^"]+)"[^>]*>\s*<span>([^<]+)<\/span>/;

/** src/lib/text.ts slugify ile aynı, ek olarak kesme işaretini atar (Monkey's → monkeys). */
function slugify(value) {
  return (
    value
      .toLocaleLowerCase('tr')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/ı/g, 'i')
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9._]+/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '')
      .slice(0, 96) || 'yayinci'
  );
}

function decodeEntities(text) {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Bulunursa yayıncıyı, sayfa yoksa (404) `null`, geçici hatada `undefined` döner. */
async function fetchDeveloper(pkg) {
  const url = `https://play.google.com/store/apps/details?id=${encodeURIComponent(pkg)}&hl=en&gl=US`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20_000) });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const match = DEV_LINK_RE.exec(await response.text());
      if (!match) return null;
      const name = decodeEntities(match[2]).trim();
      return { id: slugify(name), name, url: `https://play.google.com${decodeEntities(match[1])}` };
    } catch {
      await sleep(1000 * (attempt + 1));
    }
  }
  return undefined;
}

async function main() {
  const refreshAll = process.argv.includes('--all');
  const keys = new Set();
  for (const source of SOURCES) {
    const { faces } = JSON.parse(await readFile(new URL(source, ROOT), 'utf8'));
    // "title:" kayıtlarında paket kimliği yok: yayıncı sorgulanamaz.
    for (const face of faces) if (!face.key.startsWith('title:')) keys.add(face.key);
  }

  let existing = {};
  try {
    existing = JSON.parse(await readFile(OUTPUT, 'utf8'));
  } catch {
    // İlk çalıştırma: dosya henüz yok.
  }

  const queue = [...keys].filter((key) => refreshAll || !(key in existing));
  console.log(`${keys.size} paketten ${queue.length} tanesi sorgulanacak…`);

  const result = { ...existing };
  let done = 0;
  let missing = 0;
  async function worker() {
    while (queue.length > 0) {
      const pkg = queue.shift();
      const developer = await fetchDeveloper(pkg);
      if (developer) result[pkg] = developer;
      else missing++;
      if (++done % 50 === 0) console.log(`  ${done} tamamlandı`);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // Kararlı çıktı: anahtar sırasına göre.
  const sorted = Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(OUTPUT, `${JSON.stringify(sorted, null, 2)}\n`);
  const names = new Set(Object.values(sorted).map((developer) => developer.id));
  console.log(
    `Bitti: ${Object.keys(sorted).length} paket, ${names.size} yayıncı. Bulunamayan (kaldırılmış vb.): ${missing}.`
  );
}

await main();

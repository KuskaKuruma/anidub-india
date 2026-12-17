// Rebuild sitemap.xml from the public anime catalog.
// Run after adding anime: npm run seo:sitemap
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ORIGIN = 'https://dubbedanime.in';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = readFileSync(join(root, 'supabase-config.js'), 'utf8');
const supabaseUrl = config.match(/SUPABASE_URL = '([^']+)'/)[1];
const supabaseKey = config.match(/SUPABASE_ANON_KEY = '([^']+)'/)[1];

function xml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function urlEntry(loc, lastmod) {
  const mod = lastmod ? `\n    <lastmod>${xml(lastmod)}</lastmod>` : '';
  return `  <url>\n    <loc>${xml(loc)}</loc>${mod}\n  </url>`;
}

const LANG_ORDER = ['Tamil', 'Telugu', 'Hindi', 'Malayalam', 'Kannada', 'English', 'Bengali'];

async function fetchAll(path) {
  const rows = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        Range: `${from}-${from + pageSize - 1}`,
      },
    });
    if (!res.ok) {
      throw new Error(`Fetch failed (${res.status}) ${path}: ${await res.text()}`);
    }
    const batch = await res.json();
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }
  return rows;
}

function langList(langs) {
  return [...langs].sort((a, b) => {
    const ia = LANG_ORDER.indexOf(a);
    const ib = LANG_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
  });
}

function catalogHtml(anime, byAnime) {
  const counts = Object.fromEntries(LANG_ORDER.slice(0, 5).map((lang) => [lang, 0]));
  for (const langs of byAnime.values()) {
    for (const lang of langs) if (counts[lang] != null) counts[lang] += 1;
  }
  const countText = LANG_ORDER.slice(0, 5)
    .map((lang) => (counts[lang] ? `${counts[lang]} ${lang}` : `no ${lang} yet`))
    .join(', ');
  const groups = [
    ['Dubbed anime series', 'Series', 'index.html?type=Series'],
    ['Dubbed anime movies', 'Movie', 'index.html?type=Movie'],
  ];
  const used = new Set(['Series', 'Movie']);
  const sections = groups.map(([heading, type, href]) => {
    const items = anime
      .filter((row) => row.type === type)
      .sort((a, b) => a.title.localeCompare(b.title))
      .map((row) => {
        const langs = langList(byAnime.get(row.id) || []);
        const note = langs.length ? langs.join(', ') : 'Languages not listed yet';
        return `        <li><a href="anime.html?id=${row.id}">${xml(row.title)}</a> <span class="catalog-langs">${xml(note)}</span></li>`;
      });
    return `    <h3><a href="${href}">${heading}</a></h3>\n    <ul>\n${items.join('\n')}\n    </ul>`;
  });
  const other = anime.filter((row) => !used.has(row.type));
  if (other.length) {
    const items = other
      .sort((a, b) => a.title.localeCompare(b.title))
      .map((row) => {
        const langs = langList(byAnime.get(row.id) || []);
        const note = langs.length ? langs.join(', ') : 'Languages not listed yet';
        return `        <li><a href="anime.html?id=${row.id}">${xml(row.title)}</a> <span class="catalog-langs">${xml(note)}</span></li>`;
      });
    sections.push(`    <h3>Other titles</h3>\n    <ul>\n${items.join('\n')}\n    </ul>`);
  }
  return `  <section class="catalog-index" id="dubbed-anime-list">
    <h2>Dubbed anime list</h2>
    <p>DubbedAnime currently lists ${anime.length} anime. Titles with a dub row: ${xml(countText)}.</p>
${sections.join('\n')}
  </section>`;
}

const today = new Date().toISOString().slice(0, 10);
const languages = ['Tamil', 'Telugu', 'Hindi', 'Malayalam', 'Kannada'];
const anime = await fetchAll('anime?select=id,title,type,year,created_at&order=id.asc');
const dubs = await fetchAll('dubs?select=anime_id,language');
const byAnime = new Map();
for (const dub of dubs) {
  if (!dub.language) continue;
  if (!byAnime.has(dub.anime_id)) byAnime.set(dub.anime_id, new Set());
  byAnime.get(dub.anime_id).add(dub.language);
}

const entries = [
  urlEntry(`${ORIGIN}/`, today),
  urlEntry(`${ORIGIN}/schedule.html`, today),
  urlEntry(`${ORIGIN}/submit.html`, today),
  ...languages.map((lang) => urlEntry(`${ORIGIN}/?lang=${encodeURIComponent(lang)}`, today)),
  urlEntry(`${ORIGIN}/?type=Series`, today),
  urlEntry(`${ORIGIN}/?type=Movie`, today),
  ...anime.map((row) => {
    const lastmod = row.created_at ? String(row.created_at).slice(0, 10) : '';
    return urlEntry(`${ORIGIN}/anime.html?id=${encodeURIComponent(row.id)}`, lastmod);
  }),
];

const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
writeFileSync(join(root, 'sitemap.xml'), body);
console.log(`Wrote sitemap.xml with ${entries.length} URLs (${anime.length} anime).`);

const indexPath = join(root, 'index.html');
const indexHtml = readFileSync(indexPath, 'utf8');
const start = '<!-- seo-catalog:start -->';
const end = '<!-- seo-catalog:end -->';
const startAt = indexHtml.indexOf(start);
const endAt = indexHtml.indexOf(end);
if (startAt < 0 || endAt < startAt) {
  throw new Error('index.html is missing the seo-catalog markers');
}
const nextHtml = `${indexHtml.slice(0, startAt + start.length)}\n${catalogHtml(anime, byAnime)}\n  ${indexHtml.slice(endAt)}`;
writeFileSync(indexPath, nextHtml);
console.log(`Wrote the crawlable dubbed anime list into index.html (${dubs.length} dub rows).`);

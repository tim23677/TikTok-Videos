#!/usr/bin/env node
// Sammelt aktuelle Themen aus kostenlosen, öffentlichen Quellen als Rohmaterial für die Ideenfindung.
// Quellen: Google Trends (RSS), meistgelesene Wikipedia-Artikel, "An diesem Tag" (Wikipedia), Hacker News.
// Das sind keine TikTok-Daten. TikTok bietet ohne Partnerzugang keine Trend-Schnittstelle. Die Ergebnisse
// zeigen, worüber gerade viele Menschen lesen und suchen, und müssen noch auf Eignung geprüft werden.
//
// Aufruf: node scripts/trends.mjs [--geo DE] [--lang de] [--json]

import path from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = 'tiktok-videos-trend-script/1.0 (open source)';

export function decodeXml(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
}

/** Google-Trends-RSS: Titel, ungefähres Suchvolumen und Nachrichtenüberschriften je Thema. */
export function parseTrendsRss(xml) {
  const items = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = m[1];
    const pick = (tag) => {
      const r = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
      return r ? decodeXml(r[1]).trim() : '';
    };
    const news = [...block.matchAll(/<ht:news_item_title>([\s\S]*?)<\/ht:news_item_title>/g)].map((n) => decodeXml(n[1]).trim());
    const title = pick('title');
    if (title) items.push({ title, traffic: pick('ht:approx_traffic'), news: news.slice(0, 3) });
  }
  return items;
}

const WIKI_SKIP = /^(Wikipedia:|Spezial:|Special:|Hauptseite$|Main_Page$|Datei:|Kategorie:|Portal:|Hilfe:|Vorlage:|Benutzer)/;

/** Meistgelesene Wikipedia-Artikel ohne Verwaltungsseiten. */
export function parseWikiTop(json, limit = 15) {
  const articles = json?.items?.[0]?.articles || [];
  return articles
    .filter((a) => !WIKI_SKIP.test(a.article))
    .slice(0, limit)
    .map((a) => ({ title: a.article.replace(/_/g, ' '), views: a.views }));
}

/** "An diesem Tag": Ereignisse mit Jahr und zugehörigen Artikeln. */
export function parseOnThisDay(json, limit = 8) {
  return (json?.selected || []).slice(0, limit).map((e) => ({
    year: e.year,
    text: e.text,
    pages: (e.pages || []).slice(0, 2).map((p) => p.normalizedtitle || p.title),
  }));
}

async function getJson(url, ms = 12000) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function getText(url, ms = 12000) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

const pad = (n) => String(n).padStart(2, '0');

export async function collect({ geo = 'DE', lang = 'de', now = new Date() } = {}) {
  const out = { fetchedAt: now.toISOString(), geo, lang, sources: {}, errors: {} };
  const tasks = {
    googleTrends: async () => parseTrendsRss(await getText(`https://trends.google.com/trending/rss?geo=${geo}`)),
    wikipediaTop: async () => {
      // Die Zahlen für gestern sind manchmal noch nicht fertig, dann nimmt das Skript vorgestern.
      for (const back of [1, 2, 3]) {
        const d = new Date(now.getTime() - back * 86400000);
        try {
          const j = await getJson(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${lang}.wikipedia/all-access/${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}`);
          return parseWikiTop(j);
        } catch (e) {
          if (back === 3) throw e;
        }
      }
      return [];
    },
    onThisDay: async () => parseOnThisDay(await getJson(`https://api.wikimedia.org/feed/v1/wikipedia/${lang}/onthisday/selected/${pad(now.getUTCMonth() + 1)}/${pad(now.getUTCDate())}`)),
    hackerNews: async () => {
      const ids = (await getJson('https://hacker-news.firebaseio.com/v0/topstories.json')).slice(0, 12);
      const items = await Promise.all(ids.map((id) => getJson(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).catch(() => null)));
      return items.filter(Boolean).map((i) => ({ title: i.title, score: i.score, comments: i.descendants }));
    },
  };
  await Promise.all(Object.entries(tasks).map(async ([key, fn]) => {
    try {
      out.sources[key] = await fn();
    } catch (e) {
      out.errors[key] = String(e.message || e);
      out.sources[key] = [];
    }
  }));
  return out;
}

export function toMarkdown(r) {
  const L = [`# Themen-Rohmaterial (${r.fetchedAt.slice(0, 10)}, ${r.geo})`, ''];
  L.push('## Google Trends (Suchen in Deutschland, heute)');
  r.sources.googleTrends.slice(0, 15).forEach((t) => L.push(`- ${t.title}${t.traffic ? ` (${t.traffic})` : ''}${t.news[0] ? ` | ${t.news[0]}` : ''}`));
  L.push('', '## Meistgelesene Wikipedia-Artikel (gestern)');
  r.sources.wikipediaTop.forEach((t) => L.push(`- ${t.title} (${t.views.toLocaleString('de-DE')} Aufrufe)`));
  L.push('', '## An diesem Tag in der Geschichte');
  r.sources.onThisDay.forEach((e) => L.push(`- ${e.year}: ${e.text}${e.pages.length ? ` [${e.pages.join(', ')}]` : ''}`));
  L.push('', '## Hacker News (Tech, englisch)');
  r.sources.hackerNews.forEach((t) => L.push(`- ${t.title} (${t.score} Punkte, ${t.comments ?? 0} Kommentare)`));
  const errs = Object.entries(r.errors);
  if (errs.length) L.push('', '## Nicht erreichbar', ...errs.map(([k, v]) => `- ${k}: ${v}`));
  return L.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}

async function runCli() {
  const args = process.argv.slice(2);
  const get = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);
  const r = await collect({ geo: get('geo', 'DE'), lang: get('lang', 'de') });
  console.log(args.includes('--json') ? JSON.stringify(r, null, 2) : toMarkdown(r));
}

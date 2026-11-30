"""Ideenbewertung aus kostenlosen öffentlichen Quellen (ohne API-Schlüssel): Wikipedia-Seitenaufrufe (Interesse und Trend) und Google-News-RSS (Aktualität).
Bewertungsraster mit 8 Kriterien. Urteile wie Hook-Potenzial oder Verständlichkeit setzt der Trend-Recherche-Agent (Claude) ein, die
Datenkriterien berechnet dieses Modul. Nicht frei verfügbare Plattformdaten (TikTok-Trends) werden nicht abgefragt und sind im Bericht vermerkt."""
from __future__ import annotations
import json, re, urllib.parse, urllib.request, xml.etree.ElementTree as ET
from datetime import date, timedelta
from pathlib import Path
from . import paths

UA = {"User-Agent": "tiktok-videos-research/1.0 (lokales Hobbyprojekt)"}
CRITERIA = ["Hook-Potenzial", "Neugier", "emotionale Wirkung", "Verständlichkeit", "visuelle Umsetzbarkeit", "Produktionsaufwand (5 = gering)", "Wiedererkennungswert", "Zuschauerbindung"]

def get(url: str, timeout: int = 20, tries: int = 4) -> bytes:
    import time, urllib.error
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and i < tries - 1:
                time.sleep(float(e.headers.get("Retry-After", 3 * (i + 1)))); continue
            raise
    raise RuntimeError("unerreichbar")

def _wiki_search(q: str) -> list[str]:
    s = json.loads(get(f"https://de.wikipedia.org/w/api.php?action=query&list=search&srsearch={urllib.parse.quote(q)}&format=json&srlimit=3"))
    return [h["title"] for h in s.get("query", {}).get("search", [])]

def wiki_signal(topic: str) -> dict:
    hits = _wiki_search(topic)
    if not hits:   # Mehrwort-Thema ohne Treffer: längstes Einzelwort versuchen
        for w in sorted(re.findall(r"[A-Za-zÄÖÜäöüß]{4,}", topic), key=len, reverse=True)[:2]:
            hits = _wiki_search(w)
            if hits: break
    if not hits:
        return {"article": None, "avg_daily": 0, "trend": None}
    title = hits[0]; end = date.today() - timedelta(days=1); start = end - timedelta(days=59)
    url = ("https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/de.wikipedia/all-access/user/"
           f"{urllib.parse.quote(title.replace(' ', '_'), safe='')}/daily/{start:%Y%m%d}/{end:%Y%m%d}")
    items = json.loads(get(url)).get("items", [])
    views = [i["views"] for i in items]
    if len(views) < 20:
        return {"article": title, "avg_daily": 0, "trend": None, "related": hits}
    recent, prior = sum(views[-30:]) / 30, sum(views[:-30]) / max(len(views[:-30]), 1)
    return {"article": title, "avg_daily": round(recent), "trend": round(recent / prior, 2) if prior else None, "related": hits}

def news_signal(topic: str) -> dict:
    q = urllib.parse.quote(topic)
    root = ET.fromstring(get(f"https://news.google.com/rss/search?q={q}&hl=de&gl=DE&ceid=DE:de"))
    items = root.findall(".//item")
    heads = [(i.findtext("title") or "").strip() for i in items[:8]]
    return {"count": len(items), "headlines": heads}

def top_articles(n: int = 15) -> list[tuple[str, int]]:
    d = date.today() - timedelta(days=2)
    data = json.loads(get(f"https://wikimedia.org/api/rest_v1/metrics/pageviews/top/de.wikipedia/all-access/{d:%Y/%m/%d}"))
    arts = [(a["article"].replace("_", " "), a["views"]) for a in data["items"][0]["articles"]
            if not re.match(r"^(Wikipedia:|Spezial:|Hauptseite|Portal:|Datei:|Kategorie:|Hilfe:)", a["article"])]
    return arts[:n]

def score_signals(wiki: dict, news: dict) -> dict:
    """Berechnete Teilwerte 0 bis 5. Interesse: Seitenaufrufe pro Tag (logarithmisch), Aktualität: Trend und Nachrichtenmenge."""
    import math
    interest = 0 if not wiki["avg_daily"] else min(5, round(math.log10(max(wiki["avg_daily"], 1)) - 1, 1))
    interest = max(interest, 0)
    trend = wiki.get("trend"); trend_pts = 2.5 if trend is None else max(0, min(5, round(2.5 * trend, 1)))
    news_pts = min(5, round(news["count"] / 20, 1))
    return {"interesse_wikipedia": interest, "trend_wikipedia": trend_pts, "aktualitaet_news": news_pts}

def evaluate(topic: str, out_dir: Path | None = None) -> Path:
    out_dir = out_dir or (paths.ROOT / "ideas"); out_dir.mkdir(exist_ok=True)
    errors = []
    try: w = wiki_signal(topic)
    except Exception as e: w = {"article": None, "avg_daily": 0, "trend": None}; errors.append(f"Wikipedia: {e}")
    try: n = news_signal(topic)
    except Exception as e: n = {"count": 0, "headlines": []}; errors.append(f"Google News: {e}")
    sig = score_signals(w, n)
    slug = re.sub(r"[^a-z0-9]+", "-", topic.lower().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")).strip("-")[:40]
    p = out_dir / f"{date.today().isoformat()}-{slug}.md"
    L = [f"# Ideenbewertung: {topic}", "", f"Stand {date.today().isoformat()}. Quellen: Wikipedia-Seitenaufrufe (de) und Google-News-RSS, beide kostenlos und ohne Schlüssel.", ""]
    L += ["## Gemessene Signale", "", f"- Wikipedia-Artikel: {w['article']}, Ø {w['avg_daily']} Aufrufe pro Tag, Trend letzte 30 gegen vorherige 30 Tage: {w['trend']}",
          f"- Nachrichten: {n['count']} Treffer", ""]
    if n["headlines"]:
        L += ["Aktuelle Schlagzeilen (Aufhänger für Hooks, nicht kopieren):", ""] + [f"- {h}" for h in n["headlines"][:6]] + [""]
    L += ["Berechnete Teilwerte (0 bis 5): " + ", ".join(f"{k} {v}" for k, v in sig.items()), ""]
    L += ["## Bewertungsraster (vom Trend-Recherche-Agent auszufüllen, 0 bis 5)", "", "| Kriterium | Punkte | Begründung |", "|---|---|---|"] + [f"| {c} | | |" for c in CRITERIA]
    L += ["", "Summe höchstens 40, Mindestwert zur Produktion 28. Ideen unter dem Mindestwert werden verworfen oder neu gedacht.", "",
          "## Einschränkungen", "", "- TikTok stellt Trenddaten nicht kostenlos bereit. Dieses Raster nutzt nur öffentliche Quellen. Plattformtrends müssen manuell oder per Web-Suche belegt werden.", "- Wikipedia-Aufrufe messen allgemeines Interesse, nicht TikTok-Reichweite."]
    if errors: L += ["", "Abfragefehler: " + "; ".join(errors)]
    p.write_text("\n".join(L) + "\n", encoding="utf-8")
    return p

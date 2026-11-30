"""Kostenlose, lizenzkonforme Medien über die Openverse-API (ohne Schlüssel). Es werden nur CC0 und Public Domain Mark geliefert,
damit weder Namensnennung noch Einschränkungen nötig sind. Jede Datei wird mit Quelle und Lizenz im Projekt vermerkt."""
from __future__ import annotations
import json, urllib.parse, urllib.request
from pathlib import Path

UA = {"User-Agent": "tiktok-videos-assets/1.0"}

def _get(url, timeout=30):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()

def search_images(query: str, n: int = 5) -> list[dict]:
    url = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode({"q": query, "license": "cc0,pdm", "page_size": n, "mature": "false"})
    res = json.loads(_get(url))
    return [{"title": r.get("title"), "url": r["url"], "license": r["license"], "creator": r.get("creator"), "source": r.get("foreign_landing_url"), "id": r["id"]} for r in res.get("results", [])]

def fetch(project, query: str, name: str | None = None) -> dict | None:
    """Lädt das erste passende Bild nach assets/ und trägt Quelle und Lizenz in project.json ein."""
    hits = search_images(query, 5)
    for h in hits:
        ext = Path(urllib.parse.urlparse(h["url"]).path).suffix.lower() or ".jpg"
        if ext not in (".jpg", ".jpeg", ".png", ".webp"): continue
        dest = project.sub("assets", (name or h["id"]) + ext)
        try: dest.write_bytes(_get(h["url"], 60))
        except Exception: continue
        rec = {"path": str(dest.relative_to(project.path)), "source": h["source"] or h["url"], "license": h["license"].upper(), "attribution": f"{h['title']} ({h['creator']})"}
        project.data["assets"].append(rec); project.save(); project.log(f"Asset geladen: {rec['path']} ({rec['license']}) {rec['source']}")
        return rec
    return None

"""Kostenprüfung: findet bezahlte Dienste in Skills, Agenten, MCP-Servern und Plugins.

Die Liste PAID gibt Dienste an, die für die Nutzung ein Konto oder Guthaben brauchen oder pro Generierung abrechnen.
Sie ist eine Arbeitsannahme zum Erkennen, keine Preisauskunft. Dienste mit kostenlosem Kontingent stehen
trotzdem hier, weil sie ein Konto brauchen und das Kontingent sich ändern kann.
"""
from __future__ import annotations
import json, re
from pathlib import Path

PAID = {
    "fal": r"\bfal\.ai\b|\bFAL_KEY\b|fal-official|mcp__Fal__|\bfal-ai\b",
    "elevenlabs": r"elevenlabs|ELEVENLABS_API_KEY",
    "runway": r"\brunway(ml)?\b",
    "heygen": r"\bheygen\b",
    "higgsfield": r"\bhiggsfield\b",
    "openai": r"\bOPENAI_API_KEY\b|\bgpt-image|\bdall-e\b|openai\.com/v1",
    "replicate": r"\breplicate\b|REPLICATE_API",
    "runpod": r"\brunpod\b|RUNPOD_API_KEY",
    "eachlabs": r"eachlabs|EACHLABS_API_KEY",
    "ideogram": r"IDEOGRAM_API_KEY|ideogram\.ai",
    "upload-post": r"UPLOAD_POST_API_KEY|upload-post\.com",
    "publora": r"PUBLORA_API_KEY|publora",
    "apify": r"APIFY_TOKEN|apify\.com",
    "kie": r"KIE_API_KEY|kie\.ai",
    "twelvelabs": r"twelvelabs|TWELVELABS",
    "zhipu": r"open\.bigmodel\.cn|zhipu|ZHIPU",
    "seedance/kling/veo/luma": r"\bseedance\b|\bkling\b|\bveo[- ]?3\b|\blumaai\b|\bluma ai\b",
    "pexels": r"PEXELS_API_KEY",
    "cartesia": r"\bcartesia\b",
    "suno": r"\bsuno\b",
}
FREE_LOCAL = ["piper", "faster-whisper", "whisper.cpp", "blender", "three.js", "ffmpeg", "remotion", "manim"]

def scan(root: Path) -> dict:
    hits: dict[str, dict[str, set]] = {}
    for base, label in ((root / ".claude" / "skills", "skill"), (root / ".claude" / "agents", "agent")):
        if not base.exists():
            continue
        for p in base.rglob("*.md"):
            if label == "skill" and p.name != "SKILL.md":
                continue
            name = p.parent.name if label == "skill" else p.stem
            text = p.read_text(encoding="utf-8", errors="replace")
            for svc, rx in PAID.items():
                if re.search(rx, text, re.I):
                    hits.setdefault(f"{label}:{name}", {}).setdefault("dienste", set()).add(svc)
    mcp = json.loads((root / ".mcp.json").read_text()) if (root / ".mcp.json").exists() else {"mcpServers": {}}
    mcp_paid = {}
    for n, c in mcp["mcpServers"].items():
        blob = json.dumps(c)
        s = [svc for svc, rx in PAID.items() if re.search(rx, n + blob, re.I)]
        mcp_paid[n] = s
    settings = json.loads((root / ".claude" / "settings.json").read_text())
    plugins = {k: [svc for svc, rx in PAID.items() if re.search(rx, k, re.I)] for k in settings.get("enabledPlugins", {})}
    return {"skills_agents": {k: sorted(v["dienste"]) for k, v in sorted(hits.items())}, "mcp": mcp_paid, "plugins": plugins}

def report(root: Path) -> str:
    r = scan(root)
    out = ["# Kostenprüfung (automatisch erzeugt mit `python tiktok.py doctor --costs`)", ""]
    out.append("MCP-Server: " + "; ".join(f"{n}: {', '.join(s) or 'keine bekannten bezahlten Dienste'}" for n, s in r["mcp"].items()))
    out.append("")
    out.append("Plugins: " + "; ".join(f"{n}: {', '.join(s) or 'keine'}" for n, s in r["plugins"].items()))
    out.append("")
    out.append(f"Skills und Agenten mit Hinweis auf bezahlte oder kontogebundene Dienste: {len(r['skills_agents'])}")
    for k, v in r["skills_agents"].items():
        out.append(f"- {k}: {', '.join(v)}")
    return "\n".join(out) + "\n"

if __name__ == "__main__":
    print(report(Path(".")))

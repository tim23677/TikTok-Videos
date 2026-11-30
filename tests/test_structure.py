"""Struktur-Tests: Skills, Agenten, MCP- und Hook-Konfiguration, Kostenregel."""
import json, os, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent


def fm(path):
    t = path.read_text(encoding="utf-8", errors="replace")
    m = re.match(r"---\r?\n(.*?)\r?\n---", t, re.S)
    assert m, f"{path}: Frontmatter fehlt"
    return m.group(1)


def test_skills_have_frontmatter_and_unique_names():
    names = {}
    for f in (ROOT / ".claude" / "skills").glob("*/SKILL.md"):
        h = fm(f)
        n = re.search(r"^name:\s*(.+)$", h, re.M)
        d = re.search(r"^description:", h, re.M)
        assert n and d, f"{f}: name oder description fehlt"
        key = n.group(1).strip().strip("\"'")
        assert key not in names, f"doppelter Skillname {key}: {f} und {names[key]}"
        names[key] = f
    assert len(names) > 50
    assert "tiktok-director" in names


def test_agents_valid():
    expected = {"tiktok-video-director", "trend-research", "scriptwriting", "animation-3d", "voiceover",
                "video-editing", "asset-research", "video-qa", "publishing-prep"}
    found = set()
    for f in (ROOT / ".claude" / "agents").glob("*.md"):
        h = fm(f)
        found.add(re.search(r"^name:\s*(.+)$", h, re.M).group(1).strip())
        assert re.search(r"^description:", h, re.M)
    assert expected <= found, expected - found


def test_mcp_json_and_settings():
    d = json.loads((ROOT / ".mcp.json").read_text())
    assert {"blender", "kinocut", "automated-video-generator"} <= set(d["mcpServers"])
    s = json.loads((ROOT / ".claude" / "settings.json").read_text())
    for ev in ("SessionStart", "PreToolUse"):
        for blk in s["hooks"][ev]:
            for h in blk["hooks"]:
                p = ROOT / h["command"].replace("$CLAUDE_PROJECT_DIR/", "")
                assert p.exists() and os.access(p, os.X_OK), f"Hook fehlt oder nicht ausführbar: {p}"


def test_local_mcp_servers_are_free():
    """Neue MCP-Server dürfen keinen bekannten Bezahldienst ansprechen. Bestehende Altlast ist ausdrücklich aufgelistet."""
    from tiktok import cost_audit
    d = json.loads((ROOT / ".mcp.json").read_text())
    legacy_paid = {"fal-official", "elevenlabs"}
    for name, cfg in d["mcpServers"].items():
        hits = [svc for svc, rx in cost_audit.PAID.items() if re.search(rx, name + json.dumps(cfg), re.I)]
        if name not in legacy_paid:
            assert not hits, f"MCP-Server {name} verweist auf Bezahldienst {hits}"


def test_no_secrets_committed():
    bad = re.compile(r"sk_[a-f0-9]{30,}|sk-[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}")
    files = list((ROOT / "tiktok").rglob("*.py")) + [p for p in (ROOT / "scripts").rglob("*") if p.is_file()]
    files += [ROOT / "CLAUDE.md", ROOT / ".env.example", ROOT / ".mcp.json"]
    for p in files:
        if p.is_file():
            assert not bad.search(p.read_text(encoding="utf-8", errors="ignore")), f"Möglicher Schlüssel in {p}"
    gi = (ROOT / ".gitignore").read_text()
    assert ".env" in gi


def test_project_template_complete():
    for f in ("brief.md", "script.md", "storyboard.md", "shotlist.json", "qa-report.md", "production-log.md"):
        assert (ROOT / "projects" / "_vorlage" / f).exists(), f

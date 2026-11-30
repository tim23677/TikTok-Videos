"""Einheitliche Kommandozeile: doctor, idea, create, render, qa, export, status, fix, demo, voices, repurpose."""
from __future__ import annotations
import argparse, json, sys, traceback
from datetime import datetime
from pathlib import Path
from . import paths, profiles

DEMO_TEXT = ("Wusstest du, dass *über 80 Prozent* aller Flugzeuge pünktlich landen? "
             "Das liegt nicht am Zufall. Piloten folgen strengen Checklisten, bei jedem Flug, ohne Ausnahme. "
             "Ein *Airbus A320* fliegt mit etwa 840 Kilometern pro Stunde. Das sind ungefähr 233 Meter pro Sekunde. "
             "Und trotzdem bleibt der Flug ruhig, weil die Maschine ständig von Computern überwacht wird. "
             "Selbst wenn ein Triebwerk ausfällt, kann das Flugzeug sicher landen. "
             "Merk dir das beim nächsten Flug. Und schreib mir in die Kommentare, wovor du am meisten Angst hast.")

def logfile():
    d = paths.ROOT / "logs"; d.mkdir(exist_ok=True)
    return d / f"tiktok-{datetime.now():%Y%m%d}.log"

def say(msg: str):
    print(msg, flush=True)
    with open(logfile(), "a", encoding="utf-8") as f:
        f.write(f"{datetime.now():%H:%M:%S} {msg}\n")

def cmd_doctor(a):
    from . import doctor
    return doctor.run(costs=a.costs, as_json=a.json)

def cmd_voices(a):
    from . import tts
    for n, lic in tts.FREE_VOICES.items():
        say(f"{'installiert' if n in tts.installed() else 'fehlt      '} {n}: {lic}")
    return 0

def cmd_idea(a):
    from . import idea
    if not a.topic:
        say("Meistgelesene deutsche Wikipedia-Artikel (Anregung, kein TikTok-Trend):")
        for t, v in idea.top_articles(15): say(f"  {v:>8}  {t}")
        return 0
    p = idea.evaluate(a.topic); say(f"Bewertung geschrieben: {p.relative_to(paths.ROOT)}"); return 0

def build_brief(project, args, note):
    b = project.sub("brief.md"); t = b.read_text(encoding="utf-8")
    extra = f"\n\nModus {project['mode']}, Profil {project['profile']}, Engine {project['engine']}.\n" + (f"Hinweis: {note}\n" if note else "")
    b.write_text(t + extra, encoding="utf-8")

def cmd_create(a):
    from . import project as P, pipeline, render
    mode = profiles.select_mode(a.topic, a.mode)
    prof, eng, tpl, note = profiles.resolve(mode, render.available())
    if a.profile: prof = a.profile
    if mode == "repurpose":
        say("Repurposing braucht ein Eingangsvideo: python tiktok.py repurpose <video.mp4> --count 3"); return 2
    proj = P.create(a.topic, mode, prof, eng, a.duration, voice=a.voice)
    if a.whisper: proj.data["stt"]["model"] = a.whisper; proj.save()
    build_brief(proj, a, note)
    say(f"Projekt {proj.name}: Modus {mode}, Profil {prof} ({profiles.PROFILES[prof]['name']}), Engine {eng}" + (f"\nHinweis: {note}" if note else ""))
    proj.stage("brief", "done")
    script = None
    if a.script: script = Path(a.script).read_text(encoding="utf-8")
    elif a.text: script = a.text
    if script:
        s = proj.sub("script.md"); body = s.read_text(encoding="utf-8")
        s.write_text(body.split("## Sprechtext")[0] + "## Sprechtext\n\n" + script.strip() + "\n\n## Caption und Hashtags (Entwurf, wird vor dem Posten bestätigt)\n", encoding="utf-8")
    if not proj.spoken_text():
        proj.stage("script", "pending")
        say("Das Skript fehlt. Claude Code schreibt es mit dem Skill tiktok-director (Hook, Skript, Storyboard). Danach: python tiktok.py render " + proj.name)
        say("Oder direkt: python tiktok.py create \"...\" --text \"Dein Sprechtext\" / --script datei.txt"); return 0
    proj.stage("script", "done")
    return run_all(proj, a.no_qa, a.fix, a.export)

def run_all(proj, no_qa=False, fix=False, export=False):
    from . import pipeline, fix as fixmod
    say("Storyboard ..."); pipeline.plan_shots(proj); proj.stage("storyboard", "done")
    say("Stimme (Piper) und Transkription (Whisper) ..."); m = pipeline.stage_voiceover(proj, log=say); proj.stage("voiceover", "done")
    say(f"  Länge {m['duration']:.1f} s")
    say("Untertitel ..."); n = pipeline.stage_subtitles(proj); proj.stage("subtitles", "done" if proj["subtitles"]["enabled"] else "skipped"); say(f"  {n} Einblendungen")
    say("Render ..."); r = pipeline.stage_render(proj, log=say)
    if r["failed"]:
        proj.stage("render", "failed"); say(f"Render unvollständig: {len(r['failed'])} Shot(s). Wiederholen mit: python tiktok.py render {proj.name}"); return 1
    proj.stage("render", "done")
    say("Zusammenbau ..."); pipeline.stage_assemble(proj); proj.stage("assemble", "done")
    if no_qa: return 0
    say("QA ...")
    res = fixmod.run(proj, log=say) if fix else pipeline.stage_qa(proj, log=say)
    say(f"QA: {res['score']} von 100, {'bestanden' if res['passed'] else 'NICHT bestanden'}")
    if res["passed"] and export:
        say(f"Export: {pipeline.stage_export(proj)}")
    elif res["passed"]:
        say(f"Fertig. Exportieren mit: python tiktok.py export {proj.name}")
    return 0 if res["passed"] else 1

def cmd_render(a):
    from . import project as P, pipeline
    proj = P.resolve_project(a.project)
    if a.shots:
        pipeline.stage_voiceover(proj); r = pipeline.stage_render(proj, only=a.shots.split(","), log=say)
        return 1 if r["failed"] else 0
    if not proj.spoken_text(): say("script.md hat keinen Sprechtext."); return 2
    return run_all(proj, a.no_qa, a.fix, False)

def cmd_qa(a):
    from . import project as P, pipeline, fix as fixmod
    proj = P.resolve_project(a.project)
    res = fixmod.run(proj, log=say) if a.fix else pipeline.stage_qa(proj, deep=not a.fast, log=say)
    say(f"QA: {res['score']} von 100 (Schwelle {res['threshold']}): {'bestanden' if res['passed'] else 'NICHT bestanden'}")
    for c in res["checks"]:
        if c["status"] in ("fail", "warn"): say(f"  {c['status'].upper()} {c['name']}: {c['detail']}")
    say(f"Bericht: projects/{proj.name}/qa-report.md"); return 0 if res["passed"] else 1

def cmd_export(a):
    from . import project as P, pipeline
    proj = P.resolve_project(a.project)
    say(f"Export: {pipeline.stage_export(proj, force=a.force)}"); return 0

def cmd_status(a):
    from . import project as P
    dirs = [P.resolve_project(a.project).path] if a.project else sorted(d for d in paths.PROJECTS.iterdir() if (d / "project.json").exists())
    if not dirs: say("Keine Projekte. Neues Projekt: python tiktok.py create \"Thema\""); return 0
    for d in dirs:
        p = P.Project(d); s = p["status"]; q = p["quality"]
        say(f"{p.name}: {p['mode']} / {p['engine']} / {p['format']['target_duration_s']:g} s, QA {q['status']}" + (f" ({q['score']})" if q["score"] is not None else "") + (f", Ausgabe {p['output']}" if p["output"] else ""))
        say("  " + " ".join(f"{k}:{v}" for k, v in s.items()))
        say(f"  Kosten: geschätzt {p['costs']['estimated_eur']} EUR, tatsächlich {p['costs']['actual_eur']} EUR")
    return 0

def cmd_repurpose(a):
    from . import repurpose
    v = Path(a.video)
    if not v.exists(): say(f"Datei nicht gefunden: {v}"); return 2
    out = paths.OUTPUT / f"repurpose-{v.stem}"; outs = repurpose.run(v, out, a.count, a.language, a.whisper or "small", log=say)
    say(f"{len(outs)} Shorts in {out.relative_to(paths.ROOT)}"); return 0

def cmd_demo(a):
    from . import project as P, render
    say("Demo: kostenloses deutsches Beispielvideo ohne API-Schlüssel (Piper, Whisper, Three.js, FFmpeg)")
    mode = a.mode or ("threejs" if render.available()["threejs"] else "faceless")
    ns = argparse.Namespace(topic="Warum Flugzeuge pünktlich landen", mode=mode, profile=None, duration=60.0, voice="de_DE-thorsten-high", whisper=None, script=None,
                            text=DEMO_TEXT, no_qa=False, fix=True, export=True)
    return cmd_create(ns)

def main(argv=None):
    ap = argparse.ArgumentParser(prog="tiktok", description="Kostenlose lokale Produktion deutscher TikTok-Videos")
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("doctor", help="Werkzeuge und Kosten prüfen"); s.add_argument("--costs", action="store_true"); s.add_argument("--json", action="store_true"); s.set_defaults(f=cmd_doctor)
    s = sub.add_parser("voices", help="freigegebene Stimmen anzeigen"); s.set_defaults(f=cmd_voices)
    s = sub.add_parser("idea", help="Idee bewerten (ohne Thema: Anregungen)"); s.add_argument("topic", nargs="?"); s.set_defaults(f=cmd_idea)
    s = sub.add_parser("create", help="Projekt anlegen und produzieren"); s.add_argument("topic")
    s.add_argument("--mode", default="auto", help="auto, " + ", ".join(profiles.MODES)); s.add_argument("--profile", choices=list(profiles.PROFILES))
    s.add_argument("--duration", type=float, default=60.0); s.add_argument("--voice", default="de_DE-thorsten-high"); s.add_argument("--whisper", choices=["tiny", "base", "small", "medium", "large-v3"])
    s.add_argument("--script"); s.add_argument("--text"); s.add_argument("--no-qa", action="store_true"); s.add_argument("--fix", action="store_true", help="QA mit automatischer Korrektur")
    s.add_argument("--export", action="store_true"); s.set_defaults(f=cmd_create)
    s = sub.add_parser("render", help="fehlende Stufen ausführen und fortsetzen"); s.add_argument("project"); s.add_argument("--shots", help="nur diese Shots, z. B. s03,s04")
    s.add_argument("--no-qa", action="store_true"); s.add_argument("--fix", action="store_true"); s.set_defaults(f=cmd_render)
    s = sub.add_parser("qa", help="Video prüfen"); s.add_argument("project"); s.add_argument("--fix", action="store_true"); s.add_argument("--fast", action="store_true", help="ohne Transkription"); s.set_defaults(f=cmd_qa)
    s = sub.add_parser("export", help="nach output/ übergeben (nur nach bestandener QA)"); s.add_argument("project"); s.add_argument("--force", action="store_true"); s.set_defaults(f=cmd_export)
    s = sub.add_parser("status", help="Produktionsstatus"); s.add_argument("project", nargs="?"); s.set_defaults(f=cmd_status)
    s = sub.add_parser("repurpose", help="langes Video in Shorts umwandeln"); s.add_argument("video"); s.add_argument("--count", type=int, default=3)
    s.add_argument("--language", default="de"); s.add_argument("--whisper"); s.set_defaults(f=cmd_repurpose)
    s = sub.add_parser("demo", help="kostenloses Beispielvideo von Anfang bis Ende"); s.add_argument("--mode"); s.set_defaults(f=cmd_demo)
    a = ap.parse_args(argv)
    try:
        return a.f(a) or 0
    except SystemExit as e:
        if isinstance(e.code, str): print("Fehler:", e.code, file=sys.stderr); return 1
        raise
    except KeyboardInterrupt:
        print("Abgebrochen. Mit demselben Befehl wird fortgesetzt.", file=sys.stderr); return 130
    except Exception as e:
        with open(logfile(), "a", encoding="utf-8") as f: f.write(traceback.format_exc())
        print(f"Fehler: {e}\n(Details in {logfile().relative_to(paths.ROOT)})", file=sys.stderr); return 1

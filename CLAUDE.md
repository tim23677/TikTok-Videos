# TikTok-Videos

Projekt-Repo für KI-generierte TikTok-Videos. Skills liegen in .claude/skills, Plugins in .claude/settings.json, MCP-Server in .mcp.json.

## Grundregeln

Keys stehen nur in der lokalen .env und werden in Konfigurationsdateien als ${VARIABLE} referenziert. Niemals Keys, Tokens oder eine .env committen. Gepostet wird nur nach meiner ausdrücklichen Freigabe im aktuellen Chat. Jede Plattform, jeder Zeitpunkt und jede Caption wird vorher von mir bestätigt.

Das Zielformat ist MP4 (H.264, AAC), 1080x1920, 9:16, 30 fps, 20 bis 45 Sekunden. Der Hook liegt in den ersten 2 Sekunden.

## Ordnerstruktur

Jedes Video bekommt einen Ordner projects/JJJJ-MM-TT-thema/ mit script.md, assets/ und notes.md. Wiederverwendbare Dateien (Logos, Schriften, Musik) liegen in assets/, Musik in assets/music/. Fertige Videos landen in output/ (nicht versioniert). Externe Tools liegen in tools/.

## Standard-Ablauf pro Video

1. Idee und Hook recherchieren. Skills: viral-tiktok-content, tiktok-marketing mit tt-trend-mapper und tt-hook-scripter.
2. Skript schreiben, 9:16, 20 bis 45 Sekunden, Hook in den ersten 2 Sekunden. Skills: repurpose-tiktok, tt-hook-scripter, tt-caption-writer, tt-humanizer. Ergebnis in projects/.../script.md.
3. Voiceover erzeugen mit ElevenLabs (MCP-Server elevenlabs, Skill elevenlabs).
4. Bilder und Clips erzeugen mit fal (MCP-Server fal-official). Weitere Generatoren: Skills ugc-video-generation, tiktok-ad-creative-generation, ltx2.
5. Video mit Untertiteln zusammensetzen mit HyperFrames (Plugin hyperframes) oder Remotion (Plugin remotion). Für schnelle Faceless-Videos alternativ short-video-maker (MCP-Server, Docker, siehe tools/short-video-maker) oder MoneyPrinterTurbo (siehe tools/moneyprinter-setup.md).
6. Nachbearbeitung und Export als MP4 1080x1920 mit dem Plugin ffmpeg-skill und dem Skill ffmpeg. Einen Skill video-edit von HeyGen gibt es im Quell-Repo heygen-com/skills nicht, er ist deshalb nicht installiert.
7. Posten nur nach meiner ausdrücklichen Freigabe mit dem Skill upload-post. Vorher zeige ich die Datei, Caption, Plattform und Zeit zur Bestätigung.

## MCP-Server

fal-official (https://mcp.fal.ai/mcp-relay, OAuth) ist der Standard für alle fal-Aufgaben. Das Plugin fal-ai bringt zusätzlich einen lokalen fal-Server mit (erscheint als plugin:fal-ai:fal-ai, hier fal-plugin genannt, braucht FAL_KEY). Nur verwenden, wenn fal-official etwas nicht kann.

elevenlabs (https://api.elevenlabs.io/v1/mcp, OAuth) ist der gehostete ElevenLabs-Server. Der alte lokale Server elevenlabs-mcp ist veraltet und nicht eingerichtet.

short-video-maker (http://localhost:3123/mcp/sse) läuft nur, wenn der Docker-Container aus tools/short-video-maker gestartet ist.

Das Plugin fal-ai startet außerdem die Server playwright, memory, allpepper-memory-bank, sequential-thinking und fal-ai-docker aus der .mcp.json seines Quell-Repos. Sie sind für dieses Projekt nicht nötig.

## Arbeitsweise

Vor dem Erzeugen kostenpflichtiger Medien (fal, ElevenLabs, ugc-video-generation) nenne ich kurz, was erzeugt wird und was es etwa kostet, und warte bei größeren Mengen auf meine Bestätigung. Zwischenstände speichere ich im Projektordner des jeweiligen Videos.

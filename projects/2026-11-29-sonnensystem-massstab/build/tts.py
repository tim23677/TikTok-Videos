import ssl, asyncio, json, subprocess, sys
ssl.create_default_context = (lambda o: (lambda *a, **k: o(cafile="/root/.ccr/ca-bundle.crt")))(ssl.create_default_context)
import edge_tts
LINES = json.load(open("narration.json"))
VOICE = "de-DE-ChristophNeural"
async def one(i, text):
    c = edge_tts.Communicate(text, VOICE, rate="+4%", boundary="WordBoundary")
    words = []
    with open(f"voice_{i}.mp3", "wb") as f:
        async for ch in c.stream():
            if ch["type"] == "audio": f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                words.append({"t": ch["offset"]/1e7, "d": ch["duration"]/1e7, "w": ch["text"]})
    dur = float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f"voice_{i}.mp3"]))
    return {"i": i, "text": text, "dur": dur, "words": words}
async def main():
    out = await asyncio.gather(*[one(i, t) for i, t in enumerate(LINES)])
    json.dump(out, open("voice_meta.json", "w"), ensure_ascii=False, indent=1)
    for o in out: print(o["i"], round(o["dur"],2), o["text"][:50])
asyncio.run(main())

"""StickyStory voice: edge-tts (free) -> public/sticky/voice.mp3 + words.json [[start_s, word], ...]."""
import asyncio, json, os, re, sys
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "sticky")
VOICE = sys.argv[1] if len(sys.argv) > 1 else "en-US-AndrewNeural"
RATE = sys.argv[2] if len(sys.argv) > 2 else "+6%"
md = open(os.path.join(OUT, "SCRIPT.md"), encoding="utf-8").read()
text = " ".join(md.split("## Script (one steady tone)")[1].split())

async def main():
    c = edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary")
    words, audio = [], bytearray()
    async for ch in c.stream():
        if ch["type"] == "audio": audio += ch["data"]
        elif ch["type"] == "WordBoundary": words.append([round(ch["offset"] / 1e7, 3), ch["text"], round(ch["duration"] / 1e7, 3)])
    open(os.path.join(OUT, "voice.mp3"), "wb").write(audio)
    json.dump(words, open(os.path.join(OUT, "words.json"), "w"), indent=0)
    print(len(words), "words, last at", words[-1])

asyncio.run(main())

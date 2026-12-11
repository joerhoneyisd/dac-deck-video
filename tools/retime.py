#!/usr/bin/env python3
"""Lay the video out from the narration clips: writes index.html.

Each slide lasts as long as its narration, plus a short lead-in and pause:
  - the slide starts sliding in at T
  - its narration starts at T + LEAD (once the slide has landed)
  - the next slide starts sliding in GAP seconds after the narration ends
  - a slide's scene stays on for SLIDE seconds more, while it slides out
Builds follow the narration too. An element with data-cue="phrase" (and
everything inside it) builds as the narrator says that phrase: the phrase is
looked up in the clip's word-level transcript (assets/Narration/*.transcript.json)
and its time is written to cues.js. "phrase +0.5" shifts it by half a second;
"phrase@2" uses the phrase's second occurrence. Elements with no cue build as
the slide lands, as in the deck. data-until="phrase" stretches a build so it
ends as that phrase is said (with data-ease="none" for a steady pace).

Re-run after replacing any clip in assets/Narration:  python3 tools/retime.py
(transcribe a new clip first, see README). Needs ffprobe.
"""
import json, os, re, subprocess

LEAD, GAP, SLIDE, TAIL = 0.8, 0.8, 0.64, 3.0
PRE = 0.15  # a cued build starts this long before its word, so it lands as it's said
N = 12
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def length(path):
    out = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                   "-of", "csv=p=0", path])
    return float(out)


def r(x):
    return f"{x:.3f}".rstrip("0").rstrip(".")


clips = [f"assets/Narration/11L_DAC_Deck_{n}.mp3" for n in range(1, N + 1)]
lens = [length(os.path.join(ROOT, c)) for c in clips]

# Round once, here, and derive every length from the rounded starts: a slide
# leaves exactly when the next arrives, and at the start of a move the slides
# travel ~17 px per ms, so even 1 ms of drift opens a visible gap.
starts, t = [], 0.0
for L in lens:
    starts.append(round(t, 3))
    t += LEAD + L + GAP
end = round(starts[-1] + LEAD + lens[-1] + TAIL, 3)

scenes, audio = [], []
for i in range(N):
    n = i + 1
    sid = f"slide-{n:02d}"
    dur = round((starts[i + 1] - starts[i] + SLIDE) if n < N else end - starts[i], 3)
    scenes.append(f'''      <div
        id="{sid}"
        class="clip"
        data-composition-id="{sid}"
        data-composition-src="compositions/{sid}.html"
        data-start="{r(starts[i])}"
        data-duration="{r(dur)}"
        data-track-index="0"
        data-track-kind="graphics"
        data-width="1920"
        data-height="1080"
        style="z-index: {n}"
      ></div>''')
    audio.append(f'''      <audio
        id="narration-{n:02d}"
        class="clip"
        src="{clips[i]}"
        data-start="{r(starts[i] + LEAD)}"
        data-duration="{r(lens[i])}"
        data-track-index="2"
        data-volume="1"
      ></audio>''')

html = f'''<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <!-- Layout and colours ported from ../dac-deck/deck.css -->
    <link rel="stylesheet" href="styles.css" />
    <!-- The deck's builds as GSAP moves, shared by every slide -->
    <script src="deck-kit.js"></script>
    <!-- When each cued build starts: written by tools/retime.py from the transcripts -->
    <script src="cues.js"></script>
  </head>
  <body>
    <!-- Laid out by tools/retime.py from the narration clips' lengths. -->
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="{r(end)}"
      data-width="1920"
      data-height="1080"
    >
      <!-- Slides 1-12 of the deck (the empty standby slide is left out).
           Each overlaps the next by {SLIDE}s, while one slides out and the next slides in. -->
{chr(10).join(scenes)}

      <!-- Held in place across slides: footer and page number, week tracker, progress bar -->
      <div
        id="chrome"
        class="clip"
        data-composition-id="chrome"
        data-composition-src="compositions/chrome.html"
        data-start="0"
        data-duration="{r(end)}"
        data-track-index="1"
        data-track-kind="graphics"
        data-width="1920"
        data-height="1080"
        style="z-index: 50"
      ></div>

      <!-- Narration, one clip per slide -->
{chr(10).join(audio)}
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      const tl = gsap.timeline({{ paused: true }});
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
'''
open(os.path.join(ROOT, "index.html"), "w").write(html)

# ---------- cues: phrase -> seconds from the scene's start ----------
def norm(w):
    return re.sub(r"[^a-z0-9']", "", w.lower())


cues, problems = {}, []
for i in range(N):
    n = i + 1
    sid = f"slide-{n:02d}"
    tpath = os.path.join(ROOT, f"assets/Narration/11L_DAC_Deck_{n}.transcript.json")
    html = open(os.path.join(ROOT, f"compositions/{sid}.html")).read()
    keys = list(dict.fromkeys(re.findall(r'data-(?:cue|until)="([^"]+)"', html)))
    if not keys:
        continue
    if not os.path.exists(tpath):
        problems.append(f"{sid}: no transcript, its cued builds fall back to the slide's arrival")
        continue
    words = json.load(open(tpath))
    toks = [norm(w["text"]) for w in words]
    cues[sid] = {}
    for key in keys:
        m = re.fullmatch(r"\s*(.+?)(?:@(\d+))?\s*(?:([+-]\s*[\d.]+))?\s*", key)
        phrase, nth, shift = m.group(1), int(m.group(2) or 1), float((m.group(3) or "0").replace(" ", ""))
        want = [norm(w) for w in phrase.split()]
        hits = [j for j in range(len(toks) - len(want) + 1) if toks[j:j + len(want)] == want]
        if len(hits) < nth:
            problems.append(f'{sid}: "{key}" is not in the narration')
            continue
        cues[sid][key] = round(max(0.0, LEAD + words[hits[nth - 1]]["start"] + shift - PRE), 3)

with open(os.path.join(ROOT, "cues.js"), "w") as f:
    f.write("/* Written by tools/retime.py: for each slide, when each data-cue's builds\n"
            "   start, in seconds from the slide's start. Do not edit by hand. */\n")
    f.write("window.DAC_CUES = " + json.dumps(cues, indent=2) + ";\n")
for p in problems:
    print("WARNING", p)

# fallbacks, used only when a scene is previewed on its own
times = {"starts": [round(x, 3) for x in starts], "end": round(end, 3)}
print(json.dumps(times))
print(f"{N} slides, {end:.2f}s ({int(end // 60)}:{end % 60:05.2f})")

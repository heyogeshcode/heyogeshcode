# Wing Dash

A tiny one-button tap-to-fly game that lives inside the portfolio. One
determined little bird, a sky full of giant pencils, and a best score worth
chasing. Every bird feather, pencil, cloud, sound and level rule here is
original and made for this project.

No build step, no libraries, no image or audio files — just HTML, CSS, Canvas 2D
and vanilla JavaScript.

## Play locally

From the repository root:

```bash
python3 server.py
```

Then open <http://localhost:8000/wing-dash/> (or go to the portfolio's
**Play** section and press **Play Wing Dash**). Any static web server works;
the game uses relative paths so it also runs from a GitHub Pages subfolder.

## Controls

| Action | Touch / mouse | Keyboard |
| --- | --- | --- |
| Start the game | Tap / click **Start the Game** | `Enter` / `Space` on the button |
| Flap / start flying | Tap / click anywhere in the sky | `Space` or `↑` |
| Pause / resume | HUD pause button | `Esc` |
| Mute / unmute | HUD speaker button | `M` |
| Retry | **Retry** button or tap the dimmed backdrop | `Space` or `↑` |
| Back to home | HUD home button / **Home** | — |

The page locks scrolling and pinch-zoom while playing, and automatically pauses
if the tab is hidden or you navigate away mid-run.

## What is inside

- **Procedural art** — a layered-feather coral bird with flapping wings, blinks,
  tilt and glossy highlights; eight colored-pencil designs with distinct barrel
  patterns (stripes, dots, zigzags, stars, chevrons, waves), erasers or pocket
  clips, sharpened wood and shaded metal ferrules; mirrored floor reflections
  for the pencils and bird; a sketchbook sky with rainbow, sun rays, clouds,
  hills, flowers and a ruler-tick ground.
- **Fair physics** — fixed 120 Hz simulation with delta time, gravity, a flap
  impulse and a terminal fall speed. The same tuning applies at 60 Hz, 120 Hz
  or 144 Hz displays.
- **Forgiving hitboxes** — the bird collides as a small circle inside its body,
  while the pencils collide along a narrower inner barrel.
- **Gradual difficulty** — speed and gap size ease from comfortable to brisk
  over the first twenty gates.
- **Synthesized sound** — eight distinct Web Audio cues (click, start, flap,
  score, hit, fall, game over, new best), shaped in code. The AudioContext is
  only created after your first tap/click/key press. A gentle compressor keeps
  the mix soft and clip-free.
- **Cookie save** — a single `wingdash_save` cookie (one-year expiry) stores the
  best score, top five runs, games played and mute preference. Missing or
  malformed cookies safely fall back to defaults.
- **Responsive and high-DPI** — portrait and landscape layouts, safe-area
  padding, bounded HUD for short landscape screens, and a canvas backing store
  matched to the device pixel ratio.
- **Accessible** — semantic buttons with labels, live score announcements,
  visible focus styles, reduced-motion support and a keyboard path for every
  action.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Home screen, game layer, HUD, pause and game-over overlays |
| `style.css` | Shared portfolio palette, handwritten type, layout and overlays |
| `game.js` | Canvas art, state machine, physics, input, HUD and test snapshot |
| `audio.js` | Web Audio synthesizer (`window.WingDashAudio`) |
| `storage.js` | Cookie save/load with sanitising (`window.WingDashStorage`) |
| `../assets/fonts/Excalifont-Regular.ttf` | Handwritten accent font shared with the portfolio |

`window.WingDashGame.snapshot()` is a small read-only helper used by the tests
and handy in DevTools; it returns the current mode, score, best, top runs, mute
flag, speed, gap, bird position and gate positions.

## Save format

`wingdash_save` is URL-encoded JSON, scoped to `/`:

```json
{"best":12,"top5":[12,8,4,3,1],"games":7,"muted":false}
```

Values are clamped to sensible ranges on load, the top five list is sorted and
trimmed, and bad JSON or wrong types are treated as a fresh save.

## Fonts and credits

The page loads Caveat, Patrick Hand, Kalam, Gochi Hand and Architects Daughter
from Google Fonts, and uses the locally bundled Excalifont for handwritten
notes. All six families are distributed under the SIL Open Font License. The
local `Excalifont-Regular.ttf` is unchanged from the original portfolio upload.

Everything else — bird, pencils, landscape, interface, level curve, code and
sound design — was written from scratch. See the root `README.md` for the
portfolio overview and local preview instructions.

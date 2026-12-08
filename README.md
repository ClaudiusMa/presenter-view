# presenter-view

A presenter view and an audience view for any HTML slide deck, in one small script.

Make your deck however you like: by hand, with an AI agent, in any style. Add `presenter-view.js` and you get:

- **an audience view**: your deck, unchanged, in a new tab you put full screen on the projector;
- **a presenter window**: the current slide, your script for it, the next slide, how many presses are left inside the slide, and a timer;
- **windows that follow each other**: press → in either one and both move. A reload comes back to the same slide.

No dependencies, no build step, no framework. The script adds a few classes and never touches your deck's look.

## Try it

```bash
git clone https://github.com/ClaudiusMa/presenter-view
cd presenter-view
node serve.mjs
```

Open `http://127.0.0.1:8000/presenter.html?deck=example/index.html`, press **Open audience view** (it opens a new tab), then press → in either tab.

## Add it to your deck

Tell your agent:

> Add presenter view to this deck, following AGENTS.md from https://github.com/ClaudiusMa/presenter-view

Or by hand, for a deck whose slides are elements in the page:

1. Copy `presenter-view.js` and `presenter.html` next to your deck's HTML file.
2. Put `data-slide` on each slide, and `data-build="1"`, `"2"`… on anything that should appear on a press.
3. Style the states in your own CSS: `.pv-current` is the slide on screen, `.pv-built` is a step that has appeared.
4. Add `<script src="presenter-view.js"></script>` before `</body>`.
5. Write `script.md`: one `## 1. Title` section per slide, lines starting with `>` are what you say, `**[press]**` marks a press.

Decks that already have their own navigation use `PresenterView.init({ count, builds, show })` instead. [AGENTS.md](AGENTS.md) has the details and a checklist.

## Limits

- The windows follow each other through the browser itself, so they must be in **the same browser, the same profile, and the same address**: `localhost` and `127.0.0.1` do not see each other. A phone cannot be the remote.
- It needs a local server (not `file://`). `serve.mjs` is included; it also serves videos in parts, so they play in Safari.
- Tested in a Chromium-based browser with two windows on one screen. Not yet tested on a second physical display or in Safari and Firefox. Reports are welcome.

## Licence

MIT

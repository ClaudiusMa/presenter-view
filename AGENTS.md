# Adding presenter view to a deck: instructions for AI agents

Read this file in full when someone asks you to "add presenter view", "add speaker notes", or "make the slides follow each other in two windows" for an HTML deck.

## What you are adding

- **Audience view**: the deck itself, as it is. Every open copy of it follows the others: press → in any window and all of them move.
- **Presenter view**: `presenter.html`, a speaker window with the current slide, the script for that slide, the next slide's title, a cue for presses left inside the slide, a timer, and a button that opens the audience view in a new tab.
- **Reload safety**: the slide and press are kept in the address (`#3`, `#3.1`), so a reload comes back to the same place.

## What you must not change

- The deck's look, layout, fonts, colours, motion and slide content. `presenter-view.js` adds classes and never styles anything; all visual decisions stay with the deck.
- Do not rewrite the deck into another framework. Adapt the wiring only.

## Files

| File | Where it goes | Edit it? |
| --- | --- | --- |
| `presenter-view.js` | Beside the deck's HTML file | No |
| `presenter.html` | Beside the deck's HTML file | No; it is configured through its address |
| `script.md` | Beside the deck's HTML file | Yes: you write it |
| `serve.mjs` | Anywhere (optional) | No |

Copy the files from this repository. Do not load them from a CDN; decks are often presented offline.

## Step 1. Choose a mode

Look at how the deck moves between slides today.

- **Simple mode**: use it when slides are separate elements in the page (`<section>`, `<div class="slide">`…), or when the deck has no navigation yet. You mark the slides; the script handles everything else.
- **Custom mode**: use it when the deck already has its own `show(n)` / `goTo(n)` function, renders slides from a JavaScript array, uses a canvas, or uses a framework. You hand the script two or three functions.

Either way, **remove the deck's own keyboard, click and hash handling for moving between slides**, or they will fight with presenter-view. Keep everything else the deck does (animations, video, scaling).

## Step 2a. Simple mode

1. Add `data-slide` to every slide element, in order.
2. If something inside a slide should appear on a press, add `data-build="1"`, `data-build="2"`… to those elements. The slide takes as many presses as its highest number. (Or set `data-builds="2"` on the slide itself if the deck's CSS reacts to the step in another way.)
3. Add the deck's CSS for the states. The script sets:
   - `.pv-current` on the slide on screen; `.pv-past` / `.pv-future` on the others; `aria-hidden="true"` on slides not on screen.
   - `data-step="N"` on the current slide (0 = no press yet).
   - `.pv-built` on each `[data-build]` element whose press has happened.
   - `.pv-embedded` on `<html>` in the copy inside the presenter window.

   Minimum CSS, written in the deck's own style:

   ```css
   [data-slide]:not(.pv-current) { display: none; }
   [data-build]:not(.pv-built) { visibility: hidden; }
   ```

   Use opacity transitions or anything else instead if the deck has motion. If the deck already had a class such as `.active` for the visible slide, either rename it to `.pv-current` in the CSS, or switch to custom mode.
4. Add one line before `</body>`:

   ```html
   <script src="presenter-view.js"></script>
   ```

   It starts by itself. Videos with `autoplay` restart when their slide arrives and pause when it leaves.

## Step 2b. Custom mode

Load the script, then call `init` once, before the page finishes loading:

```html
<script src="presenter-view.js"></script>
<script>
  PresenterView.init({
    count: SLIDES.length,                 // a number, or a function returning one
    builds: (n) => SLIDES[n].builds || 0, // presses inside slide n (0-based); a function or an array. Optional.
    show: (n, b, info) => {               // put slide n, step b on screen. Required.
      render(n, b);                       // the deck's own drawing code
    },
  });
</script>
```

- `show` is called for every move, including moves that came from another window (`info.source === "remote"`) and the first slide at load (`info.source === "load"`). `info.previous` is the slide before (−1 at load). It must be idempotent: calling it twice with the same `n, b` must look the same.
- Never move slides by calling the deck's own function directly. To move from the deck's code (a button, a swipe), call `__deck.next()`, `__deck.prev()` or `__deck.show(n, b)`. Only these tell the other windows.
- If the deck must stay in charge of keys, pass `keyboard: false` and call `__deck.next()` / `__deck.prev()` from its handlers.

### Options (both modes)

| Option | Default | Meaning |
| --- | --- | --- |
| `selector` | `"[data-slide]"` | Simple mode: which elements are slides |
| `keyboard` | `true` | → ↓ space Enter PageDown = next; ← ↑ PageUp Backspace = back; Home / End; `f` = full screen |
| `fullscreenKey` | `true` | Set `false` if the deck uses `f` for something else |
| `clickToAdvance` | `false` | A click on the slide counts as next. Off by default: a stray click should not move the talk |
| `backToLastBuild` | `false` | Going back to a slide shows it with all its presses done |
| `channel` | `"presenter-view:" + path` | Name of the sync channel. Only change it if two decks share one path |

### What the script exposes

`window.__deck`: `next()`, `prev()`, `show(n, b)`, `state()` → `{ n, b, builds, total, channel, connected }`, `builds(n)`, `subscribe(fn)` → unsubscribe, `embedded`. It also fires a `presenter-view:change` event on `document` with `{ n, b, info }`.

## Step 3. Write `script.md`

One section per slide, numbered from 1, in deck order:

```markdown
# Anything above the first "## " is ignored

## 1. Title of slide one

> What to say. Lines starting with ">" are shown large.
>
> An empty ">" line starts a new paragraph.

A line without ">" is a quiet note to the speaker.

## 2. A slide with presses

> Before the first press.

**[press]** what happens on screen

> After the first press.
```

- `**[press]**` (or `[press]`) marks one press inside the slide. Write exactly as many as the slide has builds; the presenter view warns when they differ.
- The title after the number is shown as "Next" in the presenter view.
- If the user gave you speaker notes, use their words. Do not invent a script the user did not ask for; if there are no notes, write only the `## N. Title` headings.

## Step 4. Serve and check

The presenter view needs a local web server (browsers block reading `script.md` and the window sync on `file://`).

```bash
node serve.mjs path/to/deck-folder --port 8000
```

Any static server works; `serve.mjs` is included because it serves videos in parts, which Safari needs to play them.

Then open `http://127.0.0.1:8000/presenter.html` (if the deck file is not `index.html`, add `?deck=yourfile.html`) and check, in this order:

1. The area under "Next" shows no yellow warning. A warning names what to fix: the script and deck disagree on the number of slides or presses, or the deck did not start the script.
2. The script for slide 1 is shown on the right.
3. Press "Open audience view". The deck opens in a new tab, and the presenter header says "Audience view connected".
4. Press → in the presenter until you pass a slide with presses. The audience tab moves on every press, and the "Presses" bar under the slide fills up.
5. Press → in the audience tab. The presenter follows.
6. Reload the audience tab. It comes back on the same slide and press, and the presenter does not move.
7. The deck still looks exactly as it did before your change.

If you cannot run a browser, say so and list which of these steps the user should do.

Presenter address options: `?deck=path.html` (relative to `presenter.html`), `&script=path.md` (default: `script.md` beside the deck), `&ratio=4:3` (default `16:9`, the shape of the slide preview).

## Limits to tell the user about

- **Same browser, same profile, same address.** The windows talk through the browser's `BroadcastChannel`. They follow each other only inside one browser on one computer, in the same profile, at the same address. `http://localhost:8000` and `http://127.0.0.1:8000` are different addresses and do not see each other; a private window does not see a normal one. Two screens of one computer use the same browser, so they work the same way: drag the audience tab onto the projector and press `f`.
- **Not across devices.** A phone or a second laptop cannot be the presenter. That would need a server relaying messages, which this project deliberately does not include.
- **The audience opens as a tab.** "Open audience view" opens the deck in a new tab of the same browser (pressing it again reuses that tab). To put it on the projector, drag the tab out of the window onto that screen and press `f`. Any copy of the deck opened by hand at the same address joins on its own. Some preview panes built into apps and editors cannot open tabs at all and load the deck in place of the presenter; present from a normal browser.
- **One deck per path.** Two different decks served at the same path in one browser would share a channel; pass `channel` to separate them.

# Roadmap Builder

A single-file roadmap tool: **columns are months, rows are swim lanes**. Build the
roadmap in the browser, then drop it into slides as a picture or as a real
PowerPoint file.

Bars stack automatically when they overlap inside a lane, and you can drag one above
another to set the order yourself; the arrangement is remembered with the roadmap.

## Use it

Open **`roadmap.html`** in any browser (double-click it — no server, no install, no
internet). Everything you do autosaves in that browser.

| | |
|---|---|
| Create a bar | drag across empty space in a lane |
| Move / resize | drag the bar sideways, or drag its left/right edge |
| Mid-month | positions snap to half a month, so a bar can start mid-October; the inspector reads "mid-Oct 26" / "end of Oct 26" |
| Reorder | drag a bar up or down to change its position within the lane; bars it lands on move aside |
| Edit | click a bar — label, lane, start, end, bar-vs-milestone and colour are on the right |
| Delete | `Del` with a bar selected, or the button in the panel |
| Lanes | `+ Lane`, click a name to rename, hover a lane for ↑ ↓ ×, click its dot to recolour |
| Lane note | click under a lane name to add a subtitle — owner, team, whatever; it shows in the exports too |
| Window | `Start` and `Months` set which months are shown — they never alter the plan itself |
| Sessions | `Roadmap ▾` — new, duplicate, switch between saved roadmaps, save to a file, reopen one |

## Picking work back up

Everything autosaves as you go, and the header says when it last saved. Come back to
the same browser and the roadmap you were last editing is open again.

`Roadmap ▾` holds as many roadmaps as you want — **New**, **Duplicate**, and a list of
everything saved in this browser with the last-edited time; click one to switch.

For anything longer-lived than one browser, save the session to a file:

- **Save as HTML** — the tool *and* the roadmap in a single file. Open it later (or
  send it to a colleague) and it comes straight back up, fully editable. No install,
  no network, nothing to reconnect.
- **Save as JSON** — the data on its own, for version control or scripting.

**Open a saved file…** takes either format, and you can drag a saved file onto the
window instead. If that roadmap is already in this browser and the two differ, you are
asked which to keep rather than one silently overwriting the other.

> Browser storage is per-browser and per-machine, and clearing site data wipes it. Save
> to a file for anything you would be unhappy to lose.

## Get it into slides

- **Copy image** — puts a 3× PNG on the clipboard; paste straight onto a slide.
- **PNG** — same image as a file.
- **PowerPoint** — a 16:9 `.pptx` where every bar, label and gridline is a native
  shape, so you can restyle or nudge things in PowerPoint afterwards.
- **Save** / **Open** — the roadmap as `.json`, for version control or sharing.

## Editing the tool

`roadmap.html` is generated. Edit **`roadmap.src.html`**, then:

```bash
node build/build.mjs
```

That inlines `build/pptxgen.bundle.js` (PptxGenJS 3.12.0, vendored so the tool works
offline) into the standalone `roadmap.html`.

`node build/export-test.cjs` runs the real export path headlessly and writes a deck to
`build/out/` — useful for checking the PowerPoint output after changing layout code.

## Licence

MIT — see [LICENSE](LICENSE). Do what you like with it; keep the copyright notice.

## Third-party code

PowerPoint export uses [PptxGenJS](https://github.com/gitbrent/PptxGenJS) 3.12.0 by
Brent Ely, MIT licensed and vendored at `build/pptxgen.bundle.js` (see
`build/pptxgen.LICENSE.txt`). It is inlined into `roadmap.html` at build time so the
tool keeps working with no network.

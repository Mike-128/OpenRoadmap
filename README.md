# Roadmap Builder

A single-file roadmap tool: **columns are months, rows are swim lanes**. Build the
roadmap in the browser, then drop it into slides as a picture or as a real
PowerPoint file.

## Use it

Open **`roadmap.html`** in any browser (double-click it — no server, no install, no
internet). Everything you do autosaves in that browser.

| | |
|---|---|
| Create a bar | drag across empty space in a lane |
| Move / resize | drag the bar, or drag its left/right edge |
| Edit | click a bar — label, lane, start, end, bar-vs-milestone and colour are on the right |
| Delete | `Del` with a bar selected, or the button in the panel |
| Lanes | `+ Lane`, click a name to rename, hover a lane for ↑ ↓ ×, click its dot to recolour |
| Window | `Start` and `Months` set which months are shown — they never alter the plan itself |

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

## Third-party code

PowerPoint export uses [PptxGenJS](https://github.com/gitbrent/PptxGenJS) 3.12.0 by
Brent Ely, MIT licensed and vendored at `build/pptxgen.bundle.js` (see
`build/pptxgen.LICENSE.txt`). It is inlined into `roadmap.html` at build time so the
tool keeps working with no network.

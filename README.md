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
| Colour | pick from the palette, type a hex code (`#1d4ed8`, `1D4ED8` and `#abc` all work), or open the colour wheel beside it — hue around the wheel, saturation outwards, brightness on the slider. Custom colours you have used reappear under **In this roadmap** for the next item |
| Done | tick **Done** in the item panel. A finished item fades back: a bar turns a pale tint of its colour, with a darker label and a small tick. A milestone's diamond goes pale inside its coloured edge. The work still ahead stands out, on the board and in the PNG, PDF and PowerPoint. Untick to undo |
| Details | under the same panel: a multi-line **description** and a **link** (ticket, spec, doc) with an Open button. They live only in that panel — never on the board or in the PNG/PowerPoint. Links open only if they are web (http, https) or email addresses |
| Delete | `Del` with a bar selected, or the button in the panel |
| Lanes | `+ Lane`, click a name to rename, hover a lane for ↑ ↓ ×, click its dot to recolour |
| Lane note | click under a lane name to add a subtitle — owner, team, whatever; it shows in the exports too |
| Collapse | the ▸ beside a lane name folds it to a one-line strip that still shows a miniature of its bars; **Collapse all** / **Expand all** sits in the header. What you see is what exports |
| Milestones | each diamond has a white ring and a thin dark edge, so dark colours stay easy to spot. They sit on one line even a month apart: a label that would run into the next item is shortened (hover for the full text). Drag one onto a row of its own if you want its whole label |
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

## Upgrading roadmaps saved by an older version

A saved `.html` carries the version of the tool it was saved with, so it doesn't pick up
new features by itself. To bring old ones up to date, open the **newest** `roadmap.html`
and choose **Roadmap ▾ → Upgrade older files…** — pick as many as you like (or drop
several onto the window). For each one you get:

- a fresh `.html`, built with the current version, in your downloads under the same name;
- the roadmap in this browser's **Roadmap ▾** list;
- a report counting its lanes, bars, milestones and notes, so you can see it all came across.

Your original files are never touched — a web page can't write over them — so they stay
as backups until you're happy with the new ones.

> **Files saved before version 1.5** (earlier builds show no version number at the
> bottom of **Roadmap ▾**): double-clicking one can show whichever roadmap that browser
> had open last instead of its own. The roadmap is safe inside the file; the old tool
> just started up before reading it. Upgrading fixes this, and files saved from 1.5 on
> always open their own roadmap.

How it stays safe: the saved data carries a **format number**, and the tool holds one
small upgrade step per format change. A newer version always reads older roadmaps; a
roadmap from a *newer* version is left exactly as it is, with a warning in the header.
The version you're running is shown at the bottom of the **Roadmap ▾** menu.

## Get it into slides

- **Copy image** — puts a 3× PNG on the clipboard; paste straight onto a slide.
- **PNG** — same image as a file.
- **PDF** — for roadmaps too long to fit on one slide. Choose either layout:
  - **One page, sized to the roadmap.** The page grows to fit every lane at full
    size. A 12-month roadmap comes out as wide as a 16:9 slide, and as tall as it
    needs to be. Best for reading on screen or sending round.
  - **Pages for printing.** Landscape A4 or Letter pages, with the title and month
    header repeated on each and page numbers in the corner. Pages break between
    lanes. A lane taller than a whole page breaks between two of its rows, and the
    next page labels it "(continued)".

  Each page is the same drawing as the PNG, at about 300 dpi. The tool remembers the
  layout you chose last time.
- **PowerPoint** — a 16:9 `.pptx` where every bar, label and gridline is a native
  shape, so you can restyle or nudge things in PowerPoint afterwards. A roadmap too
  tall for one slide gets a choice:
  - **Split across slides.** Everything stays full size. The title and months repeat
    on every slide and the slides are numbered. Slides break between lanes, the same
    way printed PDF pages do. A lane taller than a whole slide breaks between two of
    its rows and carries on as "(continued)".
  - **One slide, scaled to fit.** Everything shrunk onto a single slide. The dialog
    tells you how small it would get.

  The tool remembers your choice. A roadmap that fits one slide exports straight
  away, with no dialog.

## Editing the tool

`roadmap.html` is generated. Edit **`roadmap.src.html`**, then:

```bash
node build/build.mjs
```

That inlines `build/pptxgen.bundle.js` (PptxGenJS 3.12.0, vendored so the tool works
offline) into the standalone `roadmap.html`.

The build also runs the app script once without a page, so a script that throws while
loading fails the build instead of shipping as a blank page.

Two checks to run after a change:

```bash
node build/upgrade-test.cjs
```

Pulls every released version of the tool out of git history, has each one build and save
a roadmap the way it did, then opens those with the current code and checks every lane,
note and item survives. New releases are picked up by themselves.

```bash
node build/export-test.cjs
```

Runs the real PowerPoint export headlessly and writes decks to `build/out/`, including a
long roadmap split across slides (every bar on exactly one slide, nothing past the
bottom margin, split lanes named again). It also
checks the PDF export: how a long roadmap splits across printed pages (no gaps, nothing
printed twice, no page break through a bar) and that the PDF file itself is well formed.

**Changing what a saved roadmap looks like?** Bump `SCHEMA` and add one step to
`MIGRATIONS` in `roadmap.src.html` that lifts the previous format — then
`upgrade-test.cjs` will tell you whether every older roadmap still opens intact.
Bump `APP_VERSION` whenever the tool changes.

## Licence

MIT — see [LICENSE](LICENSE). Do what you like with it; keep the copyright notice.

## Third-party code

PowerPoint export uses [PptxGenJS](https://github.com/gitbrent/PptxGenJS) 3.12.0 by
Brent Ely, MIT licensed and vendored at `build/pptxgen.bundle.js` (see
`build/pptxgen.LICENSE.txt`). It is inlined into `roadmap.html` at build time so the
tool keeps working with no network.

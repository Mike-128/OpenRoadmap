/* Runs the app's real exportPptx()/drawCanvas() code paths outside the browser
   and writes the results to build/out/ for inspection. */
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const root = path.join(__dirname, "..");
const outDir = path.join(__dirname, "out");
fs.mkdirSync(outDir, { recursive: true });

globalThis.window = globalThis;
vm.runInThisContext(fs.readFileSync(path.join(__dirname, "pptxgen.bundle.js"), "utf8"));
if (typeof globalThis.PptxGenJS !== "function") throw new Error("PptxGenJS did not load");

// Pull the app script out of the source file (the last <script> block).
const html = fs.readFileSync(path.join(root, "roadmap.src.html"), "utf8");
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const app = blocks[blocks.length - 1];
if (!app || !app.includes("exportPptx")) throw new Error("app script not found");
vm.runInThisContext(app);

// an item's description and link belong to the item panel only — they must never
// reach an export
const PRIVATE = ["PRIVATE-DESCRIPTION-7f3a", "private-link-7f3a.example.com"];
state.items[0].desc = PRIVATE[0] + "\nsecond line";
state.items[0].url = "https://" + PRIVATE[1] + "/ticket";

// a custom colour, as the colour wheel or hex field would store it
const CUSTOM = "#0a7e5c";
state.items[1].color = CUSTOM;

// items marked done: the sample's first bar already is; add a milestone
state.items.find(i => i.type === "milestone").done = true;
const DONE = state.items.filter(i => i.done);
if(DONE.length !== 2 || !DONE.some(i => i.type === "bar")) throw new Error("expected a done bar and a done milestone");
// a faded label must stay readable on its tint for every colour, pale ones included
{
  const bad = PALETTE.concat(["#fde047", "#ffffff", "#000000", "#a3e635", "#67e8f9"])
                     .filter(c => contrastRatio(doneInk(c), doneFill(c)) < 4.5);
  if(bad.length){ console.log("FAIL  faded label unreadable for " + bad.join(", ")); process.exitCode = 1; }
  else console.log("faded labels readable on their tint for every palette colour  ✓");
}

// Capture each deck instead of downloading it, and hand its parts to the checks queued
// for it (the deck is zipped; the JSZip bundled with PptxGenJS reads it back).
const decks = [];
PptxGenJS.prototype.writeFile = function (props) {
  const { name, check } = decks.shift();
  return this.write("nodebuffer").then(buf => {
    fs.writeFileSync(path.join(outDir, name || props.fileName), buf);
    console.log("wrote", name || props.fileName, (buf.length / 1024).toFixed(1) + " KB");
    return JSZip.loadAsync(buf).then(zip => Promise.all(
      Object.values(zip.files).filter(f => !f.dir).map(f => f.async("string")))).then(check)
      .then(() => props.fileName);
  });
};
decks.push({ check: parts => {
      const leaked = PRIVATE.filter(p => parts.some(t => t.includes(p)));
      if (leaked.length) { console.log("FAIL  item details leaked into the deck: " + leaked.join(", ")); process.exitCode = 1; }
      else console.log("item description and link kept out of the deck  ✓");
      // a colour picked on the wheel or typed as hex reaches PowerPoint exactly
      const want = 'val="' + CUSTOM.slice(1).toUpperCase() + '"';
      if (!parts.some(t => t.includes(want))) { console.log("FAIL  custom colour " + CUSTOM + " is not in the deck"); process.exitCode = 1; }
      else console.log("custom colour " + CUSTOM + " reaches the deck exactly  ✓");
      // done items are faded: one tick per done bar (an open custom path), and every
      // done item filled with the pale tint of its colour
      const slideXml = parts.filter(t => t.includes("<p:sld ")).join("");
      const ticks = (slideXml.match(/<a:custGeom>/g) || []).length;
      const wantTicks = DONE.filter(i => i.type === "bar").length;
      if(ticks !== wantTicks){ console.log(`FAIL  ${ticks} done ticks in the deck, expected ${wantTicks}`); process.exitCode = 1; }
      const tints = DONE.map(i => 'val="' + doneFill(i.color).slice(1).toUpperCase() + '"');
      const missing = tints.filter(t => !slideXml.includes(t));
      if(missing.length){ console.log("FAIL  faded fill missing from the deck: " + missing.join(", ")); process.exitCode = 1; }
      if(ticks === wantTicks && !missing.length) console.log(`done items faded in the deck, ${ticks} tick on the done bar  ✓`);
      // the done bar's label is moved along to clear its badge (27px, in EMU)
      const ins = [...slideXml.matchAll(/lIns="(\d+)"/g)].map(m => +m[1]);
      if(!ins.some(v => v > 88900 * 2)){ console.log("FAIL  the done bar's label is not inset past its tick"); process.exitCode = 1; }
} });

// exercise lane notes too (text wrapping here uses the headless width estimate,
// so line breaks can differ slightly from a real browser export)
if (state.lanes[0]) state.lanes[0].sub = "Platform team · Dana";
if (state.lanes[2]) state.lanes[2].sub = "Owned jointly with Security — renewals gate";

// and a bar placed on a half-month boundary
state.items.push({ id: "half", lane: state.lanes[0].id, row: 9,
                   start: state.startY * 12 + state.startM + 1.5, span: 1.5,
                   label: "Mid-Oct start", color: "#0EA5E9", type: "bar" });

// a milestone every month (they should share one row, labels shortened to fit), and a
// collapsed lane (drawn as a thin miniature)
const o = state.startY * 12 + state.startM;
state.lanes.push({ id: "msl", name: "Monthly milestones", color: "#3B82F6" });
["Kickoff", "Alpha to design partners", "Beta", "M3 review", "GA"].forEach((label, k) =>
  state.items.push({ id: "ms" + k, lane: "msl", start: o + k, span: 1, label, color: "#3B82F6", type: "milestone" }));
state.lanes[3].collapsed = true;

const L = layout();
console.log("layout:", JSON.stringify({ w: L.width, h: L.height, lanes: L.lanes.length, items: L.items.length }));
if (PRIVATE.some(p => JSON.stringify(L).includes(p))) { console.log("FAIL  item details reached the export layout"); process.exitCode = 1; }
const oneSlide = exportPptx("one");

/* ---- PDF: how the board is split across printed pages, and the file itself ---- */
const zlib = require("node:zlib");
let pdfFails = 0;
const check = (ok, msg) => { if(!ok){ console.log("FAIL  " + msg); pdfFails++; process.exitCode = 1; } };

function checkPlan(Lx, label){
  for(const paper of Object.keys(PAPER)){
    const set = pdfSetup(Lx, "pages", paper);
    const room = (PAPER[paper].h - 2 * PDF_M - PDF_FOOT) / set.k - (Lx.titleH + Lx.headH);
    const slices = set.pages.flatMap(p => p.slices);
    // every pixel of every lane printed exactly once, in order
    let y = Lx.titleH + Lx.headH;
    for(const s of slices){ check(Math.abs(s.y0 - y) < 0.01, `${label}/${paper}: gap or overlap at y=${y}`); y = s.y1; }
    check(Math.abs(y - Lx.height) < 0.01, `${label}/${paper}: lanes end at ${y}, board ends at ${Lx.height}`);
    // nothing runs off the bottom of a page
    set.pages.forEach((p, i) => check(p.boardH * set.k <= PAPER[paper].h - 2 * PDF_M - PDF_FOOT + 0.01,
                                      `${label}/${paper}: page ${i + 1} overflows`));
    // a lane that fits on a page is never broken
    for(const lane of Lx.lanes){
      const parts = slices.filter(s => s.lane === lane).length;
      if(lane.h <= room) check(parts === 1, `${label}/${paper}: lane "${lane.name}" split though it fits a page`);
    }
    // a lane too tall for one page breaks between rows, never through a bar
    for(const s of slices){
      if(s.y1 >= s.lane.y + s.lane.h - 0.01) continue;
      const cutsBar = Lx.items.some(it => !it.mini && it.y < s.y1 && it.y + it.h > s.y1);
      check(!cutsBar, `${label}/${paper}: a page break at y=${s.y1} cuts through a bar`);
    }
    console.log(`pdf pages  ${label}, ${PAPER[paper].name}: ${set.pages.length} page(s), lanes ` +
                set.pages.map(p => p.slices.length).join("/"));
  }
}
checkPlan(L, "test roadmap");

// a long roadmap: twelve lanes, one of them far taller than a page
const keep = JSON.stringify(state);
for(let k = 0; k < 12; k++){
  state.lanes.push({ id:"bulk" + k, name:"Bulk lane " + k, color:"#64748B" });
  const rows = k === 5 ? 40 : 3;
  for(let r = 0; r < rows; r++)
    state.items.push({ id:`b${k}_${r}`, lane:"bulk" + k, row:r, start:o + (r % 6), span:2,
                       label:`Work ${k}.${r}`, color:"#64748B", type:"bar" });
}
const Lbig = layout();
checkPlan(Lbig, "long roadmap");
// the long roadmap as PowerPoint, split across slides: every bar exactly once, nothing
// below a slide's bottom margin, split lanes named again, slides numbered
{
  const plan = pptxSetup(Lbig, "split");
  check(plan.slides.length > 1 && pptxSetup(Lbig, "one").slides.length === 1, "split vs one-slide PowerPoint plans");
  const labels = Lbig.items.filter(it => !it.mini && it.type === "bar").map(it => it.label);
  const xml = t => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  decks.push({ name:"long-split.pptx", check: parts => {
    const before = pdfFails;
    const slides = parts.filter(t => t.includes("<p:sld "));
    check(slides.length === plan.slides.length, `${slides.length} slides, planned ${plan.slides.length}`);
    const all = slides.join("");
    const twice = labels.filter(l => all.split(">" + xml(l) + "<").length - 1 !== 1);
    check(!twice.length, "bars not on exactly one slide: " + twice.slice(0, 5).join(", "));
    check(all.includes("Bulk lane 5 (continued)"), "a split lane is named again on the next slide");
    check(slides.every((t, i) => t.includes(`>${i + 1} of ${slides.length}<`)), "slide numbers");
    // every bar's bottom edge above the slide's bottom margin
    const limit = (PPT.SH - PPT.M) * 914400 + 1;
    let low = 0;
    for(const t of slides) for(const sp of t.split("<p:sp>").slice(1)){
      if(!/>Work \d+\.\d+</.test(sp)) continue;
      const off = sp.match(/<a:off x="\d+" y="(\d+)"/), ext = sp.match(/<a:ext cx="\d+" cy="(\d+)"/);
      if(off && ext && +off[1] + +ext[1] > limit) low++;
    }
    check(!low, `${low} bar(s) run past the bottom margin`);
    // bars stay full height: the same size as on a roadmap that fits one slide
    const sp = all.split("<p:sp>").find(sp => sp.includes(">Work 0.0<"));
    const cy = sp && +sp.match(/<a:ext cx="\d+" cy="(\d+)"/)[1];
    check(Math.abs(cy - GEO.rowH * plan.s * 914400) < 2, "split slides keep bars at full width scale");
    if(pdfFails === before)
      console.log(`pptx split  long roadmap on ${slides.length} slides, all ${labels.length} bars placed once, full size  ✓`);
  } });
  exportPptx("split");
}
const long = pdfSetup(Lbig, "long", "a4").pages[0];
check(long.slices === null && long.boardH === Lbig.height, "one-page PDF must hold the whole board");
console.log(`pdf long   one page ${(long.w / 72).toFixed(1)} x ${(long.h / 72).toFixed(1)} in for a ${Lbig.height}px-tall board`);
state = JSON.parse(keep);

// the file: two pages, each a small deflated image, read back structurally
const fakeImg = (w, h, rgb) => ({ w, h, filter:"FlateDecode",
  data: zlib.deflateSync(Buffer.from(Array.from({ length:w * h }, () => rgb).flat())) });
const bytes = pdfDocument([
  { w:841.89, h:595.28, img:fakeImg(4, 2, [255, 0, 0]), x:28, y:300, dw:785, dh:267, foot:"Page 1 of 2" },
  { w:841.89, h:595.28, img:fakeImg(3, 3, [0, 0, 255]), x:28, y:200, dw:785, dh:367, foot:"Page 2 of 2" },
], "Roadmap — Q3 «plan» 路线图");
fs.writeFileSync(path.join(outDir, "structure-test.pdf"), bytes);
const pdf = Buffer.from(bytes).toString("latin1");
check(pdf.startsWith("%PDF-1.4\n") && pdf.endsWith("%%EOF\n"), "PDF header/trailer");
const xrefAt = +pdf.match(/startxref\n(\d+)\n%%EOF\n$/)[1];
check(pdf.slice(xrefAt, xrefAt + 5) === "xref\n", "startxref points at the xref table");
const entries = pdf.slice(xrefAt).split("\n").slice(3).filter(l => / n $/.test(l)).map(l => +l.slice(0, 10));
entries.forEach((off, i) => check(pdf.startsWith(`${i + 1} 0 obj\n`, off), `xref entry ${i + 1} points at its object`));
check(entries.length === 4 + 3 * 2, "object count");
// every stream's /Length matches its bytes
for(const m of pdf.matchAll(/\/Length (\d+) >>\nstream\n/g)){
  const start = m.index + m[0].length, len = +m[1];
  check(pdf.slice(start + len, start + len + 10) === "\nendstream", "stream length matches");
}
// the images inflate back to exactly what went in
const imgs = [...pdf.matchAll(/\/Width (\d+) \/Height (\d+)[^>]*\/Length (\d+) >>\nstream\n/g)].map(m => {
  const start = m.index + m[0].length;
  return { w:+m[1], h:+m[2], raw: zlib.inflateSync(Buffer.from(pdf.slice(start, start + +m[3]), "latin1")) };
});
check(imgs.length === 2 && imgs[0].raw.length === 4 * 2 * 3 && imgs[0].raw[0] === 255 && imgs[1].raw[2] === 255,
      "images survive the round trip");
// the title, stored as UTF-16, reads back exactly
const t16 = pdf.match(/\/Title <FEFF([0-9A-F]+)>/)[1];
check(Buffer.from(t16, "hex").swap16().toString("utf16le") === "Roadmap — Q3 «plan» 路线图", "title survives in any script");
check(pdf.includes("(Page 2 of 2) Tj"), "page numbers");
console.log(pdfFails ? `pdf        ${pdfFails} check(s) failed` : "pdf        page split and file structure  ✓");

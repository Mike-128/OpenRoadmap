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

// Capture the deck instead of downloading it.
PptxGenJS.prototype.writeFile = function (props) {
  return this.write("nodebuffer").then(buf => {
    fs.writeFileSync(path.join(outDir, props.fileName), buf);
    console.log("wrote", props.fileName, (buf.length / 1024).toFixed(1) + " KB");
    return props.fileName;
  });
};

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
exportPptx();

// Inlines the vendored PptxGenJS bundle into a single self-contained roadmap.html
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const src = readFileSync(join(root, "roadmap.src.html"), "utf8");
const lib = readFileSync(join(here, "pptxgen.bundle.js"), "utf8");

const marker = "<!--PPTXGEN-->";
if (!src.includes(marker)) throw new Error("marker " + marker + " not found in roadmap.src.html");

const safe = lib.split("</script>").join("<\\/script>");
const inlined = "<script>\n" + safe + "\n</script>";
// NB: replacer function, not a plain string — the bundle contains $` sequences that
// String.replace would otherwise expand as replacement patterns.
const out = src.replace(marker, () => inlined);

// A stray closing script tag in the app code (in a comment or a string) silently
// truncates the page, so check the app block still arrives whole.
const blocks = [...out.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const app = blocks[blocks.length - 1] || "";
for (const needed of ["exportPptx", "boot()", "saveHtml"]) {
  if (!app.includes(needed)) {
    throw new Error(
      `build aborted: the app script is cut short (no "${needed}" in the last block).\n` +
      `A literal closing script tag in roadmap.src.html is the usual cause — escape it as <\\/script>.`);
  }
}

// The app is written to run without a page (it skips everything that needs one), so
// evaluate it here: an error thrown while the script loads — a constant used before
// it is declared, say — would otherwise only show up as a blank page in the browser.
try {
  const ctx = vm.createContext({ console });
  vm.runInContext(app, ctx, { filename: "roadmap.src.html (app script)" });
  vm.runInContext("layout(); upgrade(sample());", ctx);
} catch (err) {
  throw new Error("build aborted: the app script fails when it loads —\n  " + err.stack.split("\n").slice(0, 3).join("\n  "));
}

writeFileSync(join(root, "roadmap.html"), out);
console.log("roadmap.html written: " + (out.length / 1024).toFixed(0) + " KB");

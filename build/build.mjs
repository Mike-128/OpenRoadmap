// Inlines the vendored PptxGenJS bundle into a single self-contained roadmap.html
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

writeFileSync(join(root, "roadmap.html"), out);
console.log("roadmap.html written: " + (out.length / 1024).toFixed(0) + " KB");

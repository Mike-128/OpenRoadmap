/* Opens roadmaps made by every released version of the tool with the current code,
   and checks that nothing you wrote is lost on the way.

   For each commit that changed roadmap.src.html, the test takes that version's own
   code out of git history, has it build a roadmap the way that version stored one,
   wraps it in that version's own roadmap.html the way "Save as HTML" did, then reads
   it back and upgrades it with the current code. New versions are picked up by
   themselves — nothing here needs editing when the tool changes.

   Run: node build/upgrade-test.cjs           (exits non-zero on any failure) */
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 });

let failures = 0;
const check = (ok, what) => { if (!ok) { failures++; console.log("    FAIL  " + what); } return ok; };

/** The app script from a roadmap.src.html — the last <script> block. */
function appScript(src) {
  const blocks = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  return blocks[blocks.length - 1];
}

/** Run one version's app code with no page around it, as the export test does. */
function load(src) {
  const ctx = vm.createContext({ console });
  vm.runInContext(appScript(src), ctx);
  return code => vm.runInContext(code, ctx);
}

/** What a released version would have stored, built by that version's own code. */
const MAKE_OLD_ROADMAP = `(() => {
  const o = state.startY * 12 + state.startM;
  // a lane of nothing but monthly milestones — the case that used to stack
  state.lanes.push({ id: "msl", name: "Launch milestones", color: "#3b82f6" });
  ["Kickoff", "M1 alpha", "Beta", "M3 review", "GA"].forEach((label, k) => state.items.push(
    { id: "ms" + k, lane: "msl", start: o + k, span: 1, label, color: "#3b82f6", type: "milestone" }));
  state.lanes[1].sub = "Growth pod · Priya";                       // lane notes (ignored by early builds)
  if (typeof SNAP !== "undefined")                                  // half months, where supported
    state.items.push({ id: "half", lane: state.lanes[2].id, start: o + 1.5, span: 1.5,
                       label: "Starts mid-month", color: "#0ea5e9", type: "bar" });
  state.title = "Roadmap from an older build";
  if (typeof packRows === "function") packRows();                   // bake rows as that version did
  return JSON.stringify(state);
})()`;

/** Wrap a roadmap in that version's own tool, as its "Save as HTML" did. */
function snapshot(toolHtml, json) {
  const tag = '<script id="roadmap-state" type="application/json">' + json.replace(/</g, "\\u003c") + "</script>";
  const at = toolHtml.lastIndexOf("</body>");
  return toolHtml.slice(0, at) + tag + toolHtml.slice(at);
}

/** Read the roadmap back out of a saved file. The browser uses DOMParser; here the
    last roadmap-state tag stands in for it (verified separately in a real browser). */
function extract(html) {
  const open = '<script id="roadmap-state" type="application/json">';
  const at = html.lastIndexOf(open);
  if (at < 0) return null;
  const body = html.slice(at + open.length, html.indexOf("</script>", at));
  return JSON.parse(body);
}

// ---------------------------------------------------------------------------------
const current = load(fs.readFileSync(path.join(root, "roadmap.src.html"), "utf8"));
const SCHEMA = current("SCHEMA");
const releases = git("log", "--reverse", "--format=%h %ad %s", "--date=short", "--", "roadmap.src.html")
  .trim().split("\n").map(line => { const [hash, date, ...msg] = line.split(" "); return { hash, date, msg: msg.join(" ") }; });

console.log(`current tool: version ${current("APP_VERSION")}, roadmap format ${SCHEMA}`);
console.log(`replaying roadmaps from ${releases.length} released versions\n`);

for (const rel of releases) {
  console.log(`${rel.hash}  ${rel.date}  ${rel.msg}`);
  const oldSrc = git("show", `${rel.hash}:roadmap.src.html`);
  let oldJson;
  try { oldJson = load(oldSrc)(MAKE_OLD_ROADMAP); }
  catch (e) { check(false, "that version's own code could not build a roadmap: " + e.message); continue; }
  const original = JSON.parse(oldJson);

  // versions with "Save as HTML" handed people .html files; the first only had JSON
  let builtHtml = "";
  try { builtHtml = git("show", `${rel.hash}:roadmap.html`); } catch (e) {}
  const hadHtmlSaves = /roadmap-state/.test(builtHtml);
  const fileText = hadHtmlSaves ? snapshot(builtHtml, oldJson) : oldJson;
  const kind = hadHtmlSaves ? `.html (${Math.round(fileText.length / 1024)} KB, that version's own tool)` : ".json";

  const readBack = hadHtmlSaves ? extract(fileText) : JSON.parse(fileText);
  if (!check(readBack && readBack.items, "could not read the roadmap back out of the " + kind)) continue;

  // upgrade it with the current code, then lay it out the way the screen and exports do
  current(`state = upgrade(${JSON.stringify(readBack)}); packRows(); layout();`);
  const up = JSON.parse(current("JSON.stringify(state)"));

  check(up.schema === SCHEMA, `format is ${up.schema}, expected ${SCHEMA}`);
  check(typeof up.id === "string" && up.id.length > 0, "roadmap has an id");
  check(up.title === original.title, "title kept");
  check(up.startY === original.startY && up.startM === original.startM && up.months === original.months, "window kept");

  // every lane, with its name, colour and note
  check(up.lanes.length === original.lanes.length, `${original.lanes.length} lanes in, ${up.lanes.length} out`);
  for (const l of original.lanes) {
    const u = up.lanes.find(x => x.id === l.id);
    if (!check(u, `lane "${l.name}" missing`)) continue;
    check(u.name === l.name && u.color === l.color && (u.sub || "") === (l.sub || ""), `lane "${l.name}" changed`);
  }

  // every item, with every field you can edit
  check(up.items.length === original.items.length, `${original.items.length} items in, ${up.items.length} out`);
  for (const it of original.items) {
    const u = up.items.find(x => x.id === it.id);
    if (!check(u, `item "${it.label}" missing`)) continue;
    for (const k of ["lane", "start", "span", "label", "color", "type"]) {
      check(u[k] === it[k], `item "${it.label}": ${k} was ${JSON.stringify(it[k])}, now ${JSON.stringify(u[k])}`);
    }
    check(Number.isInteger(u.row) && u.row >= 0, `item "${it.label}" has no row`);
  }

  // the milestone fix reaches old files: monthly milestones end up on one line
  const before = new Set(original.items.filter(i => i.lane === "msl" && "row" in i).map(i => i.row));
  const after = new Set(up.items.filter(i => i.lane === "msl").map(i => i.row));
  check(after.size === 1, `monthly milestones on ${after.size} rows, expected 1`);

  const ok = failures === 0;
  console.log(`         ${kind} · ${up.lanes.length} lanes · ${up.items.length} items · ` +
              (before.size > 1 ? `milestones ${before.size} rows → ${after.size}` : `milestones on ${after.size} row`) +
              (ok ? "  ✓" : ""));
}

// ---- things a newer version or a hand-edited file might hand us -----------------
console.log("\nedge cases");
{
  const future = { schema: SCHEMA + 1, title: "From the future", lanes: [{ id: "a", name: "A", color: "#000", wobble: 1 }],
                   items: [{ id: "x", lane: "a", start: 5, span: 1, label: "x", color: "#000", type: "bar", row: 3, newThing: true }] };
  const out = JSON.parse(current(`JSON.stringify(upgrade(${JSON.stringify(future)}))`));
  check(JSON.stringify(out) === JSON.stringify(future), "a roadmap from a newer version is left exactly as it is");
  console.log("  newer-format roadmap left untouched" + (JSON.stringify(out) === JSON.stringify(future) ? "  ✓" : ""));

  const messy = { title: "Hand edited", startY: 2026, startM: 0, months: 12,
                  lanes: [{ id: "a", name: "A", color: "#111" }],
                  items: [{ id: "x", lane: "a", start: "24315", span: "2", label: "numbers as text", color: "#111", type: "bar" },
                          { id: "y", lane: "gone", start: 24316, span: 1, label: "lane was deleted", color: "#111", type: "bar" }] };
  const m = JSON.parse(current(`state = upgrade(${JSON.stringify(messy)}); packRows(); JSON.stringify(state)`));
  const x = m.items.find(i => i.id === "x"), y = m.items.find(i => i.id === "y");
  const fine = x.start === 24315 && x.span === 2 && y && m.lanes.some(l => l.id === y.lane && l.name === "Unassigned");
  check(fine, "numbers stored as text are read, and an item whose lane is gone is kept in an 'Unassigned' lane");
  console.log("  text numbers read, orphaned item kept in an Unassigned lane" + (fine ? "  ✓" : ""));
}

{
  // descriptions and links ride along untouched, and editing one counts as a change
  const desc = "Scope: SSO for the top 20 accounts.\nOwner: Dana\n\nDepends on <the> audit log & retention work.";
  const withDetails = { title: "Details", startY: 2026, startM: 0, months: 12,
    lanes: [{ id: "a", name: "A", color: "#111" }],
    items: [{ id: "x", lane: "a", start: 24315, span: 2, label: "SSO", color: "#111", type: "bar",
              desc, url: "https://jira.example.com/browse/PLAT-12" }] };
  const kept = JSON.parse(current(`state = upgrade(${JSON.stringify(withDetails)}); packRows(); layout(); JSON.stringify(state)`)).items[0];
  const keptOk = kept.desc === desc && kept.url === withDetails.items[0].url;
  check(keptOk, "description (multi-line) and link survive opening and layout");

  const edited = JSON.parse(JSON.stringify(withDetails)); edited.items[0].desc += " (updated)";
  const differs = current(`contentKey(${JSON.stringify(withDetails)}) !== contentKey(${JSON.stringify(edited)})`);
  check(differs, "a changed description counts as a content change, so the two copies are not silently merged");
  console.log("  multi-line description and link kept; editing one counts as a change" + (keptOk && differs ? "  ✓" : ""));
}

{
  // done ticks: kept through opening; hand-edited true-ish values read, anything else dropped;
  // ticking an item counts as a change
  const base = { title: "Done", startY: 2026, startM: 0, months: 12, lanes: [{ id: "a", name: "A", color: "#111" }] };
  const mk = (id, done) => ({ id, lane: "a", start: 24315, span: 2, label: id, color: "#111", type: "bar", ...(done === undefined ? {} : { done }) });
  const doc = { ...base, items: [mk("t", true), mk("s", "true"), mk("f", false), mk("n", "no"), mk("u")] };
  const got = JSON.parse(current(`state = upgrade(${JSON.stringify(doc)}); packRows(); layout(); JSON.stringify(state)`)).items;
  const byId = Object.fromEntries(got.map(i => [i.id, i]));
  const read = byId.t.done === true && byId.s.done === true && !("done" in byId.f) && !("done" in byId.n) && !("done" in byId.u);
  check(read, "done is kept as true, and stored only when true");
  const ticked = JSON.parse(JSON.stringify(doc)); ticked.items[4].done = true;
  const differs = current(`contentKey(${JSON.stringify(doc)}) !== contentKey(${JSON.stringify(ticked)})`);
  check(differs, "ticking an item done counts as a content change");
  console.log("  done ticks kept; ticking one counts as a change" + (read && differs ? "  ✓" : ""));
}

{
  // The tool's own escaping for "Save as HTML": text that looks like markup must not be
  // able to end the data block early. (The upgrade replays above wrap files with this
  // test's own escaping, so they can't catch a fault in the tool's — this does.)
  const nasty = { title: "a </script> b", lanes: [{ id: "a", name: "<!-- x", color: "#111", sub: "</SCRIPT >" }],
                  items: [{ id: "x", lane: "a", start: 1, span: 1, label: "<script>", desc: "line\n</script>\n<!--", color: "#111", type: "bar" }] };
  const embedded = current(`embedJson(${JSON.stringify(nasty)})`);
  const safe = !embedded.includes("<") && JSON.stringify(JSON.parse(embedded)) === JSON.stringify(nasty);
  check(safe, "Save as HTML escaping: no '<' left in the saved data, and it reads back identical");
  console.log("  text that looks like markup can't break a saved .html" + (safe ? "  ✓" : ""));
}
{
  // Build 1.5.0 forgot that escaping, so a label or note containing a closing script tag
  // cut its saved data short. Rebuild such a file from that build's own roadmap.html and
  // check the current tool rescues the full roadmap from it.
  let built150 = "";
  try { built150 = git("show", "065a1e4:roadmap.html"); } catch (e) {}
  if (built150) {
    const lost = { id: "r150", schema: 2, title: "Saved by 1.5.0", startY: 2026, startM: 10, months: 12,
                   lanes: [{ id: "a", name: "Platform", color: "#111", sub: "owner <Dana>" }],
                   items: [{ id: "x", lane: "a", start: 24322, span: 3, label: "Embed </script> rework", color: "#111", type: "bar" },
                           { id: "y", lane: "a", start: 24323, span: 1, label: "Docs <!-- draft", color: "#111", type: "bar" }] };
    const tag = '<script id="roadmap-state" type="application/json">' + JSON.stringify(lost) + "</" + "script>";
    const at = built150.indexOf("</head>");
    const file = built150.slice(0, at) + tag + built150.slice(at);
    const got = current(`JSON.stringify(recover150(${JSON.stringify(file)}))`);
    const rescued = got === JSON.stringify(lost);
    check(rescued, "a file saved by 1.5.0 with a closing script tag in its text is rescued in full");
    console.log("  1.5.0 save cut short by its own text is rescued in full" + (rescued ? "  ✓" : ""));
  }
}

{
  // colours are stored as "#rrggbb" — what the contrast check and PowerPoint expect — so
  // shorthand or uppercase from a hand-edited file is tidied, and junk becomes a default
  const messy = { title: "Colours", startY: 2026, startM: 0, months: 12,
    lanes: [{ id: "a", name: "A", color: "#ABC" }, { id: "b", name: "B", color: "" }],
    items: [{ id: "x", lane: "a", start: 24315, span: 1, label: "x", color: "#0A7E5C", type: "bar" },
            { id: "y", lane: "a", start: 24316, span: 1, label: "y", color: "teal-ish", type: "bar" }] };
  const out = JSON.parse(current(`JSON.stringify(upgrade(${JSON.stringify(messy)}))`));
  const got = [out.lanes[0].color, out.items[0].color, out.items[1].color, /^#[0-9a-f]{6}$/.test(out.lanes[1].color)];
  const tidy = JSON.stringify(got) === JSON.stringify(["#aabbcc", "#0a7e5c", "#3b82f6", true]);
  check(tidy, "colours tidied to #rrggbb: " + JSON.stringify(got));
  console.log("  colours tidied to #rrggbb, nothing unreadable reaches an export" + (tidy ? "  ✓" : ""));
}

console.log(failures ? `\n${failures} check(s) failed` : "\nall roadmaps opened with nothing lost");
process.exit(failures ? 1 : 0);

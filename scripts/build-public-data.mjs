#!/usr/bin/env node
/* ============================================================================
   build-public-data.mjs
   ----------------------------------------------------------------------------
   Turns the FULL pipeline output (private, never committed) into the SLIM files
   the public dashboard loads. Only aggregate-ready, coded fields are published.

     input   data-private/<country>/<sector>.csv   (git-ignored)
     output  data/<country>/<sector>.csv           (public, committed)

   What happens to each posting:
     - Dropped: Company_Name, Description, Requirements, Benefits, Job_URL,
       Salary. These are posting-level text or identify the advertiser, which
       the PRD rules out of any public view.
     - Hashed:  Job_ID -> Posting_Key, Company_Name -> Employer_Key. One-way
       keys, so the dashboard can still remove duplicates and count distinct
       employers without publishing either value.
     - Scrubbed: email addresses and phone numbers are removed from Job_Title.
     - Added:   Visa_Tags and Job_Tags, computed here with the same rule engine
       the dashboard used to run in the browser (assets/js/requirements-
       extractor.js), so the Qualifications and Visa tabs keep working without
       shipping any posting text.

   Usage:  npm run build:data          (all countries and sectors found)
           node scripts/build-public-data.mjs germany healthcare
   ========================================================================== */

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "data-private");
const OUT = join(ROOT, "data");

/* Columns published, in this order. Anything else in the source is dropped. */
const KEEP = [
  "Job_Title", "Job_Category", "ISCO_4", "ISCO_3", "ISCO_2", "ISCO_4_name",
  "State", "City", "Employer_Category", "Date_Posted", "Employment_type",
  "Work_Type", "Sector", "Date_Scraped", "ISCO_Source", "ISCO_Reclassified",
  "Employer_Type_Raw", "Employer_ISIC_4", "Employer_ISIC_3", "Employer_ISIC_2",
  "Employer_Category_ISIC4", "Employer_Category_ISIC3", "Employer_Category_ISIC2",
  "Employer_Category_Confidence_Level"
];
const ADDED = ["Posting_Key", "Employer_Key", "Visa_Tags", "Job_Tags"];

/* ---- rule engine shared with the browser --------------------------------- */
const reqxSrc = readFileSync(join(ROOT, "assets/js/requirements-extractor.js"), "utf8");
const REQX = vm.runInNewContext(reqxSrc + "\n;REQX;", {});

/* ---- minimal RFC 4180 CSV reader / writer (no dependencies) -------------- */
function parseCSV(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = []; let row = [], field = "", i = 0, q = false;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i += 2; continue; } q = false; i++; continue; }
      field += c; i++; continue;
    }
    if (c === '"') { q = true; i++; continue; }
    if (c === ",") { row.push(field); field = ""; i++; continue; }
    if (c === "\r") { i++; continue; }
    if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; i++; continue; }
    field += c; i++;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift() || [];
  return { head, rows: rows.filter(r => r.length > 1 || (r[0] || "").trim() !== "") };
}
function cell(v) {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/* ---- scrubbing and keys --------------------------------------------------- */
/* an email, plus an ISO timestamp the scraper sometimes glued onto it */
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}(?:\d{4}-\d{2}-\d{2}T[\d:]+(?:[+-]\d{2}:\d{2})?)?/g;
const PHONE = /(?:\+\d{1,3}[\s/-]?|\b0)\(?\d{1,5}\)?[\s/-]?\d{3,}(?:[\s/-]?\d{2,})*/g;
function scrub(s) {
  return String(s || "").replace(EMAIL, "").replace(PHONE, m => (m.replace(/\D/g, "").length >= 8 ? "" : m))
    .replace(/\s{2,}/g, " ").replace(/\s+,/g, ",").replace(/^\s+|[\s,]+$/g, "");
}
function key(prefix, v) {
  const s = String(v || "").trim().toLowerCase().replace(/\s+/g, " ");
  return s ? prefix + createHash("sha256").update(s).digest("hex").slice(0, 12) : "";
}
const collapse = v => (v == null ? "" : String(v)).replace(/\s+/g, " ").trim();

function buildOne(country, file) {
  const src = join(SRC, country, file);
  const { head, rows } = parseCSV(readFileSync(src, "utf8"));
  const ix = name => head.findIndex(h => h.trim().toLowerCase() === name.toLowerCase());
  const col = Object.fromEntries([...KEEP, "Job_ID", "Company_Name", "Description", "Requirements"].map(c => [c, ix(c)]));
  const get = (r, c) => (col[c] >= 0 ? r[col[c]] || "" : "");

  const keep = KEEP.filter(c => col[c] >= 0);
  const out = [keep.concat(ADDED).join(",")];
  let scrubbed = 0;
  for (const r of rows) {
    const vals = keep.map(c => {
      let v = get(r, c);
      if (c === "Job_Title") { const s = scrub(v); if (s !== v.trim()) scrubbed++; v = s; }
      return cell(v);
    });
    const text = collapse(get(r, "Requirements")) + " || " + collapse(get(r, "Description")) + " || " + collapse(get(r, "Job_Title"));
    const tags = REQX.extractOne(text);
    vals.push(cell(key("p", get(r, "Job_ID"))), cell(key("e", get(r, "Company_Name"))),
              cell(tags.visa.join("|")), cell(tags.job.join("|")));
    out.push(vals.join(","));
  }
  mkdirSync(join(OUT, country), { recursive: true });
  writeFileSync(join(OUT, country, file), out.join("\n") + "\n");
  console.log(`${country}/${file}: ${rows.length} postings, ${head.length - keep.length} columns dropped, ${scrubbed} titles scrubbed`);
}

const [onlyCountry, onlySector] = process.argv.slice(2);
if (!existsSync(SRC)) {
  console.error("No data-private/ folder. Put the full pipeline CSVs in data-private/<country>/<sector>.csv first.");
  process.exit(1);
}
for (const country of readdirSync(SRC)) {
  if (onlyCountry && country !== onlyCountry) continue;
  for (const file of readdirSync(join(SRC, country))) {
    if (!file.endsWith(".csv")) continue;
    if (onlySector && file !== onlySector + ".csv") continue;
    buildOne(country, file);
  }
}

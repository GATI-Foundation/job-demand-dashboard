/* ============================================================================
   SECTOR CONFIG - the ONE place you edit to add / point sectors.
   ============================================================================
   WHERE THE CSV IS LOADED: each sector's `csv` is resolved against CSV_BASE.
     1) SAME REPO (default): put clean CSVs in /data, leave CSV_BASE = "".
        Fetches e.g.  ./data/healthcare.csv
     2) RAW GITHUB URL: set CSV_BASE to a raw base and keep csv = "data/x.csv".
   Relative paths (default) resolve correctly under a /<repo>/ Pages site.
   ============================================================================ */

const CSV_BASE = ""; // "" = same-repo /data folder, or a raw.githubusercontent.com base URL

/* ---- COUNTRY LAYER --------------------------------------------------------
   Data is organised per country: data/<country>/<sector>.csv. Germany is the
   first corridor; add further countries here and drop their files into their
   own folder - nothing else needs to change. The active country resolves from
   the ?country= URL parameter and defaults to Germany. */
const COUNTRIES = [
  { id: "germany", label: "Germany", flag: "\uD83C\uDDE9\uD83C\uDDEA", active: true,
    tagline: "StepStone Germany \u00b7 healthcare, hospitality, construction, logistics" },
  { id: "japan",   label: "Japan",   flag: "\uD83C\uDDEF\uD83C\uDDF5", active: false,
    tagline: "SSW &amp; TITP corridors \u00b7 coming soon" },
  { id: "gulf",    label: "Gulf States", flag: "\uD83C\uDDE6\uD83C\uDDEA", active: false,
    tagline: "GCC corridors \u00b7 coming soon" }
];
const GATI_COUNTRY = (function(){
  try { return new URLSearchParams(window.location.search).get("country") || "germany"; }
  catch(e){ return "germany"; }
})();
if (typeof window !== "undefined"){ window.COUNTRIES = COUNTRIES; window.GATI_COUNTRY = GATI_COUNTRY; }

const SECTORS = [
  {
    id: "healthcare", label: "Healthcare", csv: "healthcare.csv",
    tagline: "Nurses, doctors, care & allied health",
    scope: "ISCO 22 · 32 · 53", accent: "#0F5B5A",
    /* Sector scope rule: only postings in these ISCO-08 groups count as this
       sector's demand. 2-digit entries match the sub-major group, 4-digit
       entries match a single unit group. */
    scopeIsco: [22, 32, 53],
    source: "StepStone Germany",
    kpiNoun: "Clinical Healthcare",
    catColumn: "Employer_Category", catLabel: "Employer Sector", catLabelPlural: "Employer Sectors",     // used in KPI/alert copy
    /* Optional narrative tabs loaded from /content at runtime. Remove to hide. */
    staticTabs: [
      { id: "about", label: "About & Methods",        file: "content/healthcare-about.html" },
      { id: "quals", label: "Qualifications & Skills", file: "content/healthcare-quals.html" },
      { id: "visa",  label: "Visa & Work Authorization", file: "content/healthcare-visa.html" },
      { id: "validation", label: "Validation", file: "content/validation.html" }
    ],
    icon: "M12 21s-6.7-4.35-9.2-8.06C1 10.24 1.9 6.5 5.2 5.6 7.3 5 9.3 6 12 8.7c2.7-2.7 4.7-3.7 6.8-3.1 3.3.9 4.2 4.64 2.4 7.34C18.7 16.65 12 21 12 21z"
  },
  {
    id: "hospitality", label: "Hospitality", csv: "hospitality.csv",
    tagline: "Hotels, kitchens, service & events",
    scope: "ISCO 14 · 51 · 91 · 94 · 4224", accent: "#C4880C",
    scopeIsco: [14, 51, 91, 94, 4224],   /* 4224 hotel receptionists, named in the PRD */
    source: "StepStone Germany", kpiNoun: "Hospitality",
    catColumn: "Employer_Category", catLabel: "Employer Sector", catLabelPlural: "Employer Sectors",
    staticTabs: [
      { id: "about", label: "About & Methods",        file: "content/hospitality-about.html" },
      { id: "quals", label: "Qualifications & Skills", file: "content/hospitality-quals.html" },
      { id: "visa",  label: "Visa & Work Authorization", file: "content/hospitality-visa.html" },
      { id: "validation", label: "Validation", file: "content/validation.html" }
    ],
    icon: "M4 3h16v2H4zm2 4h12l-1 13H7L6 7zm4 3v7m4-7v7"
  },
  {
    id: "construction", label: "Construction", csv: "construction.csv",
    tagline: "Skilled building trades & site labour",
    scope: "ISCO 71 · 72 · 74 · 93", accent: "#2D9B9A",
    scopeIsco: [71, 72, 74, 93],
    source: "StepStone Germany", kpiNoun: "Construction",
    staticTabs: [
      { id: "validation", label: "Validation", file: "content/validation.html" }
    ],
    icon: "M3 21h18M6 21V9l6-4 6 4v12M9 21v-6h6v6"
  },
  {
    id: "logistics", label: "Logistics & Transport", csv: "logistics.csv",
    tagline: "Drivers, warehouse, dispatch & supply chain",
    scope: "ISCO 83 · 93 · 43", accent: "#3B6E8F",
    scopeIsco: [83, 93, 43],
    source: "StepStone Germany", kpiNoun: "Logistics",
    catColumn: "Employer_Category", catLabel: "Employer Sector", catLabelPlural: "Employer Sectors",
    staticTabs: [
      { id: "about", label: "About & Methods",        file: "content/logistics-about.html" },
      { id: "quals", label: "Qualifications & Skills", file: "content/logistics-quals.html" },
      { id: "visa",  label: "Visa & Work Authorization", file: "content/logistics-visa.html" },
      { id: "validation", label: "Validation", file: "content/validation.html" }
    ],
    icon: "M3 7h11v8H3zM14 10h4l3 3v2h-7zM7 19a2 2 0 100-4 2 2 0 000 4zm10 0a2 2 0 100-4 2 2 0 000 4z"
  }
];

/* ---------------------------------------------------------------------------
   REGION (Germany) - shared map config for the Regional tab. All sectors here
   are Germany/StepStone. To add another country, add a REGION and point a
   sector at it via sector.region.
   --------------------------------------------------------------------------- */
const REGIONS = {
  germany: {
    label: "Germany",
    unit: "Bundesländer",
    center: [51.2, 10.4], zoom: 5,
    geojson: "https://raw.githubusercontent.com/isellsoap/deutschlandGeoJSON/main/2_bundeslaender/4_niedrig.geo.json",
    /* GeoJSON feature .properties.name (German) -> dashboard English state name */
    nameMap: {
      "Baden-Württemberg":"Baden-Württemberg","Bayern":"Bavaria","Berlin":"Berlin",
      "Brandenburg":"Brandenburg","Bremen":"Bremen","Hamburg":"Hamburg","Hessen":"Hesse",
      "Niedersachsen":"Lower Saxony","Mecklenburg-Vorpommern":"Mecklenburg-Vorpommern",
      "Nordrhein-Westfalen":"North Rhine-Westphalia","Rheinland-Pfalz":"Rhineland-Palatinate",
      "Saarland":"Saarland","Sachsen":"Saxony","Sachsen-Anhalt":"Saxony-Anhalt",
      "Schleswig-Holstein":"Schleswig-Holstein","Thüringen":"Thuringia"
    }
  }
};
function regionFor(sector) { return REGIONS[sector.region || "germany"] || REGIONS.germany; }

/* Shared employer-sector (ISIC) colour map. Unknown sectors fall back to teal. */
const ISIC_COLORS = {
  "Residential & Long-term Care":"#1A7B7A","Medical & Dental Practice":"#D4940A",
  "Other Health Services & Industry":"#2D9B9A","Hospitals & Acute Care":"#E8A820",
  "Staffing & Recruitment":"#0F5B5A","Mental Health & Rehabilitation":"#B8D9D9",
  /* hospitality (derived) */
  "Hotels & Accommodation":"#1A7B7A","Restaurants, Cafés & Bars":"#D4940A",
  "Bakeries, Butchers & Food Retail":"#E8A820","Contract & Institutional Catering":"#2D9B9A",
  "Care, Clinic & Community Kitchens":"#4AABAA","Events, Leisure & Travel":"#8A6FBF",
  "System Catering & Fast Food":"#C4626A","Independent Gastronomy & Other":"#5B7C8D",
  "Staffing Agencies & Other":"#0F5B5A",
  /* logistics (derived) */
  "Freight Forwarding & Road Transport":"#1A7B7A","Parcel, Post & Last-mile Delivery":"#D4940A",
  "Warehousing & Fulfilment":"#2D9B9A","Public & Passenger Transport":"#8A6FBF",
  "Waste & Environmental Services":"#6B8E23","Construction & Industrial Transport":"#B8860B",
  "Retail & Wholesale Distribution":"#E8A820","Removals & Courier Services":"#C4626A",
  "Other Logistics Employers":"#5B7C8D"
};

function csvUrlFor(sector) { return CSV_BASE + sector.csv; }
function getSector(id) { return SECTORS.find(function (s) { return s.id === id; }) || null; }

/* resolve each sector's CSV inside the active country's data folder */
SECTORS.forEach(function (s) {
  if (s.csv && s.csv.indexOf("/") === -1) s.csv = "data/" + GATI_COUNTRY + "/" + s.csv;
});

/* ---------------------------------------------------------------------------
   PUBLICATION RULES - shared by the dashboard (data-loader.js) and the sector
   cards (landing.js) so both always count the same postings. Each posting is
   checked in this order and fails on the first rule it breaks:
     "duplicate"     a repeat of a Posting_Key / Job_ID already seen
     "unclassified"  no ISCO-08 occupation code
     "outOfScope"    occupation outside the sector's ISCO groups (scopeIsco)
     "unclearCat"    employer industry missing or low-confidence
   Returns "" when the posting is counted.
   --------------------------------------------------------------------------- */
const GATI_RULES = {
  catClear: function (category, confidence) {
    var conf = String(confidence || "").trim().toLowerCase(), cat = String(category || "").trim();
    if (conf === "low") return false;
    return !!cat && !/^(not specified|not clear|unclear|unknown)$/i.test(cat);
  },
  inScope: function (sector, isco4, isco2) {
    var scope = (sector && sector.scopeIsco) || [];
    if (!scope.length) return true;
    return scope.some(function (c) { return c >= 1000 ? isco4 === c : isco2 === c; });
  },
  /* p = { key, isco4, isco2, catClear }, seen = {} shared across one file */
  reason: function (p, sector, seen) {
    if (p.key) { if (seen[p.key]) return "duplicate"; seen[p.key] = 1; }
    if (isNaN(p.isco4)) return "unclassified";
    if (!GATI_RULES.inScope(sector, p.isco4, p.isco2)) return "outOfScope";
    if (!p.catClear) return "unclearCat";
    return "";
  }
};
if (typeof window !== "undefined") window.GATI_RULES = GATI_RULES;

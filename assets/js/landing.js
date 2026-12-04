/* ============================================================================
   Landing page - build sector cards from SECTORS (assets/js/sectors.js) and
   fill each with the number of counted postings, computed from
   data/<country>/<sector>.csv under the same publication rules as the dashboard.

   The count is always read from the real CSV, so it can never go stale when the
   data changes - no build step, no cached JSON. Counting is a single fast,
   quote-aware pass over the downloaded file (rows can span multiple lines
   because descriptions contain embedded newlines), which runs in well under a
   second even on the largest sheets. If a sector's CSV isn't present, the card
   simply shows a "add data" note instead of a count.
   ============================================================================ */

(function () {
  var grid = document.getElementById("sector-grid");
  if (!grid || typeof SECTORS === "undefined") return;

  var fmt = function (n) { return Number(n).toLocaleString("en-US"); };

  SECTORS.forEach(function (s) {
    var card = document.createElement("article");
    card.className = "sector-card";
    card.setAttribute("role", "listitem");
    card.style.setProperty("--card-accent", s.accent || "var(--teal)");

    card.innerHTML =
      '<div class="sector-card__top">' +
        '<span class="sector-card__icon" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24"><path d="' + s.icon + '"/></svg>' +
        '</span>' +
        '<span class="chip sector-card__scope">' + s.scope + '</span>' +
      '</div>' +
      '<div>' +
        '<h3>' + s.label + '</h3>' +
        '<p class="sector-card__tagline">' + s.tagline + '</p>' +
      '</div>' +
      '<div class="sector-card__stat is-loading" id="stat-' + s.id + '">' +
        '<span class="skeleton"></span></div>' +
      '<span class="sector-card__cta">Open dashboard <span class="arw" aria-hidden="true">&rarr;</span></span>' +
      '<a class="sector-card__link" href="dashboard.html?sector=' + encodeURIComponent(s.id) + '">Open the ' + s.label + ' dashboard</a>';

    grid.appendChild(card);

    /* Numbers are computed from the REAL CSV every time, so the card can never
       go stale when the data changes. On a static host the only cost is the
       network download of the file; the counting itself is a single fast pass.
       The pass is quote-aware: CSV descriptions contain embedded newlines
       inside quoted fields, so a row only ends at a newline that falls OUTSIDE
       an open quote. (Naive newline counting over-counts massively here.) */
    (function (sec) {
      function tidyDate(d){ return String(d).replace(/\s*00:00:00\s*$/, "").trim().replace(/^"|"$/g, ""); }

      function paint(n, dMin, dMax){
        var el = document.getElementById("stat-" + sec.id);
        if (!el) return;
        el.classList.remove("is-loading");
        if (!n) {
          el.classList.add("is-empty");
          el.innerHTML = '<span class="stat-pending">Add data/' + sec.id + '.csv to see counts</span>';
          return;
        }
        el.innerHTML =
          '<span class="stat-num mono">' + fmt(n) + '</span>' +
          '<span class="stat-unit">postings counted</span>' +
          (dMin && dMax ? '<span class="stat-sep">\u00b7</span>' +
            '<span class="stat-range">' + tidyDate(dMin) + ' to ' + tidyDate(dMax) + '</span>' : '');
      }

      /* Count the postings the dashboard counts: the same publication rules
         (GATI_RULES in sectors.js: duplicates, no occupation code, outside the
         sector's ISCO groups, unclear employer sector), and the posting-date
         range of those postings. The public files are slim, so a full parse
         is quick. */
      function countCsv(text){
        if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
        var parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
        var n = 0, dMin = null, dMax = null, seen = {};
        (parsed.data || []).forEach(function (r) {
          var why = GATI_RULES.reason({
            key: r.Posting_Key || r.Job_ID || "",
            isco4: parseInt(r.ISCO_4, 10), isco2: parseInt(r.ISCO_2, 10),
            catClear: GATI_RULES.catClear(r.Employer_Category, r.Employer_Category_Confidence_Level)
          }, sec, seen);
          if (why) return;
          n++;
          var d = (r.Date_Posted || "").slice(0, 10);
          if (d){ if (!dMin || d < dMin) dMin = d; if (!dMax || d > dMax) dMax = d; }
        });
        return { n: n, dMin: dMin, dMax: dMax };
      }


      /* ---- fast path: cache the count against the file's real identity -----
         A tiny HEAD request returns Content-Length + Last-Modified (a few
         bytes, instant). We key a localStorage cache on that signature, so:
           • first ever view: download once, count, store the result;
           • every later view: the signature matches → paint instantly, no
             megabyte download at all;
           • the moment the CSV changes, its size/date changes, the signature
             no longer matches, and we recount automatically.
         This keeps the number 100% live (never a hand-maintained file) while
         costing a full download only when the data has actually changed. */
      /* ":r2" = counted under the publication rules; older cached totals are ignored */
      var CACHE_KEY = "gati:cardcount:r2:" + GATI_COUNTRY + ":" + sec.id;

      function readCache(){
        try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); }
        catch (e) { return null; }
      }
      function writeCache(sig, r){
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ sig: sig, n: r.n, dMin: r.dMin, dMax: r.dMax })); }
        catch (e) { /* storage full or blocked - counting still works, just uncached */ }
      }
      /* Everything below is fire-and-forget and time-boxed: a stalled network
         request can NEVER hang the page or block the card's "Open dashboard"
         link. If a count hasn't arrived within 5s we just show a neutral state
         and move on. The <a> link works immediately regardless. */
      var settled = false;
      function safePaint(n, dMin, dMax){ if(settled) return; settled = true; paint(n, dMin, dMax); }
      function paintUnknown(){
        if(settled) return; settled = true;
        var el = document.getElementById("stat-" + sec.id);
        if(!el) return;
        el.classList.remove("is-loading");
        el.innerHTML = '<span class="stat-unit" style="color:#7A9C9C">Open to view details</span>';
      }
      var killTimer = setTimeout(paintUnknown, 5000);

      function withTimeout(promise){
        return Promise.race([
          promise,
          new Promise(function(_, rej){ setTimeout(function(){ rej(new Error("timeout")); }, 4500); })
        ]);
      }

      function downloadAndCount(sig){
        withTimeout(fetch(csvUrlFor(sec)))
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
          .then(function (text) {
            var r = countCsv(text);
            if (sig) writeCache(sig, r);
            clearTimeout(killTimer); safePaint(r.n, r.dMin, r.dMax);
          })
          .catch(function () { clearTimeout(killTimer); paintUnknown(); });
      }

      /* HEAD first to get a cheap signature; if the server doesn't allow HEAD
         or omits the headers, we simply fall back to a live full count. */
      withTimeout(fetch(csvUrlFor(sec), { method: "HEAD" }))
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          var sig = (r.headers.get("Last-Modified") || "") + "|" + (r.headers.get("Content-Length") || "");
          if (sig === "|") { downloadAndCount(null); return; }   /* no usable headers */
          var cached = readCache();
          if (cached && cached.sig === sig && cached.n) {
            clearTimeout(killTimer); safePaint(cached.n, cached.dMin, cached.dMax);   /* instant */
          } else {
            downloadAndCount(sig);                                /* first time / changed */
          }
        })
        .catch(function () { downloadAndCount(null); });          /* HEAD unsupported → live count */
    })(s);
  });
})();

// Renders normalized balances (from MLB.extract) into a container element.
// Used by the in-page panel (inside a shadow root) and by the toolbar popup.
var MLB = globalThis.MLB || (globalThis.MLB = {});

(function () {
  const CAT_ORDER = ["Health", "Dental", "Vision", "HCSA", "Wellness"];
  // Inline stroke icons (24×24 grid), coloured via currentColor.
  const PATHS = {
    health: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/><path d="M3.2 12h6.3l.5-1 2 4.5 2-7 1.5 3.5h5.3"/>',
    dental: '<path d="M7 3C4.8 3 3 4.8 3 7.2c0 2 .8 3.3 1.5 4.6.6 1.2.9 2.6 1.1 4.2L6 19c.2 1.2 1 2 1.9 2s1.5-.8 1.7-1.9l.6-3c.2-.8.9-1.4 1.8-1.4s1.6.6 1.8 1.4l.6 3c.2 1.1.8 1.9 1.7 1.9s1.7-.8 1.9-2l.4-3c.2-1.6.5-3 1.1-4.2.7-1.3 1.5-2.6 1.5-4.6C21 4.8 19.2 3 17 3c-1.6 0-2.6.8-5 .8S8.6 3 7 3Z"/>',
    vision: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z"/><path d="M2 21c0-3 1.9-5.4 5.1-6C9.5 14.5 12 13 13 12"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    sort: '<path d="m3 16 4 4 4-4M7 20V4"/><path d="m21 8-4-4-4 4M17 4v16"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    scale: '<path d="m16 16 3-8 3 8c-.9.7-1.9 1-3 1s-2.1-.3-3-1Z"/><path d="m2 16 3-8 3 8c-.9.7-1.9 1-3 1s-2.1-.3-3-1Z"/><path d="M7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
    external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  };
  const icon = (name, size = 16, sw = 1.8) =>
    `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
  const CAT_ICON = { Health: "health", Dental: "dental", Vision: "vision", HCSA: "card", Wellness: "leaf" };
  const CAT_TINT = { Health: "#ff375f", Dental: "#0a84ff", Vision: "#5e5ce6", HCSA: "#30b0c7", Wellness: "#34c759" };
  const EXPIRING_DAYS = 60;
  // Smooth ease-out everywhere: settles without overshooting or bouncing back.
  const SPRING = "cubic-bezier(.32,.72,0,1)";
  const EASE = "cubic-bezier(.32,.72,0,1)";
  const reduceMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const money = (n) => "$" + Number(n || 0).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function daysUntil(iso) {
    if (!iso) return null;
    const [y, m, d] = iso.split("-").map(Number);
    const [ty, tm, td] = todayISO().split("-").map(Number);
    return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000);
  }
  function fmtDate(iso) {
    if (!iso) return "—";
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
  }

  function expiryBadge(item) {
    if (item.rollingMonths) {
      return item.remaining > 0
        ? { cls: "ok", text: `Available · rolling ${item.rollingMonths}-month limit` }
        : { cls: "muted", text: `Frees up ${item.rollingMonths} mo after your last claim` };
    }
    const days = daysUntil(item.end);
    if (days === null) return { cls: "none", text: item.period === "Lifetime" ? "Lifetime — never resets" : "No end date" };
    const verb = item.remaining <= 0 ? "Resets" : "Expires";
    const text = days < 0 ? "Period ended" : days === 0 ? `${verb} today` : days === 1 ? `${verb} tomorrow` : `${verb} in ${days} days`;
    let cls = "ok";
    if (item.remaining <= 0) cls = "muted";
    else if (days <= 30) cls = "urgent";
    else if (days <= 90) cls = "soon";
    return { cls, text, date: fmtDate(item.end) };
  }

  const usedPct = (i) => (i.max > 0 ? i.used / i.max : 0);

  // key -> [comparator, default direction]
  const SORTS = {
    expiry: [(a, b) => (a.end || "9999").localeCompare(b.end || "9999") || b.remaining - a.remaining, 1],
    remaining: [(a, b) => a.remaining - b.remaining || a.name.localeCompare(b.name), -1],
    used: [(a, b) => usedPct(a) - usedPct(b) || a.name.localeCompare(b.name), -1],
    name: [(a, b) => a.name.localeCompare(b.name), 1],
  };
  // Sort menu: each option is a key + direction with a plain-English label.
  const SORT_OPTIONS = [
    ["expiry", 1, "Expiring soonest"], ["expiry", -1, "Expiring latest"],
    ["remaining", -1, "Most remaining"], ["remaining", 1, "Least remaining"],
    ["used", -1, "Most used"], ["used", 1, "Least used"],
    ["name", 1, "Name A–Z"], ["name", -1, "Name Z–A"],
  ];
  // Remembers the last shown tile values so a refresh counts from there, like job-hunter.
  const PREV = {};

  // ---------- exports: expiring list, clipboard, calendar ----------
  function expiringItems(items) {
    return items
      .filter((i) => { const d = daysUntil(i.end); return i.remaining > 0 && d !== null && d >= 0 && d <= EXPIRING_DAYS; })
      .sort((a, b) => a.end.localeCompare(b.end) || b.remaining - a.remaining);
  }

  function expiringText(items, asOf) {
    const list = expiringItems(items);
    if (!list.length) return null;
    const total = list.filter((i) => i.unit === "amount").reduce((s, i) => s + i.remaining, 0);
    const lines = list.map((i) => {
      const d = daysUntil(i.end);
      const left = i.unit === "visits" ? `${i.remaining} visit(s)` : money(i.remaining);
      const when = d === 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`;
      return `• ${i.category} – ${i.name}${i.patient !== "You" ? ` (${i.patient})` : ""}: ${left} left, expires ${fmtDate(i.end)} (${when})`;
    });
    return [`Manulife benefits expiring within ${EXPIRING_DAYS} days (as of ${fmtDate(String(asOf).slice(0, 10))}):`,
      ...lines, `Total: ${money(total)} unused`].join("\n");
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back below */ }
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }

  function makeICS(items) {
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const ev = items.filter((i) => i.end && i.remaining > 0 && daysUntil(i.end) >= 0).map((i, n) => {
      const d = i.end.replace(/-/g, "");
      const left = i.unit === "visits" ? `${i.remaining} visit(s)` : money(i.remaining);
      return [
        "BEGIN:VEVENT", `UID:mlb-${d}-${n}@balances-for-manulife`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`,
        `SUMMARY:Manulife: ${i.category} – ${i.name} expires (${left} left)`.replace(/[,;]/g, "\\$&"),
        "BEGIN:VALARM", "TRIGGER:-P14D", "ACTION:DISPLAY", "DESCRIPTION:Benefit balance expiring in 2 weeks", "END:VALARM",
        "END:VEVENT",
      ].join("\r\n");
    });
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Balances for Manulife//EN", ...ev, "END:VCALENDAR"].join("\r\n");
  }

  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- styles ----------
  const CSS = `
  .mlb { --text:#1d1d1f; --text2:#6e6e73; --text3:#aeaeb2; --fill:rgba(118,118,128,.12); --fill2:rgba(118,118,128,.08);
         --bg:#f5f5f7; --card:#ffffff; --thumb:#ffffff; --accent:#1d1d1f; --on-accent:#f5f5f7; --line:rgba(0,0,0,.06);
         --green:#34c759; --orange:#ff9500; --red:#ff3b30; --gray:#c7c7cc;
         display:block; font:14px/1.4 -apple-system,BlinkMacSystemFont,system-ui,"Segoe UI",sans-serif; color:var(--text);
         -webkit-font-smoothing:antialiased; letter-spacing:-.01em; }
  @media (prefers-color-scheme: dark) {
    .mlb { --text:#f5f5f7; --text2:#98989d; --text3:#636366; --fill:rgba(118,118,128,.24); --fill2:rgba(118,118,128,.14);
           --bg:#000000; --card:#1c1c1e; --thumb:#636366; --accent:#f5f5f7; --on-accent:#1d1d1f; --line:rgba(255,255,255,.06);
           --green:#30d158; --orange:#ff9f0a; --red:#ff453a; --gray:#48484a; }
  }
  .mlb * { box-sizing:border-box; }
  .mlb button { font:inherit; color:inherit; }
  .in { animation:in .36s ${EASE} backwards; }
  /* quiet: the host (drawer) is sliding in, so skip the staggered entrance */
  .mlb.quiet .in, .mlb.quiet .tile { animation:none; }
  @keyframes in { from { opacity:0; transform:translateY(6px); } }
  @keyframes pop { 0% { transform:scale(.6); opacity:0; } 100% { transform:scale(1); opacity:1; } }

  .hdr { display:flex; align-items:flex-end; justify-content:space-between; gap:12px; margin:2px 0 14px; }
  .hdr h1 { font-size:22px; margin:0; font-weight:700; letter-spacing:-.03em; }
  .asof { color:var(--text2); font-size:12px; }

  .tiles { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-bottom:12px; }
  .tile { background:var(--card); border-radius:14px; padding:12px; box-shadow:0 1px 2px rgba(0,0,0,.04);
          animation:rise .4s ${EASE} backwards; }
  .tile:nth-child(2) { animation-delay:.03s; } .tile:nth-child(3) { animation-delay:.06s; }
  @keyframes rise { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:none; } }
  .tile .v { font-size:20px; font-weight:700; letter-spacing:-.03em; font-variant-numeric:tabular-nums; }
  .tile .l { color:var(--text2); font-size:11px; font-weight:500; margin-top:2px; }
  .tile.alert .v { color:var(--red); }

  .mlb .copy { all:unset; box-sizing:border-box; display:flex; align-items:center; justify-content:center; gap:8px; width:100%;
          background:var(--accent); color:var(--on-accent); font-weight:600; font-size:13px; padding:11px; border-radius:99px;
          cursor:pointer; margin-bottom:14px; transition:transform .25s ${SPRING}, background .3s; }
  .mlb .copy:hover { transform:scale(1.015); } .mlb .copy:active { transform:scale(.97); }
  .mlb .copy.ok { background:var(--green); color:#fff; }
  .mlb .copy .ck { display:inline-grid; place-items:center; width:18px; height:18px; border-radius:50%; background:rgba(255,255,255,.25);
              animation:pop .45s ${SPRING} both; font-size:11px; }

  .seg { position:relative; display:flex; background:var(--fill); padding:2px; border-radius:9px; margin-bottom:8px; isolation:isolate; }
  .seg .thumb { position:absolute; top:2px; bottom:2px; left:2px; width:0; border-radius:7px; background:var(--thumb); z-index:-1;
                box-shadow:0 3px 8px rgba(0,0,0,.12), 0 3px 1px rgba(0,0,0,.04); transition:transform .4s ${EASE}, width .4s ${EASE}; }
  .seg button { all:unset; position:relative; z-index:1; flex:1; text-align:center; padding:6px 4px; font-size:12px; font-weight:500;
                color:var(--text2); cursor:pointer; border-radius:7px; transition:color .25s; white-space:nowrap; }
  .seg button.on { color:var(--text); }
  .seg .n { color:var(--text3); font-weight:500; margin-left:3px; font-size:11px; }
  .seg button.on .n { color:var(--text2); } /* stays readable on the selected thumb in dark mode */

  /* Toolbar: pill dropdown for sort + toggle chip, like job-hunter's filter bar */
  .toolbar { position:relative; z-index:5; display:flex; align-items:center; gap:6px; margin:4px 0 12px; }
  /* Custom sort dropdown (no native <select>) */
  .dd { position:relative; z-index:5; }
  .mlb .dd-btn { all:unset; display:inline-flex; align-items:center; gap:6px; height:30px; padding:0 10px; border-radius:99px;
                 font-size:12px; font-weight:500; color:var(--text); background:var(--card); cursor:pointer;
                 box-shadow:inset 0 0 0 .5px var(--line), 0 1px 2px rgba(0,0,0,.04);
                 transition:background .2s, transform .25s ${SPRING}; }
  .mlb .dd-btn:active { transform:scale(.96); }
  .dd-btn > .i:first-child { color:var(--text2); }
  .dd-btn .chev { color:var(--text3); transition:transform .35s ${EASE}; }
  .dd.open .dd-btn { background:var(--fill); }
  .dd.open .chev { transform:rotate(180deg); }
  .dd-label { display:inline-block; }
  .dd-label.swap { animation:labelIn .3s ${EASE} both; }
  @keyframes labelIn { from { opacity:0; transform:translateY(4px); } }
  .dd-menu { position:absolute; top:calc(100% + 6px); left:0; min-width:196px; padding:5px; border-radius:13px;
             background:color-mix(in srgb, var(--card) 94%, transparent);
             backdrop-filter:blur(24px) saturate(180%); -webkit-backdrop-filter:blur(24px) saturate(180%);
             box-shadow:0 12px 40px rgba(0,0,0,.16), 0 2px 8px rgba(0,0,0,.06), inset 0 0 0 .5px var(--line);
             transform-origin:18px 0; opacity:0; transform:scale(.94) translateY(-4px); visibility:hidden; pointer-events:none;
             transition:opacity .15s ease-out, transform .2s ${EASE}, visibility 0s linear .2s; }
  .dd.open .dd-menu { opacity:1; transform:none; visibility:visible; pointer-events:auto;
                      transition:opacity .18s ease-out, transform .3s cubic-bezier(.32,.72,0,1), visibility 0s; }
  .mlb .dd-opt { all:unset; box-sizing:border-box; display:flex; align-items:center; gap:8px; width:100%; padding:7px 12px 7px 8px;
                 border-radius:8px; font-size:13px; color:var(--text); cursor:pointer; transition:background .12s; }
  .mlb .dd-opt:hover, .mlb .dd-opt:focus-visible { background:var(--fill); }
  .dd-opt .i { color:var(--text); opacity:0; transform:scale(.4); transition:opacity .2s, transform .3s ${SPRING}; }
  .dd-opt[aria-selected="true"] { font-weight:600; }
  .dd-opt[aria-selected="true"] .i { opacity:1; transform:none; }
  .dd-sep { height:1px; background:var(--line); margin:4px 8px; }
  .mlb .f-chip:focus-visible, .mlb .dd-btn:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
  .mlb .f-chip { all:unset; display:inline-flex; align-items:center; gap:6px; height:30px; padding:0 12px; border-radius:99px;
                 font-size:12px; font-weight:500; color:var(--text2); background:var(--card); cursor:pointer;
                 box-shadow:inset 0 0 0 .5px var(--line), 0 1px 2px rgba(0,0,0,.04);
                 transition:background .2s, color .2s, box-shadow .2s, transform .25s ${SPRING}; }
  .mlb .f-chip:hover { color:var(--text); }
  .mlb .f-chip:active { transform:scale(.96); }
  .mlb .f-chip.on { background:var(--accent); color:var(--on-accent); box-shadow:none; }
  .f-count { margin-left:auto; font-size:12px; color:var(--text3); font-variant-numeric:tabular-nums; }

  .list { position:relative; display:flex; flex-direction:column; gap:8px; }
  .card { position:relative; background:var(--card); border-radius:14px; padding:12px 14px; box-shadow:0 1px 2px rgba(0,0,0,.04);
          transition:box-shadow .3s, opacity .3s; }
  .card:hover { box-shadow:0 8px 24px rgba(0,0,0,.08); }
  /* Dim the contents, not the card: card-level opacity is owned by the enter/leave animations,
     and a class opacity there would snap back the moment an animation ends. */
  .card > * { transition:opacity .3s ${EASE}; }
  .card.used > * { opacity:.55; }
  .card.used:hover > * { opacity:.85; }
  .card[hidden] { display:none; }
  .top { display:flex; justify-content:space-between; gap:12px; align-items:flex-start; }
  .ttl { display:flex; gap:10px; min-width:0; }
  .ic { flex:none; width:30px; height:30px; border-radius:8px; display:grid; place-items:center;
        color:var(--tint); background:color-mix(in srgb, var(--tint) 13%, transparent); }
  .name { font-weight:600; font-size:14px; line-height:1.3; }
  .sub { color:var(--text2); font-size:11px; margin-top:1px; }
  .amt { text-align:right; flex:none; }
  .amt b { display:block; font-size:16px; font-weight:700; letter-spacing:-.02em; font-variant-numeric:tabular-nums; }
  .amt small { color:var(--text2); font-size:11px; }
  .track { height:6px; background:var(--fill); border-radius:99px; overflow:hidden; margin:10px 0 8px; }
  .fill { height:100%; width:0; border-radius:99px; background:var(--green); transition:width .7s ${EASE}; }
  .fill.soon { background:var(--orange); } .fill.urgent { background:var(--red); } .fill.muted, .fill.none { background:var(--gray); }
  .fill.none.has { background:var(--green); }
  .foot { display:flex; justify-content:space-between; align-items:center; gap:10px; font-size:12px; }
  .badge { display:inline-flex; align-items:center; gap:6px; font-weight:600; color:var(--text2); }
  .badge i { width:7px; height:7px; border-radius:50%; background:var(--gray); flex:none; }
  .badge.ok i { background:var(--green); } .badge.soon i { background:var(--orange); } .badge.urgent i { background:var(--red); }
  .badge.urgent { color:var(--red); } .badge.soon { color:var(--orange); }
  .badge.urgent i { animation:pulse 1.6s ease-in-out infinite; }
  @keyframes pulse { 0%,100% { box-shadow:0 0 0 0 color-mix(in srgb, var(--red) 55%, transparent); } 50% { box-shadow:0 0 0 5px transparent; } }
  .date { color:var(--text2); font-variant-numeric:tabular-nums; }
  details { font-size:12px; color:var(--text2); margin-top:8px; }
  summary { cursor:pointer; list-style:none; font-weight:500; display:inline-flex; align-items:center; gap:4px; }
  summary::-webkit-details-marker { display:none; }
  summary .i { transition:transform .3s ${SPRING}; }
  details[open] summary .i { transform:rotate(90deg); }
  .i { flex:none; display:block; }
  details .svc { margin-top:6px; display:flex; flex-wrap:wrap; gap:4px; animation:in .35s ${EASE} both; }
  details .svc span { background:var(--fill2); border-radius:6px; padding:2px 7px; }

  .empty { color:var(--text2); padding:28px 4px; text-align:center; }
  .section { margin-top:18px; }
  .section h2 { font-size:12px; text-transform:uppercase; letter-spacing:.04em; color:var(--text2); margin:0 0 8px 4px; font-weight:600; }
  .tbl { background:var(--card); border-radius:14px; overflow:hidden; box-shadow:0 1px 2px rgba(0,0,0,.04); }
  .tr2 { display:grid; grid-template-columns:1.6fr 1fr 1.2fr; gap:8px; padding:10px 14px; font-size:12px; align-items:center; }
  .tr2 + .tr2 { border-top:1px solid var(--line); }
  .tr2.h { color:var(--text2); font-weight:600; font-size:11px; padding-bottom:6px; }
  .tr2 .g { color:var(--text2); font-size:11px; }
  .eligible { display:inline-flex; align-items:center; gap:5px; color:var(--green); font-weight:600; }
  .eligible::before { content:""; width:7px; height:7px; border-radius:50%; background:var(--green); }

  /* Plan documents: two compact buttons near the top of the panel */
  .docs { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:14px; }
  .mlb .doc { all:unset; box-sizing:border-box; display:flex; align-items:center; gap:9px; min-width:0; padding:8px 10px 8px 8px;
              border-radius:12px; background:var(--card); cursor:pointer; box-shadow:0 1px 2px rgba(0,0,0,.04);
              transition:box-shadow .25s, transform .25s ${SPRING}; }
  .mlb .doc:hover { box-shadow:0 6px 18px rgba(0,0,0,.08); }
  .mlb .doc:active { transform:scale(.97); }
  .mlb .doc:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
  .doc .ic { --tint:var(--text); width:28px; height:28px; color:var(--text); background:var(--fill2); }
  .doc .dl { flex:1; min-width:0; font-size:12px; font-weight:600; color:var(--text); line-height:1.25;
             white-space:nowrap; overflow:hidden; text-overflow:ellipsis; transition:color .2s; }
  .doc .dl.err { color:var(--red); font-weight:500; white-space:normal; }
  .doc > .i:last-child { color:var(--text3); transition:transform .3s ${SPRING}, color .2s; }
  .doc:hover > .i:last-child { color:var(--text2); transform:translate(2px,-2px); }
  .mlb .doclink { all:unset; display:inline-flex; align-items:center; gap:4px; margin-top:8px; font-size:12px; font-weight:500;
                  color:var(--text); cursor:pointer; text-decoration:underline; text-decoration-color:var(--text3); text-underline-offset:3px; }
  .mlb .doclink:hover { text-decoration-color:currentColor; }

  .actions { display:flex; gap:8px; margin-top:16px; flex-wrap:wrap; }
  .btn { all:unset; cursor:pointer; display:inline-flex; align-items:center; gap:6px; background:var(--fill); padding:7px 12px; border-radius:99px; font-size:12px; font-weight:500;
         transition:transform .25s ${SPRING}, background .2s; }
  .btn:hover { transform:scale(1.04); } .btn:active { transform:scale(.95); }
  .note { color:var(--text3); font-size:11px; margin-top:12px; }
  @media (prefers-reduced-motion: reduce) { .mlb *, .mlb *::before, .mlb *::after { animation:none !important; transition:none !important; } }
  `;


  const DOCS = {
    booklet: { icon: "book", label: "Benefits booklet", title: "Benefits booklet: full plan details, what's covered and how to claim" },
    rc: { icon: "scale", label: "R&C limits", title: "Reasonable & customary limits: the most the plan pays per visit or item" },
  };

  function cardHTML(i, docs) {
    const b = expiryBadge(i);
    const amt = i.unit === "visits"
      ? `<b>${i.remaining}</b><small>of ${i.max} visit${i.max === 1 ? "" : "s"}</small>`
      : `<b>${money(i.remaining)}</b><small>of ${money(i.max)}</small>`;
    const sub = [i.category, i.patient !== "You" ? i.patient : null, i.period].filter(Boolean).join(" · ");
    // Health and vision claims are also capped per visit/item by reasonable & customary limits.
    const rcLink = docs && (i.category === "Health" || i.category === "Vision")
      ? `<button class="doclink" data-doc="rc">Per-visit limits may apply · Reasonable &amp; customary limits${icon("external", 11, 2)}</button>` : "";
    const svc = i.services?.length > 1
      ? `<details><summary>${icon("chevron", 12, 2.2)}Covers ${i.services.length} services</summary><div class="svc">${i.services.map((s) => `<span>${esc(s)}</span>`).join("")}</div>${rcLink}</details>`
      : rcLink ? `<details><summary>${icon("chevron", 12, 2.2)}Limits</summary>${rcLink}</details>` : "";
    return `
      <div class="top">
        <div class="ttl"><div class="ic" style="--tint:${CAT_TINT[i.category] || "#8e8e93"}">${icon(CAT_ICON[i.category] || "card", 16)}</div>
          <div><div class="name">${esc(i.name)}</div><div class="sub">${esc(sub)}</div></div></div>
        <div class="amt">${amt}</div>
      </div>
      <div class="track"><div class="fill ${b.cls} ${i.remaining > 0 ? "has" : ""}"></div></div>
      <div class="foot"><span class="badge ${b.cls}"><i></i>${esc(b.text)}</span><span class="date">${esc(b.date || "")}</span></div>
      ${svc}`;
  }


  // Ported from job-hunter's animateNumber: counts from the last shown value to the new one
  // over 700ms with a quartic ease-out, ticking whole numbers; lands on the exact value.
  function animateNumber(el, key, to, fmt = String) {
    const from = PREV[key] ?? 0;
    PREV[key] = to;
    if (from === to || reduceMotion()) { el.textContent = fmt(to); return; }
    const start = performance.now();
    const step = (t) => {
      // rAF timestamps can be a little earlier than performance.now(); clamp so the first frame
      // never computes "negative progress" (which flashed negative numbers).
      const p = Math.max(0, Math.min(1, (t - start) / 700));
      const e = 1 - Math.pow(1 - p, 4);
      el.textContent = p < 1 ? fmt(Math.round(from + (to - from) * e)) : fmt(to);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Segmented control with a sliding thumb.
  function segmented(el, onPick) {
    const thumb = el.querySelector(".thumb");
    const place = (animate = true) => {
      const on = el.querySelector("button.on");
      if (!on || !on.offsetWidth) return;
      if (!animate) thumb.style.transition = "none";
      thumb.style.width = on.offsetWidth + "px";
      thumb.style.transform = `translateX(${on.offsetLeft - 2}px)`;
      if (!animate) { thumb.offsetWidth; thumb.style.transition = ""; }
    };
    el.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      const already = b.classList.contains("on");
      el.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      place();
      onPick(b.dataset.v, already);
    }));
    new ResizeObserver(() => place(false)).observe(el);
    requestAnimationFrame(() => place(false));
  }

  MLB.render = function render(container, result, opts = {}) {
    if (!result?.ok) {
      container.innerHTML = `<style>${CSS}</style><div class="mlb"><div class="empty in">${esc(result?.reason || "No data.")}</div></div>`;
      return;
    }

    const items = result.items.map((it, k) => ({ ...it, k }));
    const state = { cat: "All", hideUsed: false, sort: "expiry", dir: SORTS.expiry[1] };
    const cats = CAT_ORDER.filter((c) => items.some((i) => i.category === c));
    const expiring = expiringItems(items);
    const totalLeft = items.filter((i) => i.unit === "amount").reduce((s, i) => s + i.remaining, 0);
    const usedUp = items.filter((i) => i.remaining <= 0).length;
    const freq = result.dentalFrequencies || [];
    const asOf = new Date(result.asOf).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" });

    container.innerHTML = `<style>${CSS}</style>
    <div class="mlb${opts.quiet ? " quiet" : ""}">
      <div class="hdr in"><h1>Coverage &amp; Balances</h1><span class="asof">As of ${esc(asOf)}</span></div>
      <div class="tiles">
        <div class="tile"><div class="v" data-total>$0.00</div><div class="l">Total remaining</div></div>
        <div class="tile ${expiring.length ? "alert" : ""}"><div class="v" data-exp>0</div><div class="l">Expiring ≤ ${EXPIRING_DAYS} days</div></div>
        <div class="tile"><div class="v"><span data-used>0</span><span style="color:var(--text3);font-weight:500"> / ${items.length}</span></div><div class="l">Fully used</div></div>
      </div>
      ${expiring.length ? `<button class="copy in" style="animation-delay:.05s" data-copy>${icon("copy", 15, 2)}<span>Copy ${expiring.length} expiring soon</span></button>` : ""}
      ${opts.onOpenDoc ? `<div class="docs in" style="animation-delay:.06s">${Object.entries(DOCS).map(([k, d]) => `
        <button class="doc" data-doc="${k}" title="${esc(d.title)}"><span class="ic">${icon(d.icon, 15)}</span><span class="dl" data-doc-label>${esc(d.label)}</span>${icon("external", 13, 2)}</button>`).join("")}
      </div>` : ""}
      <div class="seg in" style="animation-delay:.07s" data-cats><div class="thumb"></div>
        ${["All", ...cats].map((c) => `<button data-v="${c}" class="${c === "All" ? "on" : ""}">${c}<span class="n">${c === "All" ? items.length : items.filter((i) => i.category === c).length}</span></button>`).join("")}
      </div>
      <div class="toolbar in" style="animation-delay:.08s">
        <div class="dd" data-sort>
          <button class="dd-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="Sort benefits">
            ${icon("sort", 13, 2)}<span class="dd-label">${SORT_OPTIONS.find(([k, d]) => k === state.sort && d === state.dir)[2]}</span>${icon("chevronDown", 12, 2.2).replace('class="i"', 'class="i chev"')}
          </button>
          <div class="dd-menu" role="listbox">
            ${SORT_OPTIONS.map(([k, d, label], n) => `${n && SORT_OPTIONS[n - 1][0] !== k ? `<div class="dd-sep"></div>` : ""}<button class="dd-opt" role="option" data-v="${k}:${d}" aria-selected="${k === state.sort && d === state.dir}">${icon("check", 14, 2.4)}${label}</button>`).join("")}
          </div>
        </div>
        <button class="f-chip" data-hide aria-pressed="false">Hide used up</button>
        <span class="f-count" data-count></span>
      </div>
      <div class="list" data-list>${items.map((i) => `<div class="card ${i.remaining <= 0 ? "used" : ""}" data-k="${i.k}">${cardHTML(i, !!opts.onOpenDoc)}</div>`).join("")}</div>
      <div class="empty" data-empty hidden>Nothing to show with these filters.</div>
      ${freq.length ? `
      <div class="section" data-freq>
        <h2>Dental checkups &amp; frequency limits</h2>
        <div class="tbl">
          <div class="tr2 h"><span>Procedure</span><span>Limit</span><span>Next eligible</span></div>
          ${freq.map((f) => {
            const d = daysUntil(f.nextEligible);
            const when = !f.nextEligible ? "—" : d <= 0 ? `<span class="eligible">Eligible now</span>` : `${fmtDate(f.nextEligible)} <span class="g">· ${d}d</span>`;
            return `<div class="tr2"><span>${esc(f.name)}${f.patient !== "You" ? ` · ${esc(f.patient)}` : ""}<div class="g">${esc(f.group)}</div></span><span>${esc(f.rule)}</span><span>${when}</span></div>`;
          }).join("")}
        </div>
      </div>` : ""}
      <div class="actions">
        <button class="btn" data-ics>${icon("calendar", 14)}Add expiry dates to calendar</button>
        <button class="btn" data-csv>${icon("download", 14)}Export CSV</button>
        ${opts.onRefresh ? `<button class="btn" data-refresh>${icon("refresh", 14)}Refresh</button>` : ""}
      </div>
      <div class="note">Read from the Manulife portal page you're signed in to. Manulife's own records prevail if anything differs.${opts.footer ? " " + esc(opts.footer) : ""}</div>
    </div>`;

    const $ = (s) => container.querySelector(s);
    const list = $("[data-list]");
    const cards = new Map([...list.children].map((el) => [Number(el.dataset.k), el]));

    // Order + filter cards. Animation follows job-hunter's animateItems: cards that stay glide
    // from where they are (mid-flight included) to their new spot, new ones fade up, and ones
    // that leave fade out in place.
    function update(first = false) {
      const [cmp] = SORTS[state.sort];
      const visible = items
        .filter((i) => (state.cat === "All" || i.category === state.cat) && (!state.hideUsed || i.remaining > 0))
        .sort((a, b) => cmp(a, b) * state.dir);
      const show = new Set(visible.map((i) => i.k));
      const motion = !first && !reduceMotion();

      const listBox = list.getBoundingClientRect();
      const before = new Map();
      if (motion) cards.forEach((el, k) => { if (!el.hidden) before.set(k, el.getBoundingClientRect()); });

      // Leavers: a copy stays where the card was and fades out.
      if (motion) {
        before.forEach((a, k) => {
          if (show.has(k)) return;
          const ghost = cards.get(k).cloneNode(true);
          Object.assign(ghost.style, { position: "absolute", margin: 0, left: `${a.left - listBox.left}px`, top: `${a.top - listBox.top}px`,
            width: `${a.width}px`, height: `${a.height}px`, pointerEvents: "none", zIndex: 0 });
          ghost.removeAttribute("data-k");
          list.appendChild(ghost);
          ghost.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.97)" }], { duration: 180, easing: "ease-out", fill: "forwards" })
            .onfinish = () => ghost.remove();
          setTimeout(() => ghost.remove(), 300); // background tabs pause animations; don't let copies pile up
        });
      }

      cards.forEach((el, k) => { el.getAnimations().forEach((a) => a.cancel()); el.hidden = !show.has(k); });
      visible.forEach((i) => list.insertBefore(cards.get(i.k), list.querySelector(":scope > :not([data-k])")));

      $("[data-empty]").hidden = visible.length > 0;
      $("[data-count]").textContent = `${visible.length} benefit${visible.length === 1 ? "" : "s"}`;
      const fq = $("[data-freq]");
      if (fq) fq.hidden = !(state.cat === "All" || state.cat === "Dental");

      if (reduceMotion()) return;
      let n = 0;
      visible.forEach((i, idx) => {
        const el = cards.get(i.k);
        if (first) {
          if (!opts.quiet) el.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }],
            { duration: 380, delay: 60 + Math.min(idx, 8) * 22, easing: EASE, fill: "backwards" });
          return;
        }
        const a = before.get(i.k);
        if (!a) {
          el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
            { duration: 320, delay: 60 + Math.min(n++, 8) * 25, easing: EASE, fill: "backwards" });
          return;
        }
        const b = el.getBoundingClientRect();
        const dx = a.left - b.left, dy = a.top - b.top;
        if (Math.abs(dx) + Math.abs(dy) >= 1) {
          el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 420, easing: EASE });
        }
      });
    }

    // Progress bars grow in after the cards appear.
    requestAnimationFrame(() => setTimeout(() => {
      items.forEach((i) => {
        const pct = i.max > 0 ? Math.max(0, Math.min(100, (i.remaining / i.max) * 100)) : 0;
        cards.get(i.k).querySelector(".fill").style.width = pct.toFixed(1) + "%";
      });
    }, reduceMotion() ? 0 : opts.quiet ? 220 : 120));

    // Numbers count up once the tiles have risen in.
    setTimeout(() => {
      animateNumber($("[data-total]"), "total", totalLeft, money);
      animateNumber($("[data-exp]"), "exp", expiring.length);
      animateNumber($("[data-used]"), "used", usedUp);
    }, reduceMotion() ? 0 : opts.quiet ? 160 : 60);

    segmented($("[data-cats]"), (v) => { state.cat = v; update(); });
    // Sort dropdown: open/close, pick, keyboard (↑/↓ to move, Enter to pick, Esc to close).
    const dd = $("[data-sort]");
    const ddBtn = dd.querySelector(".dd-btn");
    const ddLabel = dd.querySelector(".dd-label");
    const ddOpts = [...dd.querySelectorAll(".dd-opt")];
    const setOpen = (open, focusBtn) => {
      dd.classList.toggle("open", open);
      ddBtn.setAttribute("aria-expanded", String(open));
      if (open) (ddOpts.find((o) => o.getAttribute("aria-selected") === "true") || ddOpts[0]).focus({ preventScroll: true });
      else if (focusBtn) ddBtn.focus({ preventScroll: true });
    };
    ddBtn.addEventListener("click", () => setOpen(!dd.classList.contains("open")));
    ddOpts.forEach((o) => o.addEventListener("click", () => {
      const [k, d] = o.dataset.v.split(":");
      const changed = k !== state.sort || Number(d) !== state.dir;
      ddOpts.forEach((x) => x.setAttribute("aria-selected", String(x === o)));
      setOpen(false, true);
      if (!changed) return;
      state.sort = k; state.dir = Number(d);
      ddLabel.textContent = o.textContent;
      ddLabel.classList.remove("swap"); void ddLabel.offsetWidth; ddLabel.classList.add("swap");
      update();
    }));
    dd.addEventListener("keydown", (e) => {
      if (!dd.classList.contains("open")) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setOpen(true); }
        return;
      }
      const i = ddOpts.indexOf(container.getRootNode().activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        ddOpts[(i + (e.key === "ArrowDown" ? 1 : -1) + ddOpts.length) % ddOpts.length].focus();
      } else if (e.key === "Escape") { e.stopPropagation(); setOpen(false, true); }
      else if (e.key === "Tab") setOpen(false);
    });
    // Click anywhere else closes it (listen on the shadow root or document, whichever holds us).
    container._mlbAbort?.abort(); // drop the listener from a previous render (e.g. Refresh)
    container._mlbAbort = new AbortController();
    container.getRootNode().addEventListener("pointerdown", (e) => {
      if (dd.classList.contains("open") && !e.composedPath().includes(dd)) setOpen(false);
    }, { signal: container._mlbAbort.signal });
    $("[data-hide]").addEventListener("click", (e) => {
      state.hideUsed = !state.hideUsed;
      e.currentTarget.classList.toggle("on", state.hideUsed);
      e.currentTarget.setAttribute("aria-pressed", String(state.hideUsed));
      update();
    });

    $("[data-copy]")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const ok = await copyText(expiringText(items, result.asOf));
      btn.classList.toggle("ok", ok);
      btn.innerHTML = ok ? `<span class="ck">${icon("check", 11, 3)}</span>Copied to clipboard` : "Copy failed";
      clearTimeout(btn._t);
      btn._t = setTimeout(() => { btn.classList.remove("ok"); btn.innerHTML = `${icon("copy", 15, 2)}<span>Copy ${expiring.length} expiring soon</span>`; }, 1800);
    });
    // Plan documents: the host (content script) clicks the portal's own link, which requests a
    // fresh one-time sign-in token and opens the PDF. Returns false if no such link is on the page.
    if (opts.onOpenDoc) {
      container.querySelectorAll("[data-doc]").forEach((b) => b.addEventListener("click", (e) => {
        e.preventDefault();
        const ok = opts.onOpenDoc(b.dataset.doc);
        const label = b.querySelector("[data-doc-label]");
        if (!label) return;
        clearTimeout(b._t);
        label.classList.toggle("err", !ok);
        label.textContent = ok ? "Opening…" : "Open the portal Home page first";
        b._t = setTimeout(() => { label.classList.remove("err"); label.textContent = DOCS[b.dataset.doc].label; }, 2500);
      }));
    }

    $("[data-ics]").addEventListener("click", () => download("manulife-expiry.ics", makeICS(items), "text/calendar"));
    $("[data-csv]").addEventListener("click", () => {
      const rows = [["Category", "Patient", "Benefit", "Unit", "Remaining", "Maximum", "Used", "Period", "Start", "End", "Services"],
        ...items.map((i) => [i.category, i.patient, i.name, i.unit, i.remaining, i.max, i.used, i.period || "", i.start || "", i.end || "", (i.services || []).join("; ")])];
      download("manulife-balances.csv", rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n"), "text/csv");
    });
    opts.onRefresh && $("[data-refresh]").addEventListener("click", opts.onRefresh);

    update(true);
  };
})();

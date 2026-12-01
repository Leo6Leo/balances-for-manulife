// Adds a floating "My Balances" button to the Manulife member portal, opens a panel with
// the dashboard, answers the toolbar popup, and caches the latest parsed snapshot
// (balances only — never tokens) so the popup works when the portal isn't open.
(function () {
  if (window.top !== window || document.getElementById("mlb-host")) return;

  // Smooth ease-out everywhere: settles without overshooting or bouncing back.
  const SPRING = "cubic-bezier(.32,.72,0,1)";
  const EASE = "cubic-bezier(.32,.72,0,1)";

  const host = document.createElement("div");
  host.id = "mlb-host";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>
      :host { all:initial; }
      .fab { all:unset; position:fixed; right:24px; bottom:24px; z-index:2147483646; box-sizing:border-box;
             display:flex; align-items:center; gap:10px; height:48px; padding:0 18px 0 16px; border-radius:99px; cursor:pointer;
             font:600 14px -apple-system,BlinkMacSystemFont,system-ui,sans-serif; letter-spacing:-.01em; color:#fff;
             background:#1d1d1f; box-shadow:0 10px 30px rgba(0,0,0,.28), 0 2px 6px rgba(0,0,0,.18), inset 0 0 0 1px rgba(255,255,255,.08);
             animation:fabIn .5s ${EASE} .3s both; transition:transform .2s ${EASE}, opacity .3s, box-shadow .3s; }
      .fab:hover { transform:translateY(-2px); box-shadow:0 14px 38px rgba(0,0,0,.32), 0 3px 8px rgba(0,0,0,.2), inset 0 0 0 1px rgba(255,255,255,.1); }
      .fab:active { transform:scale(.97); }
      .fab svg { flex:none; }
      /* Red count of benefits expiring soon with money left; hidden when there are none. */
      .fab .badge { display:none; min-width:22px; height:22px; padding:0 7px; box-sizing:border-box; border-radius:99px;
                    background:#ff3b30; color:#fff; font-size:12px; font-weight:700; line-height:22px; text-align:center;
                    font-variant-numeric:tabular-nums; margin-right:-6px; }
      .fab .badge.on { display:inline-block; }
      /* Soft glow ring that ripples out twice to draw the eye (no bounce). */
      .fab::after { content:""; position:absolute; inset:0; border-radius:inherit; pointer-events:none;
                    box-shadow:0 0 0 0 rgba(255,59,48,.45); opacity:0; }
      .fab.nudge::after { animation:ring 1.6s ease-out 2; }
      @keyframes ring { 0% { opacity:1; box-shadow:0 0 0 0 rgba(255,59,48,.45); } 100% { opacity:0; box-shadow:0 0 0 14px rgba(255,59,48,0); } }
      .open .fab { opacity:0; transform:translateY(6px); pointer-events:none; transition:opacity .2s ease-out, transform .2s ease-out; }
      @keyframes fabIn { from { opacity:0; transform:translateY(16px) scale(.9); } }

      /* Simple drawer: slides in from the right edge and back out. iOS-style ease-out on the way
         in (quick start, long soft landing, no bounce); a slightly quicker ease-in-out on the way out. */
      .scrim { position:fixed; inset:0; z-index:2147483646; background:rgba(0,0,0,.12); opacity:0; pointer-events:none;
               transition:opacity .3s ease; }
      .open .scrim { opacity:1; pointer-events:auto; transition:opacity .4s ease; }
      .panel { position:fixed; top:10px; right:10px; bottom:10px; z-index:2147483647; width:min(500px, calc(100vw - 20px));
               overflow:auto; border-radius:20px; background:#f5f5f7; box-shadow:0 24px 80px rgba(0,0,0,.28);
               overscroll-behavior:contain; visibility:hidden; transform:translateX(calc(100% + 24px));
               transition:transform .32s cubic-bezier(.4,0,.6,1), visibility 0s linear .32s; }
      .open .panel { visibility:visible; transform:none; transition:transform .5s ${EASE}, visibility 0s; }
      @media (prefers-color-scheme: dark) { .panel { background:#000; box-shadow:0 24px 80px rgba(0,0,0,.6), 0 0 0 1px rgba(255,255,255,.08); } }
      .inner { padding:20px 18px 24px; }
      .close { all:unset; position:sticky; top:12px; float:right; margin:12px 12px 0 0; width:28px; height:28px; border-radius:50%;
               display:grid; place-items:center; cursor:pointer; color:#6e6e73; background:rgba(118,118,128,.12);
               font:600 13px -apple-system,system-ui,sans-serif; z-index:2; transition:transform .25s ${SPRING}, background .2s; }
      .close:hover { transform:scale(1.1); background:rgba(118,118,128,.2); }
      .close:active { transform:scale(.9); }
      @media (prefers-reduced-motion: reduce) { * { animation:none !important; transition:none !important; } }
    </style>
    <div class="wrap">
      <button class="fab" title="Show my coverage & balances"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>My Balances<span class="badge" aria-hidden="true"></span></button>
      <div class="scrim"></div>
      <div class="panel" role="dialog" aria-label="Coverage & Balances"><button class="close" aria-label="Close"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button><div class="inner"></div></div>
    </div>`;
  document.documentElement.appendChild(host);

  const wrap = root.querySelector(".wrap");
  const inner = root.querySelector(".inner");
  const fabEl = root.querySelector(".fab");
  const badge = root.querySelector(".badge");
  let nudged = false;

  function save(result) {
    if (result.ok && chrome?.storage?.local) chrome.storage.local.set({ snapshot: result }).catch(() => {});
  }

  // Badge = number of benefits expiring within 60 days that still have money left.
  function flagExpiring(result) {
    if (!result.ok) return;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const n = result.items.filter((i) => {
      if (!i.end || i.remaining <= 0) return false;
      const [y, m, d] = i.end.split("-").map(Number);
      const days = (new Date(y, m - 1, d) - today) / 86400000;
      return days >= 0 && days <= 60;
    }).length;
    badge.textContent = n;
    badge.classList.toggle("on", n > 0);
    fabEl.title = n ? `${n} benefit${n === 1 ? "" : "s"} expiring within 60 days — show my coverage & balances` : "Show my coverage & balances";
    // Once per page load, a soft ring draws the eye when something is about to expire.
    if (n && !nudged && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      nudged = true;
      setTimeout(() => fabEl.classList.add("nudge"), 900);
      fabEl.addEventListener("animationend", (e) => { if (e.animationName === "ring") fabEl.classList.remove("nudge"); });
    }
  }

  // Plan PDFs sit behind a one-time sign-in token the portal requests when its own link is
  // clicked, so a saved URL can't work. Click the portal's link instead, while we still have
  // the user's click (so Chrome lets the portal open the new tab).
  const DOC_LINKS = {
    booklet: /benefits booklet/i,
    rc: /reasonable and customary limits/i,
  };
  function openPortalDoc(kind) {
    const re = DOC_LINKS[kind];
    const links = [...document.querySelectorAll("a, button")].filter((el) => re.test(el.textContent) && el.textContent.trim().length < 80);
    const link = links.find((el) => el.offsetWidth || el.offsetHeight) || links[0];
    if (!link) return false;
    // Cancel the anchor's own href navigation; the portal's click handler still runs and opens the doc.
    const cancel = (e) => { if (e.target === link || link.contains(e.target)) e.preventDefault(); };
    document.addEventListener("click", cancel, { capture: true, once: true });
    link.click();
    return true;
  }

  const fab = root.querySelector(".fab");
  const panel = root.querySelector(".panel");

  function render(opts = {}) {
    const result = MLB.extract();
    save(result);
    flagExpiring(result);
    MLB.render(inner, result, { onRefresh: () => render(), onOpenDoc: openPortalDoc, ...opts });
  }

  // Open/close is just a CSS class: the drawer slides in from the right and back out.
  function show() {
    if (wrap.classList.contains("open")) return render();
    render({ quiet: true }); // contents are already in place as the drawer slides in
    fab.style.animation = "none"; // its one-time entrance must not replay later
    panel.scrollTop = 0;
    wrap.classList.add("open");
  }
  const hide = () => wrap.classList.remove("open");

  fab.addEventListener("click", show);
  root.querySelector(".close").addEventListener("click", hide);
  root.querySelector(".scrim").addEventListener("click", hide);
  document.addEventListener("keydown", (e) => e.key === "Escape" && hide());

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg?.type === "mlb:extract") {
      const result = MLB.extract();
      save(result);
      reply(result);
    } else if (msg?.type === "mlb:open") {
      show();
      reply({ ok: true });
    }
  });

  // The portal is a SPA that fills its store after load; snapshot once data shows up.
  let tries = 0;
  const timer = setInterval(() => {
    const r = MLB.extract();
    if (r.ok || ++tries > 30) { clearInterval(timer); save(r); flagExpiring(r); }
  }, 2000);
})();

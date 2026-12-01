// Toolbar popup: ask the Manulife tab for live data; otherwise fall back to the last snapshot.
const app = document.getElementById("app");
const PORTAL = "https://portal.manulife.ca/gb/member-portal/secured/member/home";

async function load() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let live = null;
  if (tab?.id) {
    try { live = await chrome.tabs.sendMessage(tab.id, { type: "mlb:extract" }); } catch { /* not the portal tab */ }
  }
  if (live?.ok) return MLB.render(app, live, { onRefresh: load });

  const { snapshot } = await chrome.storage.local.get("snapshot");
  if (snapshot?.ok) {
    const when = new Date(snapshot.syncedAt).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" });
    return MLB.render(app, snapshot, { footer: `Saved snapshot from ${when}. Open the portal to refresh.` });
  }

  MLB.render(app, { ok: false, reason: live?.reason || "No data yet. Sign in to the Manulife member portal and open the Home page." });
  const a = document.createElement("a");
  a.href = PORTAL; a.target = "_blank"; a.textContent = "Open Manulife portal →";
  a.className = "open-link";
  app.appendChild(a);
}

load();

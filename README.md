# Balances for Manulife

A small Chrome extension that shows all your Manulife group benefits — **coverage, remaining balances and when each one expires** — in one clean panel, so you never lose unused benefits at the end of the year.

> Unofficial. Not affiliated with, endorsed by, or supported by Manulife.

<p align="center">
  <img src="docs/screenshots/panel-light.png" alt="Coverage & Balances panel in light mode" width="380">
  &nbsp;&nbsp;
  <img src="docs/screenshots/panel-dark.png" alt="Coverage & Balances panel in dark mode" width="380">
</p>

<p align="center"><sub>Screenshots use made-up sample data.</sub></p>

## Features

- **Everything in one view** — Health, Dental and Vision limits with remaining amount, maximum and a progress bar.
- **Expiry at a glance** — "Expires in 30 days" badges, colour-coded (red ≤ 30 days, orange ≤ 90 days).
- **Copy what's expiring** — one click copies a plain-text list of benefits expiring within 60 days that still have money left.
- **Sort & filter** — by category; sort by expiry, remaining, used or name; hide fully used benefits.
- **Dental checkups** — frequency limits (exams, cleanings, x-rays) and when you're next eligible.
- **Plan documents in one click** — buttons at the top of the panel open your benefits booklet or the reasonable & customary limits PDF (also linked from Health and Vision cards).
- **Calendar export** — download an `.ics` file with each expiry date and a 2-week reminder.
- **CSV export**, light/dark mode, and smooth animations (respects "reduce motion").
- Works from the toolbar popup too, using the last snapshot when the portal isn't open.

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/button.png" alt="My Balances button with a red badge" width="300"><br>
      <sub>A <b>My Balances</b> button on the portal; the red badge counts benefits expiring soon.</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/sort-menu.png" alt="Sort menu" width="300"><br>
      <sub>Filter by category and sort by expiry, remaining, used or name.</sub>
    </td>
  </tr>
</table>

## Setup (2 minutes)

1. **Download** this repo: click the green **Code** button → **Download ZIP**, then unzip it.
   (Or: `git clone https://github.com/Leo6Leo/balances-for-manulife.git`)
2. Open **`chrome://extensions`** in Chrome.
3. Turn on **Developer mode** (top-right switch).
4. Click **Load unpacked** and select the unzipped folder (the one containing `manifest.json`).
5. Sign in to the [Manulife member portal](https://portal.manulife.ca/gb/member-portal/secured/member/home) and open the **Home** page.
6. Click **My Balances** in the bottom-right corner — or the extension icon in the toolbar.

**Updating:** download the new version, replace the folder, then click the ↻ reload icon on the extension in `chrome://extensions` and refresh the portal page.

Works in any Chromium browser that supports unpacked extensions (Chrome, Edge, Brave, Arc).

## Privacy

- **Nothing leaves your browser.** The extension makes no network requests of its own.
- It reads the coverage data the portal has *already loaded* into the page (`sessionStorage`), so it never sees or uses your password or login tokens.
- Only the parsed balance summary is kept in `chrome.storage.local` (on your computer) so the popup can show it later. Remove the extension to delete it.
- The only permission requested is `storage`; the content script runs only on `portal.manulife.ca/gb/member-portal/*`.

## How it works

The member portal is a single-page app that keeps its state in a redux-persist store at `sessionStorage["persist:root"]`. The extension parses:

| Store path | Used for |
| --- | --- |
| `benefits.memberBalances.data.health` / `vision` | Limits: remaining, maximum, period start/end |
| `benefits.memberBalances.data.dental` | Dollar maximums and checkup frequency rules |
| `benefits.hcsaWellnessBalances` | Spending accounts, if your plan has them |
| `aemContent.memberExperience.data` | The portal's own human-readable service names |

A few rules worth knowing:

- **Calendar-year limits** expire on the period end date (usually Dec 31).
- **Rolling limits** (e.g. vision "24 consecutive months") are look-back windows, not expiries: each claim frees up again N months after it was made, so they're shown as such rather than "expires today".
- Per-visit "reasonable & customary" rules without a balance are skipped.
- **Plan documents** are behind a one-time sign-in token that the portal creates when you click its own link, so a saved URL can't work. The document buttons click the portal's link for you (from the Home page), and the portal opens the PDF in a new tab. They're shown in the panel on the portal, not in the toolbar popup.

The portal is not a public API, so a portal update may change this structure. If the panel says no data was found, please open an issue.

## Project layout

```
manifest.json   Extension manifest (MV3)
parser.js       Reads and normalizes the portal store → MLB.extract()
render.js       Dashboard UI shared by the panel and popup → MLB.render()
content.js      Floating button + slide-in panel on the portal
popup.html/js   Toolbar popup (live data, or last saved snapshot)
test/           Local test page with made-up sample data
docs/           README screenshots
```

## Development

No build step — plain JavaScript. To work on the UI without signing in:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000/test/> — it loads the extension scripts against made-up sample data.

To recreate the README screenshots, open `test/index.html?shot=panel` (or `sort`, `button`); this opens the panel in its settled state, ready to capture.

## License

[MIT](LICENSE)

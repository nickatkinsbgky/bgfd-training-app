# EMS Recertification Tracker — Progress Snapshot

Saved: 2026-12-14

Repo: `nickatkinsbgky/bgfd-training-app`  
Live page: https://nickatkinsbgky.github.io/bgfd-training-app/ems-recert.html

## Current behavior

- Main page is the personnel search/select landing.
- **Open record** opens the person’s full record on its own page.
- Top-bar buttons open their own full pages:
  - View full roster
  - Department averages
  - Training focus
  - Race to Recertify
- Each of those pages has a **Back to EMS Tracker** button that returns to the main personnel list.
- Header “Find personnel” also returns to the main page.

## Top bar layout (left to right)

Save · Upload to site · Load site data · token · Save token · View full roster · Department averages · Training focus · Race to Recertify

## Key files

- `ems-recert.html` — page structure, top bar, views
- `ems-recert.js` — self-contained tracker logic (no remote fetch/eval)
- `ems-recert-data.js` — seed personnel and class data
- `ems-bracket.js` — Race to Recertify view
- `ems-sync.js` — GitHub token / upload / load site data
- `ems-pdf.js` — printable PDF export

## Notes for later

- Script is self-contained. Do not reintroduce the old fetch+eval loader.
- Person-view navigation buttons (Full roster / Department averages / Training focus) were removed from the person page. Their handlers in JS are null-guarded so a missing element does not crash startup.
- If buttons or data stop working, check the browser console for a null `.onclick` on a missing element and guard it.
- Cache-buster on `ems-recert.js` must be bumped in the HTML after JS changes so GitHub Pages serves the new file.

## Data import notes

- Never copy middle names into the tracker. Use "Last, First" only.
- Former employees kept off the roster by last name on CSV import: Carlson, Thomas, Tutor, Watt.
- Parsley, William records were migrated to Parsley, Dane (same person).
- Stine, Cameron manual entries were preserved.

## Permanently removed (never re-add)

These people were removed from the roster on 2026-12-14 and must never be brought back in (seed, local storage, or CSV import):

- Alexander, Mike
- Atkins, Ronnie
- Ballance, John
- Chambers, Brian
- Cornwell, Michael
- Fulton, Bryan
- Harlan, Brian
- Highbaugh, Daniel
- Pardue, Shannon
- Sanborn, Bob
- Webster, Michael

They are filtered in `ems-recert.js` via `EXCLUDE_NAMES` on seed load, local data load, and CSV import.

## 2026-12-14 YTD hours replacement

- Replaced all training class records with the 2025 YTD EMS hours report.
- Personnel list (name, KEMSIS ID, certification level, expiration date) left unchanged except for the permanent removals above.
- Each CSV row is a separate class record (date = Actual Start Date, hours = Training Completed Hours).
- Category mapping: Airway, Cardiovascular, Medical, Operations, Trauma, PAHT, SVAT. CPR/AED hours mapped to Cardiovascular (same as the tracker).
- Rows with blank or zero hours skipped. 2,960 classes loaded. 176 people remain on the roster.

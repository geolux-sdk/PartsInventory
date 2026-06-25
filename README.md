# PartsInventory

Google Sheets + Apps Script based electronic parts catalog for development parts lookup.

## Purpose

This project redesigns the previous Python + SQLite based `myInventory` approach as `PartsInventory`.

The first goal is not exact inbound/outbound stock accounting. It is a search-first tool for:

- Finding electronic parts quickly.
- Checking part storage locations.
- Finding candidate parts during development.
- Checking which PCB or project used a part.
- Checking which parts are used by a PCB or project.
- Managing approximate stock state.

The Google Spreadsheet file should be named `PartsInventory`.

## Files

- `Code.gs`: Apps Script server code, menu, setup, search, add, update, and link functions.
- `Index.html`: Google Sheet sidebar UI.
- `schema.md`: Sheet structure and column definitions.
- `README.md`: Setup and usage guide.

## Setup

1. Create a Google Spreadsheet named `PartsInventory`.
2. Open `Extensions` > `Apps Script`.
3. Create or replace these Apps Script files:
   - `Code.gs`
   - `Index.html`
4. Copy the local file contents into the matching Apps Script files.
5. Save the Apps Script project.

## Initial Sheet Creation

Run `setupPartsInventory()` once from Apps Script, or reload the spreadsheet and use:

`PartsInventory` > `초기 설정`

This creates these sheets and writes the first-row headers:

- `Parts`
- `PCB`
- `PartPCB`
- `Category`
- `StockCheck`

Use `Parts`, not `Inventory`. `Parts` is a part master/search catalog, not a strict inventory ledger.

## Sidebar

Reload the spreadsheet after saving `Code.gs`, then use:

`PartsInventory` > `사이드바 열기`

The first sidebar version supports:

- Part search
- Part add
- Full part update (all Parts columns)
- PCB search
- PCB add
- PCB update
- Part-PCB link add (with duplicate-link check)
- Stock check/correction history

Search results are limited to the first 50 matches. When the keyword is empty,
the 50 most recently updated rows are shown instead of the whole sheet.

## Web App (optional)

The same `Index.html` can also be served as a standalone Web App, in addition
to the sidebar. The script stays a Google Sheet bound Apps Script project; the
Web App and the sidebar share the same code and `google.script.run` calls.

`Code.gs` provides the Web App entry point:

```js
function doGet(e) {
  return HtmlService
    .createHtmlOutputFromFile('Index')
    .setTitle(APP_NAME)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
```

To deploy:

1. In Apps Script, open `배포` (Deploy) > `새 배포` (New deployment).
2. Click the gear icon and choose `웹 앱` (Web app).
3. Set:
   - `설명` (Description): `PartsInventory`
   - `실행 계정` (Execute as): `나` (Me)
   - `액세스 권한` (Who has access): `나만` (Only myself) — or wider if needed.
4. Click `배포` and authorize when prompted.
5. Open the resulting Web App URL.

The Web App opens the same UI as the sidebar (part/PCB search, add, update,
link, stock check). After editing `Code.gs` or `Index.html`, create a new
deployment version (or `배포 관리` > edit > new version) so the Web App serves
the updated files.

Note: the sidebar (`PartsInventory` > `사이드바 열기`) keeps working exactly as
before; the Web App is an additional access method, not a replacement.

## search_text

`search_text` in `Parts`, `PCB`, and `PartPCB` is an auto-generated column.
It is built and refreshed by Apps Script from the other columns, and users
should never type into it directly.

If `search_text` looks wrong or out of date (for example after editing cells
manually in the sheet), rebuild it from the menu:

`PartsInventory` > `search_text 재생성`

This runs `refreshAllSearchText()` and regenerates `search_text` for all rows in
`Parts`, `PCB`, and `PartPCB`.

When a part name changes, the denormalized `part_name` in `PartPCB` is updated
automatically. When a project name or PCB name changes, the denormalized
`project_name` / `pcb_name` in `PartPCB` are updated automatically.

## Location Format

`Parts.location` uses a `box_number-zipperbag_letter` format, such as:

- `1-A`
- `1-B`
- `2-C`
- `10-D`

PartsInventory does not manage the exact position inside a zipper bag. Parts
inside the same zipper bag are checked visually by the user.

Because `location` is part of `search_text`, location search works directly:

- Searching `1-A` returns the parts in zipper bag `1-A`.
- Searching `1-` shows parts whose location starts with `1-` (box `1`) first.

## Updating the Sidebar (Cache / Refresh)

After editing `Index.html` in Apps Script, an already-open sidebar may keep
serving the previous HTML/JavaScript. The sidebar does not auto-refresh when you
save the script. After any edit, always re-test in this order:

1. Save both `Code.gs` and `Index.html` in Apps Script.
2. Go back to the Google Sheet tab.
3. Refresh the browser (reload the spreadsheet page).
4. `PartsInventory` > `사이드바 열기`.
5. Run the part-add test below.

## Sidebar Test Procedure

Use this procedure to confirm the sidebar JavaScript and the server round-trip
both work:

- `PartsInventory` > `사이드바 열기`.
- In `새 부품 추가`, enter only the part name `TEST_SIDE_ADD`.
- Enter location `1-A`.
- Click `부품 추가`.
  - `status` must first show `부품 추가 버튼 클릭됨`.
  - Then `처리 중... (addPart)`, then `부품을 추가했습니다. (P00000x)`.
- The `Parts` sheet must contain a new `TEST_SIDE_ADD` row.
- In Apps Script > `실행 기록` (Executions), an `addPart` execution must appear.

The page registers a `window.onerror` handler, so any client-side JavaScript
error (or a failed server call) is shown directly in the `status` box with its
message and line number instead of failing silently. If the sidebar ever stops
responding after an edit, it is usually serving cached HTML — repeat the refresh
steps above.

## Current Scope

SQLite DB migration is intentionally not implemented yet. Start with a blank Google Sheet and verify the basic workflow first.

Inbound and outbound ledger sheets are also not implemented yet. They can be added later for A-level parts if exact stock accounting becomes necessary.

## Next Steps

1. Paste `Code.gs` and `Index.html` into Apps Script.
2. Run `setupPartsInventory()`.
3. Add several parts and PCBs from the sidebar.
4. Link parts to PCBs through `PartPCB`.
5. Search by part, PCB, project, location, package, value, and memo.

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

> **Note:** The `Category` sheet is **not used** by the application. It is created
> by `setupPartsInventory()` for legacy/reserved purposes only. Categories are
> stored as free-text in the `Parts` columns (`category_large` / `category_medium`
> / `category_small`), and the category search dropdowns are built by aggregating
> the category combinations actually used by active parts (`getCategoryTree()`),
> not from the `Category` sheet. Nothing reads from or writes to `Category`.

## Sidebar

Reload the spreadsheet after saving `Code.gs`, then use:

`PartsInventory` > `사이드바 열기`

Search results are limited to the first 50 matches. When the keyword is empty,
the 50 most recently updated rows are shown instead of the whole sheet.

## User Interface (Tabs)

The same `Index.html` is used by both the Sidebar and the Web App, with a
responsive layout: a single column in the narrow sidebar, and a wider,
multi-column layout in the Web App. The UI is organized into five tabs, with
`빠른 검색` (Quick search) open by default.

### 빠른 검색 (Quick search)

The main screen. Enter a keyword (part name, location, value, package,
manufacturer, interface, ...) and search; `초기화` clears the field and results.
Results are shown as **cards**, each with:

- `part_id`, `part_name`
- location, quantity_level, quantity + unit
- category (large / medium / small)
- manufacturer, package, interface
- spec, memo
- datasheet_url / purchase_url as links
- the list of PCBs that use the part

Each card has three buttons:

- `수정` — opens the `부품 수정` tab with the part's data pre-filled.
- `재고확인` — opens the `재고 확인` tab pre-filled with part_id, part_name,
  current quantity, current quantity state, and location.
- `PCB연결` — opens the `PCB/프로젝트` tab with the link form's part_id filled.

### 부품 추가 (Add part)

A form split into basic info (name, alias, track_level, quantity,
quantity_level, unit, location, category, manufacturer, package, spec, memo)
and a collapsible `상세 정보` section (mounting_type, value, voltage, current,
power, tolerance, interface, datasheet_url, purchase_url, supplier, price,
description). On success the new `part_id` is shown in the status bar, the form
is reset, and the new id is placed in the quick-search box for immediate lookup.

### 부품 수정 (Edit part)

Normally filled from a quick-search card's `수정` button. Every Parts column is
editable; blank fields keep their existing values (only `part_id` is required).
`search_text` regeneration and the `PartPCB` denormalized `part_name` sync are
handled by the existing `Code.gs` logic.

### PCB/프로젝트 (PCB / project)

Contains PCB search (card results), PCB add, PCB edit, and the Part-PCB link
form. PCB cards show `pcb_id`, project_name, pcb_name, pcb_version, manufacturer,
purpose, memo, and the list of parts used, with two buttons:

- `수정` — fills the PCB edit form.
- `부품연결` — fills the link form's pcb_id.

Adding a link reports the created `link_id` in the status bar (duplicate
links are rejected by the server).

### 재고 확인 (Stock check)

Records a `StockCheck` entry. Usually filled from a quick-search card's
`재고확인` button. Shows the current quantity/state for reference and records the
new quantity, new quantity state, location, reason, checker, and memo. Saving
uses the existing `updateStockCheck()` server function, which appends a
`StockCheck` row and updates the part's quantity, quantity_level, location, and
last_checked_at.

Both the Sidebar and the Web App use this same tabbed UI.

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

## Categories

Categories are free-text fields on each part (`category_large` / `category_medium`
/ `category_small`); there is no category master list (see the note under
"Initial Sheet Creation" about the unused `Category` sheet). The category search
dropdowns are built from the combinations actually used by active parts.

To keep every part findable by category (parts with blank categories can only be
found by slow full-text search), blank categories are filled with defaults on
save:

- `category_large` → `부품`
- `category_medium` → `기타`
- `category_small` → `기타`

Each field defaults independently, and the defaults are applied on add, edit, and
the category-only edit. For parts that already had blank categories before this
behavior existed, run the one-time backfill from the menu:

`PartsInventory` > `빈 분류 기본값 채우기`

This runs `backfillCategoryDefaults()`, which fills blank category fields on all
existing `Parts` rows (active or not) and regenerates their `search_text`.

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

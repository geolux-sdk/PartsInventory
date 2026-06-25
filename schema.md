# PartsInventory Schema

## Project Purpose

PartsInventory is a Google Sheets + Apps Script based electronic parts catalog.
It replaces the previous Python + SQLite based myInventory direction with a lighter search-first workflow.

The primary goal is not exact inbound/outbound stock accounting. The first goal is to quickly answer these questions:

- Which electronic part do I have?
- Where is the part stored?
- Which candidate parts can be used during development?
- Which PCB or project used a specific part?
- Which parts were used by a specific PCB or project?
- What is the approximate stock state?

The spreadsheet file is named `PartsInventory`.

## Sheets

The spreadsheet uses these tabs:

- `Parts`: Part master and searchable catalog. This is not an exact inventory ledger.
- `PCB`: PCB and project master.
- `PartPCB`: Many-to-many link between parts and PCBs.
- `Category`: Category reference table.
- `StockCheck`: Stock inspection, confirmation, and correction history.

`Inventory` is intentionally not used. Use `Parts`.

## Parts

| Column | Description |
| --- | --- |
| `part_id` | Auto-generated part ID such as `P000001`. |
| `part_name` | Main part name. |
| `part_alias` | Search aliases, alternate names, or local nicknames. |
| `track_level` | Management level. |
| `quantity` | Approximate quantity when known. |
| `quantity_level` | Approximate stock state. |
| `unit` | Unit. Default is `pcs`. |
| `location` | Storage location. Default format is `box_number-zipperbag_letter`, such as `1-A`. |
| `category_large` | Large category. |
| `category_medium` | Medium category. |
| `category_small` | Small category. |
| `manufacturer` | Manufacturer. |
| `mounting_type` | Mounting type such as SMD, THT, module, cable, or mechanical. |
| `package` | Package, case, or practical footprint text such as DIP-8, SOIC-8, 0805, SOT-23, TO-220. |
| `value` | Electrical value such as resistance, capacitance, inductance, frequency, or part rating. |
| `spec` | Key specification text. |
| `voltage` | Voltage rating or operating voltage. |
| `current` | Current rating or operating current. |
| `power` | Power rating. |
| `tolerance` | Tolerance. |
| `interface` | Interface such as I2C, SPI, UART, CAN, USB, GPIO, analog, or power. |
| `datasheet_url` | Datasheet URL. |
| `purchase_url` | Purchase URL. |
| `supplier` | Supplier or shop. |
| `price` | Reference price. |
| `description` | Human-readable description. |
| `memo` | Free memo. |
| `last_checked_at` | Last stock check date/time. |
| `created_at` | Created date/time. |
| `updated_at` | Last updated date/time. |
| `active` | Active row flag. Default is `TRUE`; `FALSE` rows are excluded from default search. |
| `search_text` | Auto-generated normalized search text. Users should not edit this column directly. |

## PCB

| Column | Description |
| --- | --- |
| `pcb_id` | Auto-generated PCB ID such as `PCB000001`. |
| `project_name` | Project name. |
| `pcb_name` | PCB name. |
| `pcb_version` | PCB version or revision. |
| `pcb_date` | PCB manufacture, design, or release date. |
| `manufacturer` | PCB manufacturer or assembly vendor. |
| `purpose` | Purpose of the board. |
| `description` | Human-readable description. |
| `memo` | Free memo. |
| `created_at` | Created date/time. |
| `updated_at` | Last updated date/time. |
| `active` | Active row flag. Default is `TRUE`; `FALSE` rows are excluded from default search. |
| `search_text` | Auto-generated normalized search text. Users should not edit this column directly. |

## PartPCB

| Column | Description |
| --- | --- |
| `link_id` | Auto-generated link ID such as `L000001`. |
| `part_id` | Reference to `Parts.part_id`. |
| `part_name` | Denormalized part name for easier search and reading. The source ID is `part_id`. |
| `pcb_id` | Reference to `PCB.pcb_id`. |
| `project_name` | Denormalized project name for easier search and reading. The source ID is `pcb_id`. |
| `pcb_name` | Denormalized PCB name for easier search and reading. The source ID is `pcb_id`. |
| `refdes` | Reference designators such as `R1`, `C3`, or `U2`. |
| `used_qty` | Quantity used on the PCB. |
| `memo` | Free memo. |
| `created_at` | Created date/time. |
| `updated_at` | Last updated date/time. |
| `active` | Active row flag. Default is `TRUE`; `FALSE` rows are excluded from default search. |
| `search_text` | Auto-generated normalized search text. Users should not edit this column directly. |

Parts and PCBs are many-to-many. Do not add a PCB column to `Parts`; always use `PartPCB`.

`search_text` in `Parts`, `PCB`, and `PartPCB` is generated and updated by Apps Script.
Users should not type into `search_text` directly.

## Fixed Values

### track_level

- `A`: Important parts, accurate tracking preferred
- `B`: Normal parts, approximate tracking
- `C`: Consumables, status-focused tracking

### quantity_level

- `없음`
- `소량`
- `보통`
- `충분`
- `미확인`

## Location Naming Recommendation

Location uses the current `box_number-zipperbag_letter` format by default.

Examples:

- `1-A`
- `1-B`
- `2-C`
- `10-D`

PartsInventory does not manage the exact position inside a zipper bag.
Parts inside the same zipper bag are checked visually by the user.

`Parts.location` is included in `search_text`, so location search should work directly.
For example, searching `1-A` returns parts in zipper bag `1-A`, and searching `1-` returns parts in box `1`.

## Category

| Column | Description |
| --- | --- |
| `category_large` | Large category. |
| `category_medium` | Medium category. |
| `category_small` | Small category. |
| `description` | Category description. |
| `active` | Active row flag. |

## StockCheck

| Column | Description |
| --- | --- |
| `check_id` | Auto-generated stock check ID such as `CHK000001`. |
| `part_id` | Reference to `Parts.part_id`. |
| `part_name` | Part name at check time. |
| `old_quantity` | Quantity before correction. |
| `new_quantity` | Quantity after correction. |
| `old_quantity_level` | Quantity state before correction. |
| `new_quantity_level` | Quantity state after correction. |
| `location` | Location at check time or corrected location. |
| `reason` | Reason for check or correction. |
| `checked_by` | Optional checker name. This is not required when only one or two users manage the sheet. |
| `checked_at` | Check date/time. |
| `memo` | Free memo. |
| `created_at` | History row creation date/time. |

`StockCheck` is for inspection and correction history. It is not an inbound/outbound transaction ledger.

## Deferred Scope

The first version intentionally does not implement:

- SQLite database migration
- Inbound or outbound stock ledger sheets
- Complex permission management
- Web app deployment
- External API integrations
- Mouser or DigiKey automatic search

Inbound and outbound sheets can be added later for A-level parts if exact stock accounting becomes necessary.

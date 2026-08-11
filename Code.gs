const APP_NAME = 'PartsInventory';

const SHEET_NAMES = Object.freeze({
  PARTS: 'Parts',
  PCB: 'PCB',
  PART_PCB: 'PartPCB',
  CATEGORY: 'Category',
  STOCK_CHECK: 'StockCheck'
});

const HEADERS = Object.freeze({
  [SHEET_NAMES.PARTS]: [
    'part_id',
    'part_name',
    'part_alias',
    'track_level',
    'quantity',
    'quantity_level',
    'unit',
    'location',
    'category_large',
    'category_medium',
    'category_small',
    'manufacturer',
    'mounting_type',
    'package',
    'value',
    'spec',
    'voltage',
    'current',
    'power',
    'tolerance',
    'interface',
    'datasheet_url',
    'purchase_url',
    'supplier',
    'price',
    'description',
    'memo',
    'last_checked_at',
    'created_at',
    'updated_at',
    'active',
    'search_text'
  ],
  [SHEET_NAMES.PCB]: [
    'pcb_id',
    'project_name',
    'pcb_name',
    'pcb_version',
    'pcb_date',
    'manufacturer',
    'purpose',
    'description',
    'memo',
    'created_at',
    'updated_at',
    'active',
    'search_text'
  ],
  [SHEET_NAMES.PART_PCB]: [
    'link_id',
    'part_id',
    'part_name',
    'pcb_id',
    'project_name',
    'pcb_name',
    'refdes',
    'used_qty',
    'memo',
    'created_at',
    'updated_at',
    'active',
    'search_text'
  ],
  [SHEET_NAMES.CATEGORY]: [
    'category_large',
    'category_medium',
    'category_small',
    'description',
    'active'
  ],
  [SHEET_NAMES.STOCK_CHECK]: [
    'check_id',
    'part_id',
    'part_name',
    'old_quantity',
    'new_quantity',
    'old_quantity_level',
    'new_quantity_level',
    'location',
    'reason',
    'checked_by',
    'checked_at',
    'memo',
    'created_at'
  ]
});

const ID_RULES = Object.freeze({
  [SHEET_NAMES.PARTS]: { field: 'part_id', prefix: 'P', width: 6 },
  [SHEET_NAMES.PCB]: { field: 'pcb_id', prefix: 'PCB', width: 6 },
  [SHEET_NAMES.PART_PCB]: { field: 'link_id', prefix: 'L', width: 6 },
  [SHEET_NAMES.STOCK_CHECK]: { field: 'check_id', prefix: 'CHK', width: 6 }
});

const PART_SEARCH_FIELDS = [
  'part_id',
  'part_name',
  'part_alias',
  'location',
  'category_large',
  'category_medium',
  'category_small',
  'manufacturer',
  'mounting_type',
  'package',
  'value',
  'spec',
  'voltage',
  'current',
  'power',
  'tolerance',
  'interface',
  'description',
  'memo'
];

const PCB_SEARCH_FIELDS = [
  'pcb_id',
  'project_name',
  'pcb_name',
  'pcb_version',
  'manufacturer',
  'purpose',
  'description',
  'memo'
];

const PART_PCB_SEARCH_FIELDS = [
  'link_id',
  'part_id',
  'part_name',
  'pcb_id',
  'project_name',
  'pcb_name',
  'refdes',
  'memo'
];

const SEARCH_TEXT_FIELDS = Object.freeze({
  [SHEET_NAMES.PARTS]: PART_SEARCH_FIELDS,
  [SHEET_NAMES.PCB]: PCB_SEARCH_FIELDS,
  [SHEET_NAMES.PART_PCB]: PART_PCB_SEARCH_FIELDS
});

const STOCK_LEVELS = ['없음', '소량', '보통', '충분', '미확인'];
const TRACK_LEVELS = ['A', 'B', 'C'];

// 대분류가 비어 있는 부품은 분류 검색에 잡히지 않아 느린 전체 검색에 의존하게 된다.
// 빈 대분류는 아래 기본값으로 채워 항상 분류로 묶이도록 한다. (중/소분류는 비워 둠)
const DEFAULT_CATEGORY_LARGE = '미정';

const MAX_SEARCH_RESULTS = 50;
const LOCK_TIMEOUT_MS = 30000;

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('PartsInventory')
    .addItem('초기 설정', 'setupPartsInventory')
    .addItem('사이드바 열기', 'openSidebar')
    .addItem('search_text 재생성', 'refreshAllSearchText')
    .addToUi();
}

function withDocumentLock_(callback) {
  const lock = LockService.getDocumentLock();
  lock.waitLock(LOCK_TIMEOUT_MS);
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function setupPartsInventory() {
  try {
    return withDocumentLock_(() => {
      const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
      Object.keys(HEADERS).forEach((sheetName) => {
        const sheet = getOrCreateSheet_(spreadsheet, sheetName);
        setupHeader_(sheet, HEADERS[sheetName]);
        refreshSearchText_(sheetName);
      });
      return success_('PartsInventory 시트와 헤더를 준비했습니다.', {
        sheets: Object.keys(HEADERS)
      });
    });
  } catch (error) {
    return failure_('초기 설정 중 오류가 발생했습니다.', error);
  }
}

function refreshAllSearchText() {
  try {
    return withDocumentLock_(() => {
      [SHEET_NAMES.PARTS, SHEET_NAMES.PCB, SHEET_NAMES.PART_PCB].forEach((sheetName) => {
        refreshSearchText_(sheetName);
      });
      return success_('Parts, PCB, PartPCB의 search_text를 다시 생성했습니다.', {
        sheets: [SHEET_NAMES.PARTS, SHEET_NAMES.PCB, SHEET_NAMES.PART_PCB]
      });
    });
  } catch (error) {
    return failure_('search_text 재생성 중 오류가 발생했습니다.', error);
  }
}

function openSidebar() {
  try {
    const html = HtmlService
      .createHtmlOutputFromFile('Index')
      .setTitle(APP_NAME);
    SpreadsheetApp.getUi().showSidebar(html);
    return success_('사이드바를 열었습니다.');
  } catch (error) {
    return failure_('사이드바를 열 수 없습니다.', error);
  }
}

// Web App 진입점. 사이드바와 동일한 Index.html을 재사용한다.
// google.script.run 호출은 Web App에서도 그대로 동작한다.
function doGet(e) {
  return HtmlService
    .createHtmlOutputFromFile('Index')
    .setTitle(APP_NAME)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function getParts() {
  try {
    const parts = getRecords_(SHEET_NAMES.PARTS)
      .filter((part) => isActive_(part));
    return success_('부품 목록을 불러왔습니다.', parts);
  } catch (error) {
    return failure_('부품 목록을 불러올 수 없습니다.', error);
  }
}

function searchParts(keyword) {
  try {
    const matched = searchRecords_(SHEET_NAMES.PARTS, PART_SEARCH_FIELDS, keyword);
    const usageMap = buildPartUsageMap_();
    const parts = matched.map((part) =>
      Object.assign({}, part, { used_pcbs: usageMap[normalizeText_(part.part_id)] || [] }));
    return success_('부품 검색을 완료했습니다.', parts);
  } catch (error) {
    return failure_('부품 검색 중 오류가 발생했습니다.', error);
  }
}

// 활성 Parts에서 실제 사용된 (대/중/소)분류 조합 목록을 반환한다.
// 클라이언트의 분류 검색 드롭다운을 채우는 데 사용한다.
function getCategoryTree() {
  try {
    const combos = {};
    getRecords_(SHEET_NAMES.PARTS)
      .filter((part) => isActive_(part))
      .forEach((part) => {
        const large = String(part.category_large || '').trim();
        const medium = String(part.category_medium || '').trim();
        const small = String(part.category_small || '').trim();
        if (!large && !medium && !small) {
          return;
        }
        combos[[large, medium, small].join('')] = {
          category_large: large,
          category_medium: medium,
          category_small: small
        };
      });
    return success_('분류를 불러왔습니다.', Object.keys(combos).map((key) => combos[key]));
  } catch (error) {
    return failure_('분류를 불러올 수 없습니다.', error);
  }
}

// 분류(대/중/소) 정확 일치로 Parts를 검색한다. 비어 있는 분류는 와일드카드.
function searchPartsByCategory(filter) {
  try {
    const input = filter || {};
    const large = normalizeText_(input.category_large);
    const medium = normalizeText_(input.category_medium);
    const small = normalizeText_(input.category_small);

    const matched = getRecords_(SHEET_NAMES.PARTS)
      .filter((part) => isActive_(part))
      .filter((part) => {
        if (large && normalizeText_(part.category_large) !== large) {
          return false;
        }
        if (medium && normalizeText_(part.category_medium) !== medium) {
          return false;
        }
        if (small && normalizeText_(part.category_small) !== small) {
          return false;
        }
        return true;
      });

    const usageMap = buildPartUsageMap_();
    const parts = limitResults_(sortByRecentlyUpdated_(matched))
      .map((part) => Object.assign({}, part, { used_pcbs: usageMap[normalizeText_(part.part_id)] || [] }));
    return success_('분류 검색을 완료했습니다.', parts);
  } catch (error) {
    return failure_('분류 검색 중 오류가 발생했습니다.', error);
  }
}

function addPart(part) {
  try {
    const input = part || {};
    return withDocumentLock_(() => {
      const now = new Date();
      const record = normalizeRecord_(SHEET_NAMES.PARTS, applyCategoryDefaults_(Object.assign({}, input, {
        part_id: nextId_(SHEET_NAMES.PARTS),
        track_level: normalizeTrackLevel_(input.track_level),
        quantity_level: normalizeQuantityLevel_(input.quantity_level),
        unit: input.unit || 'pcs',
        created_at: now,
        updated_at: now,
        active: defaultActive_(input.active)
      })));

      validateRequired_(record, ['part_name'], '부품명은 필수입니다.');
      appendRecord_(SHEET_NAMES.PARTS, record);
      return success_('부품을 추가했습니다. (' + record.part_id + ')', record);
    });
  } catch (error) {
    return failure_('부품을 추가할 수 없습니다.', error);
  }
}

function updatePart(part) {
  try {
    const input = part || {};
    if (!input.part_id) {
      throw new Error('수정할 part_id가 필요합니다.');
    }

    return withDocumentLock_(() => {
      const sheet = getSheet_(SHEET_NAMES.PARTS);
      const headers = getHeaders_(sheet);
      const rowIndex = findRowIndexById_(sheet, headers, 'part_id', input.part_id);
      if (rowIndex < 2) {
        throw new Error('해당 part_id를 찾을 수 없습니다: ' + input.part_id);
      }

      const previous = rowToObject_(sheet.getRange(rowIndex, 1, 1, headers.length).getValues()[0], headers);
      // 폼에서 비운 필드는 실제로 지워지도록 빈 문자열도 그대로 반영한다.
      // part_id/created_at/active 등 지워지면 안 되는 값은 아래에서 덮어쓴다.
      const updates = presentFields_(input);
      const record = normalizeRecord_(SHEET_NAMES.PARTS, applyCategoryDefaults_(Object.assign({}, previous, updates, {
        part_id: previous.part_id,
        track_level: normalizeTrackLevel_(updates.track_level || previous.track_level),
        quantity_level: normalizeQuantityLevel_(updates.quantity_level || previous.quantity_level),
        unit: updates.unit || previous.unit || 'pcs',
        created_at: previous.created_at,
        updated_at: new Date(),
        active: defaultActive_(updates.active, previous.active)
      })));

      validateRequired_(record, ['part_name'], '부품명은 필수입니다.');
      sheet.getRange(rowIndex, 1, 1, headers.length).setValues([objectToRow_(record, headers)]);

      if (normalizeText_(previous.part_name) !== normalizeText_(record.part_name)) {
        syncPartPcbForPart_(record.part_id, record.part_name);
      }

      return success_('부품을 수정했습니다. (' + record.part_id + ')', record);
    });
  } catch (error) {
    return failure_('부품을 수정할 수 없습니다.', error);
  }
}

// 분류(대/중/소)만 수정한다. updatePart와 달리 빈 문자열도 그대로 반영하여
// 분류를 비울 수 있다. 전달되지 않은(undefined) 분류 항목은 기존 값을 유지한다.
function updatePartCategory(input) {
  try {
    const payload = input || {};
    if (!payload.part_id) {
      throw new Error('수정할 part_id가 필요합니다.');
    }
    return withDocumentLock_(() => {
      const sheet = getSheet_(SHEET_NAMES.PARTS);
      const headers = getHeaders_(sheet);
      const rowIndex = findRowIndexById_(sheet, headers, 'part_id', payload.part_id);
      if (rowIndex < 2) {
        throw new Error('해당 part_id를 찾을 수 없습니다: ' + payload.part_id);
      }
      const previous = rowToObject_(sheet.getRange(rowIndex, 1, 1, headers.length).getValues()[0], headers);
      const record = normalizeRecord_(SHEET_NAMES.PARTS, applyCategoryDefaults_(Object.assign({}, previous, {
        category_large: payload.category_large === undefined ? previous.category_large : payload.category_large,
        category_medium: payload.category_medium === undefined ? previous.category_medium : payload.category_medium,
        category_small: payload.category_small === undefined ? previous.category_small : payload.category_small,
        updated_at: new Date()
      })));
      sheet.getRange(rowIndex, 1, 1, headers.length).setValues([objectToRow_(record, headers)]);
      return success_('분류를 수정했습니다. (' + record.part_id + ')', record);
    });
  } catch (error) {
    return failure_('분류를 수정할 수 없습니다.', error);
  }
}

// 부품 소프트 삭제: 행을 지우지 않고 active=false로 비활성화한다.
function deletePart(partId) {
  try {
    if (!partId) {
      throw new Error('삭제할 part_id가 필요합니다.');
    }
    return withDocumentLock_(() => {
      const sheet = getSheet_(SHEET_NAMES.PARTS);
      const headers = getHeaders_(sheet);
      const rowIndex = findRowIndexById_(sheet, headers, 'part_id', partId);
      if (rowIndex < 2) {
        throw new Error('해당 part_id를 찾을 수 없습니다: ' + partId);
      }
      const previous = rowToObject_(sheet.getRange(rowIndex, 1, 1, headers.length).getValues()[0], headers);
      const record = normalizeRecord_(SHEET_NAMES.PARTS, Object.assign({}, previous, {
        active: false,
        updated_at: new Date()
      }));
      sheet.getRange(rowIndex, 1, 1, headers.length).setValues([objectToRow_(record, headers)]);
      return success_('부품을 삭제(비활성)했습니다. (' + record.part_id + ')', record);
    });
  } catch (error) {
    return failure_('부품을 삭제할 수 없습니다.', error);
  }
}

function updateStockCheck(check) {
  try {
    const input = check || {};
    if (!input.part_id) {
      throw new Error('재고 확인에는 part_id가 필요합니다.');
    }

    return withDocumentLock_(() => {
      const partResult = findPartById_(input.part_id);
      if (!partResult) {
        throw new Error('해당 part_id를 찾을 수 없습니다: ' + input.part_id);
      }

      const now = new Date();
      const previous = partResult.record;
      const hasNewQuantity = hasValue_(input.new_quantity);
      const hasNewQuantityLevel = hasValue_(input.new_quantity_level);
      const hasNewLocation = hasValue_(input.location);
      const newQuantity = hasNewQuantity ? input.new_quantity : previous.quantity;
      const newQuantityLevel = normalizeQuantityLevel_(hasNewQuantityLevel ? input.new_quantity_level : previous.quantity_level);
      const newLocation = hasNewLocation ? input.location : previous.location;

      const stockCheck = normalizeRecord_(SHEET_NAMES.STOCK_CHECK, {
        check_id: nextId_(SHEET_NAMES.STOCK_CHECK),
        part_id: previous.part_id,
        part_name: previous.part_name,
        old_quantity: previous.quantity,
        new_quantity: newQuantity,
        old_quantity_level: previous.quantity_level,
        new_quantity_level: newQuantityLevel,
        location: newLocation,
        reason: input.reason || '실사/확인/보정',
        checked_by: input.checked_by || '',
        checked_at: input.checked_at || now,
        memo: input.memo || '',
        created_at: now
      });

      appendRecord_(SHEET_NAMES.STOCK_CHECK, stockCheck);

      const updatedPart = normalizeRecord_(SHEET_NAMES.PARTS, Object.assign({}, previous, {
        quantity: newQuantity,
        quantity_level: newQuantityLevel,
        location: newLocation,
        last_checked_at: stockCheck.checked_at,
        updated_at: now
      }));
      partResult.sheet.getRange(partResult.rowIndex, 1, 1, partResult.headers.length)
        .setValues([objectToRow_(updatedPart, partResult.headers)]);

      return success_('재고 상태 확인/보정 이력을 기록했습니다. (' + stockCheck.check_id + ')', {
        stock_check: stockCheck,
        part: updatedPart
      });
    });
  } catch (error) {
    return failure_('재고 상태를 기록할 수 없습니다.', error);
  }
}

function getPcbs() {
  try {
    const pcbs = getRecords_(SHEET_NAMES.PCB)
      .filter((pcb) => isActive_(pcb));
    return success_('PCB 목록을 불러왔습니다.', pcbs);
  } catch (error) {
    return failure_('PCB 목록을 불러올 수 없습니다.', error);
  }
}

function searchPcbs(keyword) {
  try {
    const pcbs = searchRecords_(SHEET_NAMES.PCB, PCB_SEARCH_FIELDS, keyword);
    return success_('PCB 검색을 완료했습니다.', pcbs);
  } catch (error) {
    return failure_('PCB 검색 중 오류가 발생했습니다.', error);
  }
}

function addPcb(pcb) {
  try {
    const input = pcb || {};
    return withDocumentLock_(() => {
      const now = new Date();
      const record = normalizeRecord_(SHEET_NAMES.PCB, Object.assign({}, input, {
        pcb_id: nextId_(SHEET_NAMES.PCB),
        created_at: now,
        updated_at: now,
        active: defaultActive_(input.active)
      }));

      validateRequired_(record, ['project_name', 'pcb_name'], '프로젝트명과 PCB명은 필수입니다.');
      appendRecord_(SHEET_NAMES.PCB, record);
      return success_('PCB를 추가했습니다. (' + record.pcb_id + ')', record);
    });
  } catch (error) {
    return failure_('PCB를 추가할 수 없습니다.', error);
  }
}

function updatePcb(pcb) {
  try {
    const input = pcb || {};
    if (!input.pcb_id) {
      throw new Error('수정할 pcb_id가 필요합니다.');
    }

    return withDocumentLock_(() => {
      const sheet = getSheet_(SHEET_NAMES.PCB);
      const headers = getHeaders_(sheet);
      const rowIndex = findRowIndexById_(sheet, headers, 'pcb_id', input.pcb_id);
      if (rowIndex < 2) {
        throw new Error('해당 pcb_id를 찾을 수 없습니다: ' + input.pcb_id);
      }

      const previous = rowToObject_(sheet.getRange(rowIndex, 1, 1, headers.length).getValues()[0], headers);
      // 폼에서 비운 필드는 실제로 지워지도록 빈 문자열도 그대로 반영한다.
      const updates = presentFields_(input);
      const record = normalizeRecord_(SHEET_NAMES.PCB, Object.assign({}, previous, updates, {
        pcb_id: previous.pcb_id,
        created_at: previous.created_at,
        updated_at: new Date(),
        active: defaultActive_(updates.active, previous.active)
      }));

      validateRequired_(record, ['project_name', 'pcb_name'], '프로젝트명과 PCB명은 필수입니다.');
      sheet.getRange(rowIndex, 1, 1, headers.length).setValues([objectToRow_(record, headers)]);

      if (normalizeText_(previous.project_name) !== normalizeText_(record.project_name) ||
          normalizeText_(previous.pcb_name) !== normalizeText_(record.pcb_name)) {
        syncPartPcbForPcb_(record.pcb_id, record.project_name, record.pcb_name);
      }

      return success_('PCB를 수정했습니다. (' + record.pcb_id + ')', record);
    });
  } catch (error) {
    return failure_('PCB를 수정할 수 없습니다.', error);
  }
}

// PCB 소프트 삭제: 행을 지우지 않고 active=false로 비활성화한다.
function deletePcb(pcbId) {
  try {
    if (!pcbId) {
      throw new Error('삭제할 pcb_id가 필요합니다.');
    }
    return withDocumentLock_(() => {
      const sheet = getSheet_(SHEET_NAMES.PCB);
      const headers = getHeaders_(sheet);
      const rowIndex = findRowIndexById_(sheet, headers, 'pcb_id', pcbId);
      if (rowIndex < 2) {
        throw new Error('해당 pcb_id를 찾을 수 없습니다: ' + pcbId);
      }
      const previous = rowToObject_(sheet.getRange(rowIndex, 1, 1, headers.length).getValues()[0], headers);
      const record = normalizeRecord_(SHEET_NAMES.PCB, Object.assign({}, previous, {
        active: false,
        updated_at: new Date()
      }));
      sheet.getRange(rowIndex, 1, 1, headers.length).setValues([objectToRow_(record, headers)]);
      return success_('PCB를 삭제(비활성)했습니다. (' + record.pcb_id + ')', record);
    });
  } catch (error) {
    return failure_('PCB를 삭제할 수 없습니다.', error);
  }
}

function addPartPcbLink(link) {
  try {
    const input = link || {};
    if (!input.part_id || !input.pcb_id) {
      throw new Error('part_id와 pcb_id가 모두 필요합니다.');
    }

    return withDocumentLock_(() => {
      const part = findPartById_(input.part_id);
      const pcb = findPcbById_(input.pcb_id);
      if (!part) {
        throw new Error('해당 part_id를 찾을 수 없습니다: ' + input.part_id);
      }
      if (!pcb) {
        throw new Error('해당 pcb_id를 찾을 수 없습니다: ' + input.pcb_id);
      }
      // 오래 열어둔 화면에서 삭제된 항목이 선택될 수 있으므로 활성 상태를 확인한다.
      if (!isActive_(part.record)) {
        throw new Error('삭제(비활성)된 부품에는 연결할 수 없습니다: ' + input.part_id);
      }
      if (!isActive_(pcb.record)) {
        throw new Error('삭제(비활성)된 PCB에는 연결할 수 없습니다: ' + input.pcb_id);
      }

      const duplicate = findDuplicatePartPcbLink_(input.part_id, input.pcb_id, input.refdes);
      if (duplicate) {
        // 이미 같은 연결이 있으면 거부하지 않고 기존 연결을 수정(갱신)한다.
        return updatePartPcbLink_(duplicate.link_id, input);
      }

      const now = new Date();
      const record = normalizeRecord_(SHEET_NAMES.PART_PCB, Object.assign({}, input, {
        link_id: nextId_(SHEET_NAMES.PART_PCB),
        part_name: input.part_name || part.record.part_name,
        project_name: input.project_name || pcb.record.project_name,
        pcb_name: input.pcb_name || pcb.record.pcb_name,
        created_at: now,
        updated_at: now,
        active: defaultActive_(input.active)
      }));

      appendRecord_(SHEET_NAMES.PART_PCB, record);
      return success_('부품-PCB 연결을 추가했습니다. (' + record.link_id + ')', record);
    });
  } catch (error) {
    return failure_('부품-PCB 연결을 추가할 수 없습니다.', error);
  }
}

// 기존 부품-PCB 연결의 refdes/사용수량/메모를 갱신한다. (addPartPcbLink의 upsert용)
function updatePartPcbLink_(linkId, input) {
  const found = findRecordById_(SHEET_NAMES.PART_PCB, 'link_id', linkId);
  if (!found) {
    throw new Error('연결을 찾을 수 없습니다: ' + linkId);
  }
  const previous = found.record;
  const record = normalizeRecord_(SHEET_NAMES.PART_PCB, Object.assign({}, previous, {
    // 팝업에서 비운 값은 그대로 지워지게 한다. (키가 없을 때만 기존 값 유지)
    refdes: pickUpdate_(input.refdes, previous.refdes),
    used_qty: pickUpdate_(input.used_qty, previous.used_qty),
    memo: pickUpdate_(input.memo, previous.memo),
    updated_at: new Date()
  }));
  found.sheet.getRange(found.rowIndex, 1, 1, found.headers.length)
    .setValues([objectToRow_(record, found.headers)]);
  return success_('기존 부품-PCB 연결을 수정했습니다. (' + record.link_id + ')', record);
}

// link_id로 부품-PCB 연결의 refdes/사용수량/메모를 수정한다. (연결 수정 팝업용)
function updatePartPcbLinkById(input) {
  try {
    const payload = input || {};
    if (!payload.link_id) {
      throw new Error('수정할 link_id가 필요합니다.');
    }
    return withDocumentLock_(() => updatePartPcbLink_(payload.link_id, payload));
  } catch (error) {
    return failure_('부품-PCB 연결을 수정할 수 없습니다.', error);
  }
}

// 부품-PCB 연결 소프트 삭제: 행을 지우지 않고 active=false로 비활성화한다.
function deletePartPcbLink(linkId) {
  try {
    if (!linkId) {
      throw new Error('삭제할 link_id가 필요합니다.');
    }
    return withDocumentLock_(() => {
      const found = findRecordById_(SHEET_NAMES.PART_PCB, 'link_id', linkId);
      if (!found) {
        throw new Error('해당 link_id를 찾을 수 없습니다: ' + linkId);
      }
      const record = normalizeRecord_(SHEET_NAMES.PART_PCB, Object.assign({}, found.record, {
        active: false,
        updated_at: new Date()
      }));
      found.sheet.getRange(found.rowIndex, 1, 1, found.headers.length)
        .setValues([objectToRow_(record, found.headers)]);
      return success_('부품-PCB 연결을 삭제했습니다. (' + record.link_id + ')', record);
    });
  } catch (error) {
    return failure_('부품-PCB 연결을 삭제할 수 없습니다.', error);
  }
}

function findDuplicatePartPcbLink_(partId, pcbId, refdes) {
  const normalizedPartId = normalizeText_(partId);
  const normalizedPcbId = normalizeText_(pcbId);
  const normalizedRefdes = normalizeText_(refdes);
  return getRecords_(SHEET_NAMES.PART_PCB)
    .filter((link) => isActive_(link))
    .filter((link) => {
      if (normalizeText_(link.part_id) !== normalizedPartId) {
        return false;
      }
      if (normalizeText_(link.pcb_id) !== normalizedPcbId) {
        return false;
      }
      if (!normalizedRefdes) {
        return true;
      }
      return normalizeText_(link.refdes) === normalizedRefdes;
    })[0] || null;
}

function syncPartPcbForPart_(partId, partName) {
  rewritePartPcbRows_((record) => {
    if (normalizeText_(record.part_id) !== normalizeText_(partId)) {
      return false;
    }
    record.part_name = partName;
    return true;
  });
}

function syncPartPcbForPcb_(pcbId, projectName, pcbName) {
  rewritePartPcbRows_((record) => {
    if (normalizeText_(record.pcb_id) !== normalizeText_(pcbId)) {
      return false;
    }
    record.project_name = projectName;
    record.pcb_name = pcbName;
    return true;
  });
}

function rewritePartPcbRows_(mutate) {
  const sheet = getSheet_(SHEET_NAMES.PART_PCB);
  const headers = getHeaders_(sheet);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return;
  }

  const searchTextIndex = headers.indexOf('search_text');
  const range = sheet.getRange(2, 1, lastRow - 1, headers.length);
  const rows = range.getValues();
  let changed = false;

  rows.forEach((row, rowOffset) => {
    const record = rowToObject_(row, headers);
    if (!mutate(record)) {
      return;
    }
    if (searchTextIndex !== -1) {
      record.search_text = buildSearchText_(record, PART_PCB_SEARCH_FIELDS);
    }
    rows[rowOffset] = objectToRow_(record, headers);
    changed = true;
  });

  if (changed) {
    range.setValues(rows);
  }
}

function searchPartUsage(partIdOrKeyword) {
  try {
    const keyword = String(partIdOrKeyword || '').trim();
    const rows = keyword
      ? findPartUsage_(keyword, keyword)
      : sortByRecentlyUpdated_(getRecords_(SHEET_NAMES.PART_PCB).filter((link) => isActive_(link)));
    return success_('부품 사용 PCB 검색을 완료했습니다.', limitResults_(rows));
  } catch (error) {
    return failure_('부품 사용 PCB를 검색할 수 없습니다.', error);
  }
}

// 특정 PCB에 연결된 부품 목록을, 각 부품의 현재 재고(수량/상태/위치)와 합쳐 반환한다.
// PCB 사용 부품 팝업에서 표로 보여주기 위해 사용한다.
function getPcbPartsDetailed(pcbId) {
  try {
    if (!pcbId) {
      throw new Error('pcb_id가 필요합니다.');
    }
    const links = findPcbParts_(String(pcbId).trim(), '');
    // 삭제(비활성)된 부품은 사용 부품 목록에서 제외한다.
    const partMap = {};
    getRecords_(SHEET_NAMES.PARTS)
      .filter((part) => isActive_(part))
      .forEach((part) => {
        partMap[normalizeText_(part.part_id)] = part;
      });
    const rows = links
      .filter((link) => partMap[normalizeText_(link.part_id)])
      .map((link) => {
        const part = partMap[normalizeText_(link.part_id)];
        return {
          link_id: link.link_id,
          part_id: link.part_id,
          part_name: link.part_name,
          refdes: link.refdes,
          used_qty: link.used_qty,
          memo: link.memo,
          quantity: part.quantity,
          quantity_level: part.quantity_level,
          unit: part.unit,
          location: part.location
        };
      });
    return success_('PCB 사용 부품을 불러왔습니다.', rows);
  } catch (error) {
    return failure_('PCB 사용 부품을 불러올 수 없습니다.', error);
  }
}

function searchPcbParts(pcbIdOrKeyword) {
  try {
    const keyword = String(pcbIdOrKeyword || '').trim();
    const rows = keyword
      ? findPcbParts_(keyword, keyword)
      : sortByRecentlyUpdated_(getRecords_(SHEET_NAMES.PART_PCB).filter((link) => isActive_(link)));
    return success_('PCB 사용 부품 검색을 완료했습니다.', limitResults_(rows));
  } catch (error) {
    return failure_('PCB 사용 부품을 검색할 수 없습니다.', error);
  }
}

function getBootstrapData() {
  try {
    return success_('초기 데이터를 불러왔습니다.', {
      parts: getRecords_(SHEET_NAMES.PARTS).filter((part) => isActive_(part)),
      pcbs: getRecords_(SHEET_NAMES.PCB).filter((pcb) => isActive_(pcb)),
      track_levels: TRACK_LEVELS,
      quantity_levels: STOCK_LEVELS
    });
  } catch (error) {
    return failure_('초기 데이터를 불러올 수 없습니다.', error);
  }
}

function getOrCreateSheet_(spreadsheet, sheetName) {
  return spreadsheet.getSheetByName(sheetName) || spreadsheet.insertSheet(sheetName);
}

function getSheet_(sheetName) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet) {
    throw new Error(sheetName + ' 시트가 없습니다. 먼저 초기 설정을 실행하세요.');
  }
  return sheet;
}

function setupHeader_(sheet, headers) {
  if (sheet.getLastColumn() < 1) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    return;
  }

  headers.forEach((header, index) => {
    const currentHeader = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
    if (currentHeader[index] === header) {
      return;
    }
    const currentIndex = currentHeader.indexOf(header);
    if (currentIndex === -1) {
      sheet.insertColumnBefore(index + 1);
      sheet.getRange(1, index + 1).setValue(header);
      return;
    }
    sheet.moveColumns(sheet.getRange(1, currentIndex + 1, sheet.getMaxRows(), 1), index + 1);
  });

  const finalHeader = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), headers.length)).getValues()[0].map(String);
  const hasMismatch = headers.some((header, index) => finalHeader[index] !== header);
  if (hasMismatch && sheet.getLastRow() <= 1) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else if (hasMismatch) {
    throw new Error(sheet.getName() + ' 시트 헤더 순서를 자동 보정할 수 없습니다. 데이터를 확인한 뒤 다시 실행하세요.');
  }

  sheet.setFrozenRows(1);
}

function refreshSearchText_(sheetName) {
  if (!SEARCH_TEXT_FIELDS[sheetName]) {
    return;
  }

  const sheet = getSheet_(sheetName);
  const headers = getHeaders_(sheet);
  const searchTextIndex = headers.indexOf('search_text');
  const lastRow = sheet.getLastRow();
  if (searchTextIndex === -1 || lastRow < 2) {
    return;
  }

  const range = sheet.getRange(2, 1, lastRow - 1, headers.length);
  const rows = range.getValues().map((row) => {
    const record = rowToObject_(row, headers);
    row[searchTextIndex] = buildSearchText_(record, SEARCH_TEXT_FIELDS[sheetName]);
    return row;
  });
  range.setValues(rows);
}

function getHeaders_(sheet) {
  const lastColumn = sheet.getLastColumn();
  if (lastColumn < 1) {
    throw new Error(sheet.getName() + ' 시트에 헤더가 없습니다. 먼저 초기 설정을 실행하세요.');
  }
  return sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map(String);
}

function getRecords_(sheetName) {
  const sheet = getSheet_(sheetName);
  const headers = getHeaders_(sheet);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return [];
  }

  return sheet.getRange(2, 1, lastRow - 1, headers.length)
    .getValues()
    .map((row) => rowToObject_(row, headers));
}

function appendRecord_(sheetName, record) {
  const sheet = getSheet_(sheetName);
  const headers = getHeaders_(sheet);
  sheet.appendRow(objectToRow_(record, headers));
}

function rowToObject_(row, headers) {
  return headers.reduce((record, header, index) => {
    record[header] = row[index] === undefined ? '' : row[index];
    return record;
  }, {});
}

function objectToRow_(record, headers) {
  return headers.map((header) => {
    if (record[header] === undefined || record[header] === null) {
      return '';
    }
    return record[header];
  });
}

function normalizeRecord_(sheetName, record) {
  const headers = HEADERS[sheetName];
  const normalized = headers.reduce((normalizedRecord, header) => {
    normalizedRecord[header] = record[header] === undefined || record[header] === null ? '' : record[header];
    return normalizedRecord;
  }, {});
  if (SEARCH_TEXT_FIELDS[sheetName] && headers.indexOf('search_text') !== -1) {
    normalized.search_text = buildSearchText_(normalized, SEARCH_TEXT_FIELDS[sheetName]);
  }
  return normalized;
}

function searchRecords_(sheetName, searchFields, keyword) {
  const normalizedKeyword = normalizeText_(keyword);
  const active = getRecords_(sheetName).filter((record) => isActive_(record));

  if (!normalizedKeyword) {
    return limitResults_(sortByRecentlyUpdated_(active));
  }

  const matched = active.filter((record) => {
    const searchText = hasValue_(record.search_text)
      ? normalizeText_(record.search_text)
      : buildSearchText_(record, searchFields);
    return searchText.indexOf(normalizedKeyword) !== -1;
  });

  if (sheetName === SHEET_NAMES.PARTS) {
    return limitResults_(rankPartLocationMatches_(matched, normalizedKeyword));
  }
  return limitResults_(matched);
}

function limitResults_(records) {
  return records.slice(0, MAX_SEARCH_RESULTS);
}

function sortByRecentlyUpdated_(records) {
  return records
    .map((record, index) => ({ record: record, index: index }))
    .sort((left, right) => {
      const diff = toTime_(right.record.updated_at) - toTime_(left.record.updated_at);
      if (diff !== 0) {
        return diff;
      }
      return left.index - right.index;
    })
    .map((item) => item.record);
}

function toTime_(value) {
  if (value instanceof Date) {
    return value.getTime();
  }
  if (!hasValue_(value)) {
    return 0;
  }
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

function rankPartLocationMatches_(records, normalizedKeyword) {
  return records
    .map((record, index) => ({
      record: record,
      index: index,
      rank: locationSearchRank_(record.location, normalizedKeyword)
    }))
    .sort((left, right) => {
      if (left.rank !== right.rank) {
        return left.rank - right.rank;
      }
      return left.index - right.index;
    })
    .map((item) => item.record);
}

function locationSearchRank_(location, normalizedKeyword) {
  const normalizedLocation = normalizeText_(location);
  if (!normalizedLocation) {
    return 4;
  }
  if (normalizedLocation === normalizedKeyword) {
    return 0;
  }
  if (normalizedLocation.indexOf(normalizedKeyword) === 0) {
    return 1;
  }
  if (normalizedLocation.indexOf(normalizedKeyword) !== -1) {
    return 2;
  }
  return 3;
}

function buildSearchText_(record, fields) {
  return fields
    .map((field) => normalizeSearchToken_(record[field]))
    .filter((value) => value !== '')
    .join(' ');
}

function normalizeSearchToken_(value) {
  return String(value === undefined || value === null ? '' : value)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

// PartPCB를 한 번만 읽어 part_id별 활성 링크 목록으로 묶는다.
// 검색 결과 부품마다 시트를 다시 읽는 비용(O(n*m))을 없애기 위함.
function buildPartUsageMap_() {
  // 삭제(비활성)된 PCB는 부품의 "사용 PCB"에 더 이상 나타나지 않게 한다.
  const activePcbs = activeIdSet_(SHEET_NAMES.PCB, 'pcb_id');
  const map = {};
  getRecords_(SHEET_NAMES.PART_PCB)
    .filter((link) => isActive_(link))
    .filter((link) => activePcbs[normalizeText_(link.pcb_id)])
    .forEach((link) => {
      const pid = normalizeText_(link.part_id);
      if (!pid) {
        return;
      }
      if (!map[pid]) {
        map[pid] = [];
      }
      map[pid].push(link);
    });
  return map;
}

function findPartUsage_(partId, keyword) {
  const normalizedPartId = normalizeText_(partId);
  const normalizedKeyword = normalizeText_(keyword);
  return getRecords_(SHEET_NAMES.PART_PCB)
    .filter((link) => isActive_(link))
    .filter((link) => {
      if (normalizedPartId && normalizeText_(link.part_id) === normalizedPartId) {
        return true;
      }
      if (!normalizedKeyword) {
        return false;
      }
      return ['part_id', 'part_name', 'pcb_id', 'project_name', 'pcb_name', 'refdes', 'memo']
        .some((field) => normalizeText_(link[field]).indexOf(normalizedKeyword) !== -1);
    });
}

function findPcbParts_(pcbId, keyword) {
  const normalizedPcbId = normalizeText_(pcbId);
  const normalizedKeyword = normalizeText_(keyword);
  return getRecords_(SHEET_NAMES.PART_PCB)
    .filter((link) => isActive_(link))
    .filter((link) => {
      if (normalizedPcbId && normalizeText_(link.pcb_id) === normalizedPcbId) {
        return true;
      }
      if (!normalizedKeyword) {
        return false;
      }
      return ['pcb_id', 'project_name', 'pcb_name', 'part_id', 'part_name', 'refdes', 'memo']
        .some((field) => normalizeText_(link[field]).indexOf(normalizedKeyword) !== -1);
    });
}

function findPartById_(partId) {
  return findRecordById_(SHEET_NAMES.PARTS, 'part_id', partId);
}

function findPcbById_(pcbId) {
  return findRecordById_(SHEET_NAMES.PCB, 'pcb_id', pcbId);
}

function findRecordById_(sheetName, idField, idValue) {
  const sheet = getSheet_(sheetName);
  const headers = getHeaders_(sheet);
  const rowIndex = findRowIndexById_(sheet, headers, idField, idValue);
  if (rowIndex < 2) {
    return null;
  }
  const record = rowToObject_(sheet.getRange(rowIndex, 1, 1, headers.length).getValues()[0], headers);
  return { sheet: sheet, headers: headers, rowIndex: rowIndex, record: record };
}

function findRowIndexById_(sheet, headers, idField, idValue) {
  const idColumnIndex = headers.indexOf(idField);
  if (idColumnIndex === -1) {
    throw new Error(sheet.getName() + ' 시트에 ' + idField + ' 컬럼이 없습니다.');
  }

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return -1;
  }

  const values = sheet.getRange(2, idColumnIndex + 1, lastRow - 1, 1).getValues();
  const target = String(idValue);
  for (let index = 0; index < values.length; index += 1) {
    if (String(values[index][0]) === target) {
      return index + 2;
    }
  }
  return -1;
}

function nextId_(sheetName) {
  const rule = ID_RULES[sheetName];
  const records = getRecords_(sheetName);
  const maxNumber = records.reduce((maxValue, record) => {
    const id = String(record[rule.field] || '');
    if (id.indexOf(rule.prefix) !== 0) {
      return maxValue;
    }
    const number = Number(id.slice(rule.prefix.length));
    return Number.isFinite(number) ? Math.max(maxValue, number) : maxValue;
  }, 0);
  return rule.prefix + String(maxNumber + 1).padStart(rule.width, '0');
}

function normalizeText_(value) {
  return String(value === undefined || value === null ? '' : value).trim().toLowerCase();
}

function isActive_(record) {
  const value = record.active;
  if (value === false) {
    return false;
  }
  if (typeof value === 'string' && value.toUpperCase() === 'FALSE') {
    return false;
  }
  return true;
}

function defaultActive_(value, fallback) {
  if (value === undefined || value === null || value === '') {
    if (fallback === undefined || fallback === null || fallback === '') {
      return true;
    }
    return isActive_({ active: fallback });
  }
  return isActive_({ active: value });
}

// 빈 대분류를 기본값으로 채운다. 중/소분류는 그대로 둔다.
// record를 직접 수정하고 그대로 반환한다.
function applyCategoryDefaults_(record) {
  record.category_large = hasValue_(record.category_large)
    ? String(record.category_large).trim() : DEFAULT_CATEGORY_LARGE;
  return record;
}

function normalizeQuantityLevel_(value) {
  const level = String(value || '미확인').trim();
  return STOCK_LEVELS.indexOf(level) === -1 ? '미확인' : level;
}

function normalizeTrackLevel_(value) {
  const level = String(value || 'B').trim().toUpperCase();
  return TRACK_LEVELS.indexOf(level) === -1 ? 'B' : level;
}

function validateRequired_(record, fields, message) {
  const missing = fields.filter((field) => String(record[field] || '').trim() === '');
  if (missing.length > 0) {
    throw new Error(message);
  }
}

// 수정 폼은 모든 필드를 한 번에 보내므로, 빈 문자열은 "값을 지웠다"는 뜻으로 본다.
// 키가 아예 없을 때(undefined/null)만 기존 값을 유지한다.
function presentFields_(input) {
  return Object.keys(input).reduce((updates, key) => {
    if (input[key] !== undefined && input[key] !== null) {
      updates[key] = input[key];
    }
    return updates;
  }, {});
}

// 들어온 값이 없을 때만(키 자체가 없을 때만) 기존 값을 유지한다.
// 빈 문자열은 지우려는 의도로 보고 그대로 반영한다.
function pickUpdate_(next, previous) {
  return next === undefined || next === null ? previous : next;
}

// 활성 상태인 id 집합을 만든다. 소프트 삭제된 부품/PCB가
// PartPCB 연결을 타고 다시 노출되는 것을 막는 데 쓴다.
function activeIdSet_(sheetName, idField) {
  return getRecords_(sheetName)
    .filter((record) => isActive_(record))
    .reduce((set, record) => {
      const id = normalizeText_(record[idField]);
      if (id) {
        set[id] = true;
      }
      return set;
    }, {});
}

function hasValue_(value) {
  if (value === undefined || value === null) {
    return false;
  }
  if (typeof value === 'string' && value.trim() === '') {
    return false;
  }
  return true;
}

// 응답을 객체가 아니라 JSON "문자열"로 반환한다.
// google.script.run은 복잡한 객체/배열을 직렬화하다 success 핸들러에 null을
// 넘기는 경우가 있는데, 문자열은 항상 안전하게 전달된다.
// 클라이언트 runServer()가 JSON.parse 한다.
function success_(message, data) {
  return JSON.stringify({
    success: true,
    message: message,
    data: data === undefined ? null : toClientSafe_(data)
  });
}

function failure_(message, error) {
  return JSON.stringify({
    success: false,
    message: message + ' ' + (error && error.message ? error.message : error),
    data: null
  });
}

// google.script.run으로 클라이언트에 넘기기 전, 반환 데이터를 순수 JSON 값으로
// 정규화한다. Date는 문자열로 바꾸고, undefined/NaN/Infinity 등 직렬화 불가
// 값을 제거/치환하여 success 핸들러가 null을 받는 문제를 막는다.
function toClientSafe_(value) {
  if (value === null || value === undefined) {
    return null;
  }
  try {
    const timeZone = Session.getScriptTimeZone();
    const json = JSON.stringify(value, function (key, val) {
      // JSON.stringify는 replacer보다 Date.toJSON()을 먼저 호출하므로 val은 이미
      // UTC ISO 문자열이다. 원본 Date는 holder(this)에서 꺼내야 한다. 그러지 않으면
      // 한국 시간 자정인 날짜가 UTC로 하루 밀려 내려간다.
      const raw = this[key];
      if (raw instanceof Date) {
        return Utilities.formatDate(raw, timeZone, 'yyyy-MM-dd HH:mm:ss');
      }
      if (typeof val === 'number' && !isFinite(val)) {
        return null;
      }
      return val;
    });
    return json === undefined ? null : JSON.parse(json);
  } catch (error) {
    return null;
  }
}

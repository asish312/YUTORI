'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const GT_FIXTURE_CANDIDATES = [
  path.resolve(ROOT, '..', '..', 'GrowingTogether', 'tests', 'fixtures', 'workbook-fixture.json'),
  path.resolve(ROOT, '..', 'GrowingTogether', 'tests', 'fixtures', 'workbook-fixture.json')
];
const GT_FIXTURE_PATH = GT_FIXTURE_CANDIDATES.find((p) => fs.existsSync(p));

const bridgeCode = fs.readFileSync(path.join(ROOT, 'Bridge.gs'), 'utf8');
const orbitCode = fs.readFileSync(path.join(ROOT, 'Orbit.js'), 'utf8');
const gtFixture = GT_FIXTURE_PATH
  ? JSON.parse(fs.readFileSync(GT_FIXTURE_PATH, 'utf8'))
  : {
      appConfigRows: [
        ['A. APP SETTINGS'],
        ['Setting Key', 'Value'],
        ['TIME_ZONE', 'Asia/Kolkata'],
        ['HIDE_PERSONAL_DATA', 'false'],
        ['C. SOURCE REGISTRY'],
        ['Source Key', 'Source Sheet Name', 'Header Row', 'First Data Row', 'Enabled'],
        ['IMMUNISATION_SCHEDULE', 'Immunisation Schedule', 11, 12, true],
        ['MASTER_TIMELINE', 'MASTER TIMELINE', 4, 5, true],
        ['MEMORIES_MILESTONES', 'MEMORIES & MILESTONES', 4, 5, true]
      ],
      sheets: {
        'Immunisation Schedule': {
          headers: ['Vaccine Name', '🔒 Due Date', 'Done', '🔒 Status'],
          rows: [
            { 'Vaccine Name': 'BCG', '🔒 Due Date': '2025-01-16', 'Done': true, '🔒 Status': 'Completed' },
            { 'Vaccine Name': 'Pentavalent-1', '🔒 Due Date': '2025-03-01', 'Done': false, '🔒 Status': 'Upcoming' }
          ]
        },
        'MASTER TIMELINE': {
          headers: ['Task / Milestone', '🔒 Status'],
          rows: [{ 'Task / Milestone': 'Update Health Insurance', '🔒 Status': 'Overdue' }]
        },
        'MEMORIES & MILESTONES': {
          headers: ['Date', 'Milestone / Experience'],
          rows: [{ 'Date': '2026-11-20', 'Milestone / Experience': 'First Big Smile' }]
        }
      }
    };

// ============================================================================
// 1. Mock Google Sheets & Apps Script runtime for Bridge.gs
// ============================================================================

function makeSheet(rows) {
  return {
    getLastRow: () => rows.length,
    getLastColumn: () => rows.reduce((m, r) => Math.max(m, r.length), 0),
    getDataRange: () => ({ getValues: () => rows.map((r) => r.slice()) }),
    getRange: (r, c, nr = 1, nc = 1) => {
      if (typeof r === 'string') {
        const m = /^([A-Z]+)(\d+)$/i.exec(r.trim());
        const colIdx = m ? m[1].toUpperCase().charCodeAt(0) - 64 : 1;
        const rowIdx = m ? parseInt(m[2], 10) : 1;
        return {
          getValue: () => (rows[rowIdx - 1] && rows[rowIdx - 1][colIdx - 1] !== undefined ? rows[rowIdx - 1][colIdx - 1] : ''),
          getValues: () => [[rows[rowIdx - 1] && rows[rowIdx - 1][colIdx - 1] !== undefined ? rows[rowIdx - 1][colIdx - 1] : '']]
        };
      }
      return {
        getValue: () => (rows[r - 1] && rows[r - 1][c - 1] !== undefined ? rows[r - 1][c - 1] : ''),
        getValues: () => {
          const out = [];
          for (let i = 0; i < nr; i++) {
            const row = [];
            for (let j = 0; j < nc; j++) {
              row.push(rows[r - 1 + i] && rows[r - 1 + i][c - 1 + j] !== undefined ? rows[r - 1 + i][c - 1 + j] : '');
            }
            out.push(row);
          }
          return out;
        }
      };
    }
  };
}

function makeWorkbook(sheetMap) {
  return {
    getSheetByName: (name) => (sheetMap[name] ? makeSheet(sheetMap[name]) : null)
  };
}

function convertGtFixtureSheet(sheetObj, headerRow, firstDataRow) {
  const rows = [];
  for (let i = 0; i < headerRow - 1; i++) rows.push([]);
  rows.push(sheetObj.headers.slice());
  while (rows.length < firstDataRow - 1) rows.push([]);
  sheetObj.rows.forEach((rec) => {
    rows.push(sheetObj.headers.map((h) => (rec[h] !== undefined ? rec[h] : '')));
  });
  return rows;
}

function buildTestWorkbooks(opts = {}) {
  const nowIso = '2026-12-26';
  const finoraSheets = {
    'Config': [
      ['Key', 'Value'],
      ['PFIS_HIDE_INCOME', opts.hideIncome ? 'TRUE' : 'FALSE']
    ],
    'Monthly Summary': [
      ['Month', 'Income', 'Expenses', 'Net Cash', 'CC', 'Housing & utilities', 'Food & dining', 'Shopping'],
      ['2026-12', 120000, 42000, 78000, 0, 18000, 9500, 4200]
    ],
    'Transaction Log': (() => {
      const header = new Array(41).fill('');
      header[0] = 'Transaction ID';
      header[1] = 'DateTime';
      header[2] = 'Amount';
      header[6] = 'Category';
      header[8] = 'Type';
      header[13] = 'Is Internal Transfer';
      header[14] = 'Needs Review';
      header[19] = 'Review Status';
      header[26] = 'Validation Flag';
      header[35] = 'Is Investment';
      header[36] = 'Is Card Payment';
      header[39] = 'Budget Month';
      const mk = (id, dt, amt, cat, type, needsRev, revStatus, flag, budM, extra = {}) => {
        const r = new Array(41).fill('');
        r[0] = id; r[1] = dt; r[2] = amt; r[6] = cat; r[8] = type;
        r[13] = Boolean(extra.intTrans);
        r[14] = needsRev; r[19] = revStatus; r[26] = flag;
        r[35] = Boolean(extra.isInv);
        r[36] = Boolean(extra.isCardPay);
        r[39] = budM;
        return r;
      };
      return [
        header,
        mk('T1', '2026-12-01 10:00:00', 120000, 'Income', 'income', false, 'Approved', 'VALID', '2026-12'),
        mk('T2', '2026-12-02 12:00:00', -18000, 'Housing & utilities', 'expense', false, 'Approved', 'VALID', '2026-12'),
        mk('T3', '2026-12-08 19:00:00', -9500, 'Food & dining', 'expense', true, 'Pending', 'NEEDS_REVIEW', '2026-12'),
        mk('T4', '2026-12-10 14:00:00', -4200, 'Shopping', 'expense', false, 'Approved', 'VALID', '2026-12'),
        // Card payment, transfer, investment & rejected duplicate MUST NOT be counted in expenses
        mk('T5', '2026-12-11 09:00:00', -25000, 'Credit Card', 'card_payment', false, 'Approved', 'VALID', '2026-12'),
        mk('T6', '2026-12-12 09:00:00', -10000, 'Transfer', 'transfer', false, 'Approved', 'VALID', '2026-12'),
        mk('T7', '2026-12-12 10:00:00', -9500, 'Food & dining', 'expense', false, 'Rejected - Duplicate', 'DUPLICATE_REJECTED', '2026-12'),
        // Refund reduces spend
        mk('T8', '2026-12-15 16:00:00', 1200, 'Shopping', 'refund', false, 'Approved', 'VALID', '2026-12'),
        // Cross-month Budget Month shifted transaction (VALID) MUST be included in 2026-12!
        mk('T9', '2026-11-30 21:00:00', -500, 'Food & dining', 'expense', true, 'Pending', 'NEEDS_REVIEW', '2026-12'),
        // Canonical FINORA MobileDataService exclusions MUST NOT inflate spend!
        mk('T10', '2026-12-16 10:00:00', -85000, 'Shopping', 'expense', false, 'Approved', 'PROVISIONAL', '2026-12'),
        mk('T11', '2026-12-17 10:00:00', -90000, 'Shopping', 'expense', false, 'Approved', 'DUPLICATE_CANDIDATE', '2026-12'),
        mk('T12', '2026-12-18 10:00:00', -75000, 'Shopping', 'expense', false, 'Approved', 'VALID', '2026-12', { intTrans: true }),
        mk('T13', '2026-12-19 10:00:00', -50000, 'Shopping', 'expense', false, 'Approved', 'VALID', '2026-12', { isInv: true }),
        mk('T14', '2026-12-20 10:00:00', -40000, 'Shopping', 'expense', false, 'Approved', 'VALID', '2026-12', { isCardPay: true }),
        mk('T15', '2026-12-21 10:00:00', -30000, 'Shopping', 'void', false, 'Approved', 'VALID', '2026-12')
      ];
    })()
  };

  // Real GrowingTogether fixture converted to sheets!
  const appConfigRows = gtFixture.appConfigRows.map((r) => r.slice());
  if (opts.hidePersonal) {
    appConfigRows.forEach((r) => {
      if (r[0] === 'HIDE_PERSONAL_DATA') r[1] = 'true';
    });
  }
  const dobRows = [[], [], [], [], [], ['', opts.dob || '2026-11-14']];
  const gtSheets = {
    'APP CONFIG': appConfigRows,
    'SETUP & MASTER DATA': dobRows,
    'Immunisation Schedule': convertGtFixtureSheet(gtFixture.sheets['Immunisation Schedule'], 11, 12),
    'MASTER TIMELINE': convertGtFixtureSheet(gtFixture.sheets['MASTER TIMELINE'], 4, 5),
    'MEMORIES & MILESTONES': convertGtFixtureSheet(gtFixture.sheets['MEMORIES & MILESTONES'], 4, 5)
  };

  const yutoriSheets = {
    'Control_Center': [
      ['config_key', 'config_value'],
      ['TIME_ZONE', 'Asia/Kolkata'],
      ['DAILY_INTENTION', 'Make room for life.'],
      ['EXCLUDE_TEST_RECORDS', 'TRUE']
    ],
    'Activity_Config': [
      ['activity_id', 'enabled', 'target_unit', 'feature_flag'],
      ['WALK', true, 'COMPLETION', ''],
      ['READ', true, 'MINUTES', ''],
      ['SLEEP_LOG', true, 'HOURS', ''],
      ['WATER_INTAKE', true, 'LITRES', ''],
      ['MEDITATE', true, 'COMPLETION', ''],
      ['OLD_HABIT', false, 'COMPLETION', '']
    ],
    'Raw_Events': [
      ['event_id', 'local_date', 'event_type', 'activity_id', 'quality_status', 'source', 'is_test'],
      ['E1', nowIso, 'ACTIVITY_COMPLETION', 'WALK', 'VALID', 'WEB', false],
      ['E2', nowIso, 'ACTIVITY_COMPLETION', 'READ', 'VALID', 'WEB', false],
      // Missed MUST NOT count as completed!
      ['E3', nowIso, 'ACTIVITY_MISSED', 'MEDITATE', 'VALID', 'WEB', false],
      // Test & invalid MUST NOT count!
      ['E4', nowIso, 'ACTIVITY_COMPLETION', 'MEDITATE', 'VALID', 'TEST_UNIT', false],
      ['E5', nowIso, 'ACTIVITY_COMPLETION', 'MEDITATE', 'VALID', 'WEB', true],
      ['E6', nowIso, 'ACTIVITY_COMPLETION', 'MEDITATE', 'INVALID', 'WEB', false],
      // Earlier day in 7d window
      ['E7', '2026-12-24', 'ACTIVITY_COMPLETION', 'WALK', 'VALID', 'WEB', false]
    ],
    'Health_Daily_Metrics': [
      ['local_date', 'sleep_hours', 'water_litres', 'source', 'is_test'],
      [nowIso, 7.5, '', 'APPLE_HEALTH', false],
      ['2026-12-25', 8.0, 2.5, 'APPLE_HEALTH', false]
    ],
    'Commitments': [
      ['task_id', 'local_date', 'status'],
      ['YUT-T-1', nowIso, 'OPEN'],
      ['YUT-T-2', '2026-12-28', 'OPEN'],
      ['YUT-T-3', nowIso, 'COMPLETED']
    ]
  };

  return {
    FINORA_ID: makeWorkbook(finoraSheets),
    FAMILY_ID: makeWorkbook(gtSheets),
    YUTORI_ID: makeWorkbook(yutoriSheets)
  };
}

function createBridgeContext(propsObj, workbooks) {
  // Keep time-sensitive fixture assertions independent of the CI runner's clock.
  class FixtureDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-12-26T06:00:00Z'])); }
    static now() { return Date.parse('2026-12-26T06:00:00Z'); }
  }
  const propsStore = Object.assign({}, propsObj);
  const cacheStore = {};
  const ctx = {
    console: { log: () => {}, warn: () => {}, error: () => {} },
    Date: FixtureDate, Math, Number, String, Boolean, Array, Object, JSON, RegExp, parseInt, parseFloat, isNaN,
    PropertiesService: {
      getScriptProperties: () => ({
        getProperties: () => ({ ...propsStore }),
        getProperty: (k) => (Object.prototype.hasOwnProperty.call(propsStore, k) ? propsStore[k] : null),
        setProperty: (k, v) => { propsStore[k] = String(v); }
      })
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => cacheStore[k] || null,
        put: (k, v) => { cacheStore[k] = String(v); }
      })
    },
    SpreadsheetApp: {
      openById: (id) => {
        if (!workbooks[id]) throw new Error('Sheet not found: ' + id);
        return workbooks[id];
      }
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (txt) => ({
        _text: txt,
        setMimeType: function () { return this; }
      })
    },
    Utilities: {
      getUuid: () => '12345678-1234-4234-8234-1234567890ab',
      DigestAlgorithm: { SHA_256: 'SHA-256' },
      computeDigest: () => Array.from({ length: 32 }, (_, i) => i),
      formatDate: (d, _tz, pat) => {
        const ist = new Date(d.getTime() + 5.5 * 3600000).toISOString();
        if (pat === 'yyyy-MM-dd') return ist.slice(0, 10);
        if (pat === 'yyyy-MM-dd HH:mm:ss') return ist.slice(0,19).replace('T',' ');
        if (pat === 'H') return String(parseInt(ist.slice(11, 13), 10));
        if (pat === 'MMMM') {
          return ['January','February','March','April','May','June','July','August','September','October','November','December'][parseInt(ist.slice(5, 7), 10) - 1];
        }
        return ist;
      }
    },
    UrlFetchApp: { fetch: () => { throw new Error('Should not call UrlFetchApp in read-only tests!'); } }
  };
  vm.createContext(ctx);
  vm.runInContext(bridgeCode, ctx, { filename: 'Bridge.gs' });
  return ctx;
}

// ============================================================================
// Run Bridge.gs Assertions
// ============================================================================

const SECRET = 'a'.repeat(64);
const baseProps = {
  ORBIT_TOKEN: SECRET,
  FINORA_SHEET_ID: 'FINORA_ID',
  FINORA_MONTHLY_CAP: '60000',
  FINORA_UNPAID_COMMITMENTS: '5000',
  FAMILY_SHEET_ID: 'FAMILY_ID',
  CHILD_NAME: 'Demo Child',
  YUTORI_SHEET_ID: 'YUTORI_ID',
  TZ: 'Asia/Kolkata'
};

// Test 1: doGet leaks nothing
const ctx1 = createBridgeContext(baseProps, buildTestWorkbooks());
const getOut = JSON.parse(ctx1.doGet()._text);
assert.strictEqual(getOut.ok, true);
assert.strictEqual(getOut.finora, undefined);

// Test 2: Unauthorized token rejected
const badOut = JSON.parse(ctx1.doPost({ postData: { contents: JSON.stringify({ action: 'snapshot', token: 'wrong' }) } })._text);
assert.strictEqual(badOut.ok, false);
assert.strictEqual(badOut.error, 'UNAUTHORIZED');

// Test 3: Valid snapshot computes REAL repo math accurately
const fixedNow = new Date('2026-12-26T06:00:00Z'); // 2026-12-26 11:30 IST
const snap = ctx1.buildOrbitSnapshot_(ctx1.PropertiesService.getScriptProperties(), false);
// Force deterministic date check using readFinora_/readFamily_/readYutori_ with fixedNow
const f = ctx1.readFinora_(ctx1.PropertiesService.getScriptProperties(), 'Asia/Kolkata', fixedNow);
assert.equal(f.dailyNet.length, 31);
assert.ok(f.dailyNet.slice(0,26).every(Number.isFinite));
assert.ok(f.dailyNet.slice(26).every(value => value === null));
assert.ok(f.dailyNet.some(value => value > 0));
assert.equal(f.paymentDueToday, false, 'An unpaid total alone is not a dated reminder');
assert.equal(f.paymentInDays, null);
for (const [date, hideIncome, due, days] of [
  ['2026-12-26',false,true,0], ['2026-12-25',false,false,null],
  ['2026-12-28',false,false,2], ['2026-12-26',true,false,null]
]) {
  const bridge = createBridgeContext({...baseProps, FINORA_NEXT_PAYMENT_DATE:date},buildTestWorkbooks({hideIncome}));
  const bill = bridge.readFinora_(bridge.PropertiesService.getScriptProperties(),'Asia/Kolkata',fixedNow);
  assert.equal(bill.paymentDueToday,due);
  assert.equal(bill.paymentInDays, days);
}
// Same three side-by-side Config tables as FINORA. Only the schedule should leave the reader.
{
  const scheduled = (items, extra = {}, hide = false) => {
    const rows = [Array(17).fill('').concat(['Merchant / Obligation','Category','Cadence','Typical Amount',
      'Estimated Monthly','Estimated Annual','Payment Account / Evidence','Next Payment Date',
      'Payment Mode','Start Date','End Date','Verification Status'])];
    for (const [date, cadence='Monthly', status='Confirmed', start='', end=''] of items) {
      rows.push(Array(17).fill('').concat(['Secret payee','Bills',cadence,2000,2000,24000,'',date,'',start,end,status]));
    }
    if (hide) rows.push(['PFIS_HIDE_INCOME', 'TRUE']);
    const books = buildTestWorkbooks();
    const original = books.FINORA_ID.getSheetByName;
    books.FINORA_ID.getSheetByName = name => name === 'Config' ? makeSheet(rows) : original(name);
    const c = createBridgeContext({...baseProps,...extra}, books);
    const result = c.readFinora_(c.PropertiesService.getScriptProperties(), 'Asia/Kolkata', fixedNow);
    assert.ok(!JSON.stringify(result).includes('Secret payee'));
    assert.equal(result.safeToSpend, hide ? null : f.safeToSpend);
    return result;
  };
  const items = [['2026-12-26','Monthly','Unconfirmed'], ['2026-12-26','Monthly','Excluded'],
    ['2026-12-26','Monthly','Confirmed','','2026-12-25'], ['2026-12-26','Monthly','Confirmed','2027-01-01'],
    ['2026-12-31'], ['28/12/2026'], ['28/12/2026']];
  assert.equal(scheduled(items,{FINORA_NEXT_PAYMENT_DATE:'2026-12-26'}).paymentInDays, 2);
  assert.equal(scheduled(items,{},true).paymentInDays, null);
  assert.equal(scheduled([['2026-11-26']]).paymentDueToday, true);
  assert.equal(scheduled([['2026-09-28','Quarterly']]).paymentInDays, 2);
  assert.equal(scheduled([['2025-12-27','Yearly']]).paymentInDays, 1);
  assert.equal(scheduled([['2026-12-25','Once'],['2026-02-30'],['']]).paymentInDays, null);
  assert.equal(scheduled([['2027-01-02']]).paymentInDays, 7);
  assert.equal(ctx1.nextScheduledDate_('2024-01-31','monthly','2024-02-01'), '2024-02-29');
  assert.equal(ctx1.nextScheduledDate_('2024-01-31','monthly','2024-03-01'), '2024-03-31');
}
assert.strictEqual(f.ok, true);
// Spent = 18000 + 9500 + 4200 - 1200 (refund) + 500 (cross-month budget shift) = 31000
// (excludes card_payment 25000, transfer 10000, rejected duplicate 9500!)
assert.strictEqual(f.spent, 31000, 'FINORA spent must exclude transfers, card settlements, duplicates & apply refunds/budget-month shifts');
assert.strictEqual(f.safeToSpend, 60000 - 31000 - 5000); // 24000
assert.strictEqual(f.pendingReviewCount, 3); // T3 + T9 + T11 (DUPLICATE_CANDIDATE)
assert.strictEqual(f.topCategory.name, 'Housing');
assert.strictEqual(f.burnSeries.length, 31);
assert.ok(f.burnSeries[0] >= f.burnSeries[f.dayOfMonth - 1], 'FINORA burn-down curve MUST slope downward as money is spent!');
assert.strictEqual(typeof f.burnDeltaPct, 'number');
assert.strictEqual(f.remainingPct + f.usedPct, 100, 'remainingPct + usedPct must equal 100');
assert.strictEqual(f.expectedRemainingPct + f.expectedPct, 100);
assert.strictEqual(typeof f.projectedMonthEnd, 'number');
assert.strictEqual(typeof f.projectedDelta, 'number');
assert.ok(typeof f.moodLabel === 'string' && f.moodLabel.length > 0);
if (f.projectedDelta < 0) {
  assert.notStrictEqual(f.paceState, 'calm', 'FINORA paceState MUST NEVER be calm when projected over budget!');
  assert.notStrictEqual(f.moodLabel, 'On pace');
}

const g = ctx1.readFamily_(ctx1.PropertiesService.getScriptProperties(), 'Asia/Kolkata', fixedNow);
assert.strictEqual(g.ok, true);
assert.strictEqual(g.childName, 'Demo Child');
assert.strictEqual(g.ageLabel, '6 weeks old'); // 2026-11-14 -> 2026-12-26 = 42 days = 6 weeks
assert.strictEqual(g.ageShort, '6w');
assert.strictEqual(g.prepStatus, 'overdue');
assert.ok(typeof g.prepAction === 'string' && g.prepAction.length > 0);
assert.strictEqual(g.doneVaccines, 1); // BCG done from REAL fixture
assert.strictEqual(g.totalVaccines, 2); // BCG + Pentavalent-1
assert.strictEqual(g.nextTitle, 'Pentavalent-1');
assert.strictEqual(g.statusTone, 'overdue'); // 2025-03-01 is overdue relative to 2026-12-26
assert.strictEqual(g.careSeason, 'beacon');
assert.strictEqual(g.memoryCount, 1);
assert.strictEqual(g.memoryDays.length, 30);
assert.strictEqual(g.memoryDays.reduce((a,b)=>a+b,0),0, 'Older memories stay outside the map');
assert.strictEqual(g.latestMemoryTitle, 'First Big Smile');
assert.strictEqual(g.timelineOverdue, 1);

const y = ctx1.readYutori_(ctx1.PropertiesService.getScriptProperties(), 'Asia/Kolkata', fixedNow);
assert.strictEqual(y.ok, true);
// WALK + READ (Raw_Events) + SLEEP_LOG (Health_Daily_Metrics) = 3; MISSED/TEST/INVALID excluded!
assert.strictEqual(y.completedToday, 3, 'YUTORI must exclude MISSED, TEST, and INVALID events and include Health_Daily_Metrics!');
assert.strictEqual(y.dailyGoal, 5); // 5 enabled activities (OLD_HABIT disabled)
assert.strictEqual(y.openTasks, 2);
assert.strictEqual(y.dueTodayTasks, 1);
assert.strictEqual(y.rhythm7d.length, 7);
assert.strictEqual(y.rhythm7d[6], 3);
assert.strictEqual(y.rhythm7d[5], 2); // Dec 25: sleep + water
assert.strictEqual(y.rhythm7d[4], 1); // Dec 24: walk
assert.strictEqual(y.rhythm30d.length, 30);
assert.deepStrictEqual(Array.from(y.rhythm30d.slice(-7)), Array.from(y.rhythm7d));
assert.strictEqual(y.streakDays, 3); // Dec 24, 25, 26 consecutive
assert.strictEqual(y.deltaVsPrevWeek, 6); // 6 active logs in last 7d vs 0 prior 7d
assert.strictEqual(y.todayState, 'flowing');
assert.ok(Array.isArray(y.remainingActivities) && y.remainingActivities.includes('Meditate'), 'Must return exact remaining unlogged habits!');

// Test 3b: Deterministic Action Queue priority & zero double-negatives / double words
const queue = ctx1.buildActionQueue_(f, g, y);
assert.ok(Array.isArray(queue) && queue.length >= 1 && queue.length <= 3);
assert.strictEqual(queue[0].world, 'GROWING', 'Overdue care visit must top the action queue!');
queue.forEach((a) => {
  assert.ok(!/-₹/.test(a.text), 'No double-negative -₹ amounts allowed in action queue: ' + a.text);
  assert.ok(!/pace\s+over\s+pace/i.test(a.text), 'No duplicate word "Pace over pace": ' + a.text);
});

// Test 3c: GrowingTogether shortVaccineName_ & wordEllipsis_ & inactive status rules
assert.strictEqual(ctx1.shortVaccineName_('DTWp-1 / DTaP-1 + IPV-1 + Hib-1 (or 6-in-1 Hexavalent)'), 'DTWp-1 +2');
assert.strictEqual(ctx1.wordEllipsis_('Complete PFIS v1.0.2 dashboard verification', 34), 'Complete PFIS v1.0.2 dashboard…');
const immCheck = ctx1.summarizeImmunisations_([
  { 'Vaccine Name': 'BCG', 'Done': false, 'Given Date': '2026-11-15', '🔒 Status': 'Pending' }, // Given Date => Done!
  { 'Vaccine Name': 'Alt-Brand', 'Done': false, '🔒 Status': 'Superseded' }, // Inactive!
  { 'Vaccine Name': 'Optional-X', 'Done': false, '🔒 Status': 'Optional' }, // Inactive!
  { 'Vaccine Name': 'Skipped-Y', 'Done': false, '🔒 Status': 'Upcoming', 'Opted Channel': 'Skipped / N/A' }, // Inactive!
  { 'Vaccine Name': 'Cond-Z', 'Done': false, '🔒 Status': 'Conditional' }, // Inactive!
  { 'Vaccine Name': 'DTWp-1 / DTaP-1 + IPV-1 + Hib-1 (or 6-in-1 Hexavalent)', 'Done': false, '🔒 Due Date': '2026-12-29', '🔒 Status': 'Upcoming' }
], '2026-12-26', 'Asia/Kolkata', false);
assert.strictEqual(immCheck.total, 2, 'Inactive/superseded/conditional/optional/skipped vaccines must be excluded!');
assert.strictEqual(immCheck.done, 1, 'Non-empty Given Date must count as done!');
assert.strictEqual(immCheck.nextVisit.summaryTitle, 'DTWp-1 +2');

// Test 3d: Never produce "Pace over pace" when paceState === 'over'
const overFinora = Object.assign({}, f, { pendingReviewCount: 0, paceState: 'over', moodLabel: 'Over pace', projectedDelta: -403757 });
const overQueue = ctx1.buildActionQueue_(overFinora, { ok: true, overdueCount: 0, daysUntil: 30 }, { ok: true, completedToday: 5, dailyGoal: 5, dueTodayTasks: 0 });
assert.strictEqual(overQueue[0].text.startsWith('Over pace —'), true, 'Expected "Over pace —", got: ' + overQueue[0].text);

// The ledger may be sorted either way and a bank import can arrive late.
const ledgerBooks = buildTestWorkbooks();
const originalLedger = ledgerBooks.FINORA_ID.getSheetByName('Transaction Log').getDataRange().getValues();
const ledgerRows = [originalLedger[0]];
function ledgerEntry(id, date, amount, type='expense', flag='VALID') {
  const row = originalLedger[2].slice();
  row[0] = row[5] = id;
  row[1] = date;
  row[2] = amount;
  row[8] = type;
  if (type === 'transfer') row[13] = true;
  row[26] = flag;
  ledgerRows.push(row);
}
ledgerEntry('Morning', '26/12/2026 09:45', -10);
ledgerEntry('Bank', '2026-12-26 10:11:50', -12);
ledgerEntry('Card', '2026-12-26 10:11:40', -120, 'card_payment');
ledgerEntry('Own', new ctx1.Date('2026-12-26T04:41:45Z'), -250, 'transfer');
ledgerEntry('Earlier', '2026-12-26 9:25 AM', -1);
ledgerEntry('Tomorrow', '2026-12-27', -1);
ledgerEntry('Duplicate', '2026-12-26 10:14:00', -30, 'expense', 'DUPLICATE');
ledgerEntry('Void', '2026-12-26 10:16:00', -2, 'void');
ledgerEntry('Unconfirmed', '2026-12-26 10:16:00', -2, 'expense', 'PROVISIONAL');
const originalFin = ledgerBooks.FINORA_ID;
ledgerBooks.FINORA_ID = {getSheetByName: name => name === 'Transaction Log' ? makeSheet(ledgerRows) : originalFin.getSheetByName(name)};
const ledgerBridge = createBridgeContext(baseProps, ledgerBooks);
const readLedger = force => JSON.parse(ledgerBridge.doPost({postData:{contents:JSON.stringify({token:SECRET,force})}})._text);
const oldList = readLedger(false);
assert.deepEqual(oldList.finora.recentTxns.map(t=>t.id), ['BANK','OWN','CARD']);
assert.equal(oldList.finora.recentTxns[1].timeShort,'10:11');
assert.equal(oldList.finora.recentTxns[1].category,'Transfer');
assert.equal(oldList.finora.recentTxns[2].category,'Card payment');
assert.equal(oldList.finora.dailyNet[25],23,'Transfers and card payments do not inflate spending');
ledgerEntry('New capture','2026-12-26 10:50:00',-55,'expense','NEEDS_REVIEW');
ledgerEntry('Backfill','2026-12-23 20:00:00',-3);
assert.equal(readLedger(false).finora.recentTxns[0].id,'BANK');
assert.deepEqual(readLedger(true).finora.recentTxns.map(t=>t.id),['NEW CAPTURE','BANK','OWN']);
assert.equal(readLedger(false).finora.recentTxns[0].id,'NEW CAPTURE');
const localStamp = value => ctx1.transactionStamp_(value,'Asia/Kolkata');
assert.equal(localStamp('2026-12-25T23:10:00Z').day,'2026-12-26');
assert.equal(localStamp('26/12/2026 8:13 PM').clock,'20:13:00');
assert.equal(localStamp(46000.75).clock,'18:00:00');

// Water saved by Quick Capture must survive refresh, without counting mirrored data twice.
{
  const books = buildTestWorkbooks();
  const original = books.YUTORI_ID;
  const raw = original.getSheetByName('Raw_Events').getDataRange().getValues();
  const health = original.getSheetByName('Health_Daily_Metrics').getDataRange().getValues();
  raw[0].push('metric_code','value_number','idempotency_key');
  const drink = (id,qty,source='ORBIT_QUICK') => raw.push([id,'2026-12-26','ACTIVITY_OBSERVATION',
    'WATER_INTAKE','VALID',source,false,'WATER_LITRES',qty,id]);
  books.YUTORI_ID = {getSheetByName: name => name === 'Raw_Events' ? makeSheet(raw) :
    name === 'Health_Daily_Metrics' ? makeSheet(health) : original.getSheetByName(name)};
  const bridge = createBridgeContext(baseProps,books);
  const daily = () => bridge.readYutori_(bridge.PropertiesService.getScriptProperties(),'Asia/Kolkata',fixedNow);
  assert.equal(daily().waterToday,null);
  drink('A',0.5); drink('A',0.5); drink('B',0.25); drink('C',1,'TEST_UNIT');
  assert.equal(daily().waterToday,0.75);
  health[1][2]=0.75;
  assert.equal(daily().waterToday,0.75);
  assert.equal(daily().completedToday,4);
}
const singleBrief = ctx1.buildDeterministicBrief_(null,null,{ok:true,dueTodayTasks:1,dueTaskTitles:['Walk']},'Asia/Kolkata',fixedNow);
assert.equal(singleBrief.headline,'1 action needs attention');

// Test 3e: Pass-through isolation ([PASS-THROUGH] tag & FINORA_EXCLUDE_TXN_IDS) + disposable_income cap!
const ptProps = Object.assign({}, baseProps, { FINORA_MONTHLY_CAP: '', FINORA_UNPAID_COMMITMENTS: '0', FINORA_EXCLUDE_TXN_IDS: 'PT-OUT-1,PT-IN-1' });
const ptCtx = createBridgeContext(ptProps, {
  FINORA_ID: makeWorkbook({
    'Config': [['Key', 'Value'], ['PFIS_HIDE_INCOME', 'FALSE']],
    'Monthly Summary': [['Month', 'Income', 'Expenses'], ['2026-12', 100000, 40000]],
    'Transaction Log': (() => {
      const h = new Array(41).fill('');
      h[0] = 'Transaction ID'; h[1] = 'DateTime'; h[2] = 'Amount'; h[6] = 'Category';
      h[7] = 'User Notes'; h[8] = 'Type'; h[14] = 'Needs Review'; h[19] = 'Review Status';
      h[26] = 'Validation Flag'; h[35] = 'Is Investment'; h[39] = 'Budget Month';
      const mk = (id, amt, cat, type, note = '', isInv = false) => {
        const r = new Array(41).fill('');
        r[0] = id; r[1] = '2026-12-10 12:00:00'; r[2] = amt; r[6] = cat; r[7] = note;
        r[8] = type; r[14] = false; r[19] = 'Approved'; r[26] = 'VALID'; r[35] = isInv; r[39] = '2026-12';
        return r;
      };
      return [
        h,
        mk('INC-1', 100000, 'Income', 'income'),
        mk('INV-1', -20000, 'Investment & savings', 'investment', '', true),
        mk('EMI-1', -15000, 'Debt Service', 'expense'),
        mk('EXP-1', -25000, 'Housing & utilities', 'expense'),
        // Paid on behalf of family via FINORA_EXCLUDE_TXN_IDS
        mk('PT-OUT-1', -150000, 'Shopping', 'expense', 'phone for family'),
        mk('PT-IN-1', 130000, 'Debt Service', 'transfer', 'repayment'),
        // Tagged [PASS-THROUGH] in User Notes
        mk('PT-TAG-1', -5000, 'Shopping', 'expense', '[PASS-THROUGH] booked tickets')
      ];
    })()
  }),
  FAMILY_ID: buildTestWorkbooks().FAMILY_ID,
  YUTORI_ID: buildTestWorkbooks().YUTORI_ID
});
const ptf = ptCtx.readFinora_(ptCtx.PropertiesService.getScriptProperties(), 'Asia/Kolkata', fixedNow);
assert.strictEqual(ptf.capSource, 'disposable_income', 'Should derive disposable income when FINORA_MONTHLY_CAP is blank');
assert.strictEqual(ptf.budgetCap, 65000, '100k income - 20k SIP - 15k EMI = 65k disposable pool');
assert.strictEqual(ptf.spent, 25000, 'Pass-through rows must NOT inflate personal spending!');
assert.strictEqual(ptf.passThroughOpen, 25000, '(150k + 5k) - 130k = 25k pass-through still open');
assert.strictEqual(ptf.safeToSpend, 40000, '65k pool - 25k personal = 40k left');

// Test 4: Privacy flags (PFIS_HIDE_INCOME + HIDE_PERSONAL_DATA) redact server-side!
const ctxPriv = createBridgeContext(baseProps, buildTestWorkbooks({ hideIncome: true, hidePersonal: true }));
const fp = ctxPriv.readFinora_(ctxPriv.PropertiesService.getScriptProperties(), 'Asia/Kolkata', fixedNow);
assert.strictEqual(fp.hidden, true);
assert.strictEqual(fp.safeToSpend, null);
assert.strictEqual(fp.projectedDelta, null);
assert.strictEqual(fp.burnSeries.length, 0);
const gp = ctxPriv.readFamily_(ctxPriv.PropertiesService.getScriptProperties(), 'Asia/Kolkata', fixedNow);
assert.strictEqual(gp.hidden, true);
assert.strictEqual(gp.childName, 'Little one');
assert.strictEqual(gp.ageLabel, '');
assert.strictEqual(gp.latestMemoryTitle, '');
assert.strictEqual(gp.nextTitle, 'Care visit scheduled');

// Test 5: Cache hit works via doPost
const firstPost = JSON.parse(ctx1.doPost({ postData: { contents: JSON.stringify({ action: 'snapshot', world: 'all', token: SECRET }) } })._text);
const secondPost = JSON.parse(ctx1.doPost({ postData: { contents: JSON.stringify({ action: 'snapshot', world: 'finora', token: SECRET }) } })._text);
assert.strictEqual(firstPost.ok, true);
assert.strictEqual(secondPost.ok, true);
assert.strictEqual(secondPost.cached, true);
assert.strictEqual(secondPost.family, undefined); // filtered to requested world only!

// Test 6: action=brief returns concise action-first summary, zero double-negatives & respects private redaction
const briefPost = JSON.parse(ctx1.doPost({ postData: { contents: JSON.stringify({ action: 'brief', token: SECRET }) } })._text);
assert.strictEqual(briefPost.ok, true);
assert.ok(typeof briefPost.text === 'string' && briefPost.text.includes('FINORA:') && briefPost.text.includes('YUTORI:'));
assert.ok(!/-₹[\d,.]+\s*proj\.\s*over/i.test(briefPost.text), 'Must NEVER produce double-negative -₹ over!');

const briefPrivPost = JSON.parse(ctx1.doPost({ postData: { contents: JSON.stringify({ action: 'brief', private: true, token: SECRET }) } })._text);
assert.strictEqual(briefPrivPost.ok, true);
assert.ok(!briefPrivPost.text.includes('₹'), 'Private brief must NOT leak ₹ amounts!');

// Malformed and unauthorized requests must not reach a workbook.
const boundary = createBridgeContext(baseProps, buildTestWorkbooks());
let opens = 0;
const originalOpen = boundary.SpreadsheetApp.openById;
boundary.SpreadsheetApp.openById = id => { opens++; return originalOpen(id); };
const post = body => JSON.parse(boundary.doPost({postData: {contents: JSON.stringify(body)}})._text);
for (const bad of [null, [], {token:[SECRET]}, {token:SECRET, action:'delete'},
  {token:SECRET, world:'other'}, {token:SECRET, private:'false'}, {token:SECRET, force:1},
  {token:SECRET, extra:true}, {token:SECRET, action:'brief', world:'family'}, {token:'x'.repeat(4097)}]) {
  assert.equal(post(bad).ok, false);
}
assert.equal(post({action:'ping',token:SECRET}).ok, true);
assert.equal(opens, 0);
assert.equal(secondPost.brief, undefined);
assert.equal(briefPrivPost.brief, undefined);
assert.equal(post({token:SECRET}).cached, false);
const firstReads = opens;
assert.equal(post({token:SECRET}).cached, true);
assert.equal(opens, firstReads);
boundary.PropertiesService.getScriptProperties().setProperty('FINORA_HIDE_INCOME', 'true');
const restricted = post({token:SECRET});
assert.equal(restricted.finora.hidden, true);
assert.equal(restricted.finora.safeToSpend, null);
assert.equal(restricted.cached, false);
const debugLines = [];
boundary.console.log = msg => debugLines.push(String(msg));
boundary.rotateKey();
assert.ok(!debugLines.join('').includes(boundary.PropertiesService.getScriptProperties().getProperty('ORBIT_TOKEN')));
assert.equal(post({token:SECRET}).error, 'UNAUTHORIZED');

const strict = createBridgeContext({...baseProps, FINORA_HIDE_INCOME:'FALSE', FAMILY_HIDE_PERSONAL:'FALSE'},
  buildTestWorkbooks({hideIncome:true,hidePersonal:true}));
const masked = JSON.parse(strict.doPost({postData:{contents:JSON.stringify({token:SECRET})}})._text);
assert.equal(masked.finora.hidden, true);
assert.equal(masked.family.hidden, true);
assert.strictEqual(masked.family.memoryDays, null);
assert.strictEqual(masked.finora.dailyNet, null);
assert.equal(masked.family.childName, 'Little one');

// Test 8: Gemini Structured Outputs validator & schema-first refresh
assert.strictEqual(ctx1.validateAiBriefPayload_(null), null);
assert.strictEqual(ctx1.validateAiBriefPayload_({ headline: '' }), null);
const cleanedBrief = ctx1.validateAiBriefPayload_({
  headline: 'Focus on "water"\ntonight',
  moneyStory: 'Spend ₹1,200 less this week',
  rhythmStory: 'Short sleep noted today',
  gentlePrompt: 'Notice one calm moment',
  focusWorld: 'INVALID_ENUM'
}, { hideCurrency: true });
assert.strictEqual(cleanedBrief.focusWorld, 'ALL');
assert.strictEqual(cleanedBrief.moneyStory, '');
assert.ok(!cleanedBrief.headline.includes('\n') && !cleanedBrief.headline.includes('"'));

const aiCtx = createBridgeContext({ ...baseProps, GEMINI_ENABLED: 'true', GEMINI_API_KEY: 'test-key-synthetic' }, buildTestWorkbooks());
let capturedAiPayload = null;
aiCtx.UrlFetchApp.fetch = (url, opts) => {
  capturedAiPayload = JSON.parse(opts.payload);
  return {
    getResponseCode: () => 200,
    getContentText: () => JSON.stringify({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              headline: 'Close one small habit tonight',
              moneyStory: 'Dining drives this week tightness',
              rhythmStory: 'Good sleep supports evening consistency',
              gentlePrompt: 'Keep records ready for upcoming visit',
              focusWorld: 'YUTORI'
            })
          }]
        }
      }]
    })
  };
};
const aiSnap = aiCtx.buildOrbitSnapshot_(aiCtx.PropertiesService.getScriptProperties(), false);
assert.strictEqual(aiCtx.maybeRefreshAiBrief_(aiCtx.PropertiesService.getScriptProperties(), aiSnap), true);
assert.strictEqual(capturedAiPayload.generationConfig.responseMimeType, 'application/json');
assert.ok(capturedAiPayload.generationConfig.responseSchema.properties.moneyStory);
assert.strictEqual(aiSnap.brief.source, 'gemini');
assert.strictEqual(aiSnap.brief.focusWorld, 'YUTORI');
assert.ok(aiSnap.brief.moneyStory.includes('Dining'));
assert.ok('stepsToday' in aiSnap.yutori);
assert.ok(['calm', 'focused', 'alert', 'celebrate'].includes(aiSnap.brief.sceneMood));

// Test 9: Night-Sleep quiet hours guard skips warmCache safely
const qCtx = createBridgeContext({ ...baseProps, QUIET_HOURS_ENABLED: 'TRUE', QUIET_START_HR: '0', QUIET_END_HR: '23' }, buildTestWorkbooks());
const qRes = qCtx.warmCache();
assert.strictEqual(qRes.skipped, true);
assert.strictEqual(qRes.reason, 'QUIET_HOURS');

// Test 10: Centralized ORBIT_DEFAULTS, typed property helpers & initDefaultProperties()
const minimalCtx = createBridgeContext({
  ORBIT_TOKEN: baseProps.ORBIT_TOKEN,
  FINORA_SHEET_ID: baseProps.FINORA_SHEET_ID,
  FAMILY_SHEET_ID: baseProps.FAMILY_SHEET_ID,
  YUTORI_SHEET_ID: baseProps.YUTORI_SHEET_ID,
  LIMIT: '60000'
}, buildTestWorkbooks());
const minVerify = minimalCtx.verify();
assert.strictEqual(minVerify.tz, 'Asia/Kolkata');
assert.strictEqual(minVerify.aiEnabled, false);
assert.strictEqual(minVerify.quietHoursEnabled, false);
assert.ok(minVerify.usingDefaults.includes('CACHE_TTL_SEC'));
assert.ok(!minVerify.usingDefaults.includes('FINORA_MONTHLY_CAP'), 'LIMIT alias must count as configured');
const minProps = minimalCtx.PropertiesService.getScriptProperties();
assert.strictEqual(minimalCtx.getBoolProp_(minProps, 'UNSET_FLAG', true), true);
minProps.setProperty('UNSET_FLAG', 'NO');
assert.strictEqual(minimalCtx.getBoolProp_(minProps, 'UNSET_FLAG', true), false);
assert.strictEqual(minimalCtx.getIntProp_(minProps, 'BAD_INT', 2700, 60, 21600), 2700);
assert.strictEqual(minimalCtx.getNumProp_(minProps, 'CUR_NUM', 0, 0), 0);
minProps.setProperty('CUR_NUM', '₹12,500');
assert.strictEqual(minimalCtx.getNumProp_(minProps, 'CUR_NUM', 0, 0), 12500);
minProps.setProperty('GEMINI_ENABLED', 'TRUE');
const seedRes = minimalCtx.initDefaultProperties();
assert.strictEqual(minProps.getProperty('GEMINI_ENABLED'), 'TRUE', 'Must never overwrite existing flag');
assert.strictEqual(minProps.getProperty('CACHE_TTL_SEC'), '2700');
assert.strictEqual(minProps.getProperty('QUIET_HOURS_ENABLED'), 'FALSE');
assert.strictEqual(minProps.getProperty('GEMINI_API_KEY'), null, 'Must never seed secrets');
assert.strictEqual(minProps.getProperty('FINORA_EXCLUDE_TXN_IDS'), null, 'Must never seed empty-string property');
assert.ok(seedRes.seeded.includes('CARE_TAB'));
assert.strictEqual(seedRes.skippedEmpty.length, 0);

console.log('✓ Bridge.gs passed all calculation, fixture, privacy, brief, structured-AI, quiet-hours, defaults & caching tests!');

// ============================================================================
// 2. Mock Scriptable runtime & render ALL 40 widget permutations of Orbit.js
// ============================================================================

const renderedText = [];
function makeMockElement() {
  const el = {
    font: null, textColor: null, lineLimit: 0, minimumScaleFactor: 1,
    size: null, cornerRadius: 0, backgroundColor: null, backgroundImage: null,
    spacing: 0, refreshAfterDate: null, url: '',
    layoutHorizontally: () => {},
    layoutVertically: () => {},
    centerAlignContent: () => {},
    bottomAlignContent: () => {},
    centerAlignText: () => {},
    rightAlignText: () => {},
    setPadding: () => {},
    addSpacer: () => {},
    addStack: () => makeMockElement(),
    addText: (s) => { renderedText.push(String(s)); return Object.assign(makeMockElement(), { _text: String(s) }); }
  };
  return el;
}

class MockDrawContext {
  constructor() { this.size = null; this.opaque = false; this.respectScreenScale = true; this.drawnTexts = []; }
  setFont() {}
  setTextColor() {}
  drawText(t) { this.drawnTexts.push(String(t)); }
  setFillColor() {}
  setStrokeColor() {}
  setLineWidth() {}
  fillRect() {}
  fillEllipse() {}
  addPath() {}
  fillPath() {}
  strokePath() {}
  drawImageInRect() {}
  getImage() { return { mockImage: true }; }
}

class MockPath {
  move() {}
  addLine() {}
  addCurve() {}
  addRoundedRect() {}
  closeSubpath() {}
}

class MockColor {
  constructor(hex, alpha = 1) {
    const clean = hex.replace('#', '');
    this.red = parseInt(clean.slice(0, 2), 16) / 255;
    this.green = parseInt(clean.slice(2, 4), 16) / 255;
    this.blue = parseInt(clean.slice(4, 6), 16) / 255;
    this.alpha = alpha;
  }
}

async function testOrbitRenders() {
  // Use the same fetch, authorization and cache paths that run on the phone.
  const storage = new Map([['orbit.v2.url','https://script.google.com/macros/s/test/exec'], ['orbit.v2.token',SECRET]]);
  let calls = 0;
  let status = 200;
  const device = {
    config: { runsInWidget: true },
    Keychain: { contains:k=>storage.has(k), get:k=>storage.get(k), set:(k,v)=>storage.set(k,v), remove:k=>storage.delete(k) },
    Request: function(url) {
      assert.ok(!url.includes(SECRET));
      this.response = {statusCode:status};
      this.loadString = async () => {
        calls++;
        assert.equal(JSON.parse(this.body).token, SECRET);
        return JSON.stringify({...firstPost, generatedAt:new Date().toISOString()});
      };
    }
  };
  vm.createContext(device);
  vm.runInContext(orbitCode.slice(0, orbitCode.indexOf('// Scriptable supports top-level await.')), device);
  assert.ok(!device.validBridge('https://script.google.com.evil.invalid/macros/s/test/exec', SECRET));
  assert.ok(!device.validBridge('https://script.google.com/macros/s/test/dev', SECRET));
  assert.ok(!device.validAppUrl('https://user:pass@example.invalid/'));
  assert.equal((await device.loadSnapshotForWidget(false)).freshness, 'live');
  assert.equal((await device.loadSnapshotForWidget(false)).freshness, 'live');
  assert.equal(calls, 1);
  assert.ok(!storage.get('orbit.v4.snapshot').includes(SECRET));
  status = 503;
  assert.equal((await device.loadSnapshotForWidget(true)).freshness, 'stale');
  status = 403;
  assert.equal((await device.loadSnapshotForWidget(true)).snapshot, null);
  assert.equal(storage.has('orbit.v4.snapshot'), false);
  device.writeCache({...firstPost,generatedAt:'2000-01-01T00:00:00Z'});
  assert.equal(device.readCache(), null);
  assert.ok(!storage.has('orbit.v4.snapshot'));
  assert.equal(device.parseParam('family:unknown:amounts').showAmounts, false);
  // Multi-token, simulation & time-of-day OLED tests
  const simP = device.parseParam('deck:private,sim:21:30,card:2');
  assert.equal(simP.world, 'deck');
  assert.equal(simP.forcePrivate, true);
  assert.deepEqual(simP.simTime, { hour: 21, minute: 30 });
  assert.equal(simP.initialCard, 2);
  assert.equal(device.parseParam('deck,badtoken').forcePrivate, true);
  assert.equal(device.timeAtmosphere(7).period, 'dawn');
  assert.equal(device.timeAtmosphere(13).period, 'day');
  assert.equal(device.timeAtmosphere(19).period, 'dusk');
  assert.equal(device.timeAtmosphere(23).period, 'night');

  // Mindful finance & time-aware prioritization tests
  const mfWatch = device.mindfulFinance({ safeToSpend: 4648, dailyAllowance: 930, daysLeft: 5, paceState: 'watch' });
  assert.equal(mfWatch.overCap, false);
  assert.ok(mfWatch.targetDaily < 930 && mfWatch.bufferReserve === 930, 'Mindful guardrail must reserve 20% cushion');
  const mfOver = device.mindfulFinance({ safeToSpend: -1200, dailyAllowance: 0, daysLeft: 5, paceState: 'over' });
  assert.equal(mfOver.overCap, true);
  assert.equal(mfOver.heroText, 'Pause');
  const nightSort = device.prioritizeByTime(['Morning Reset', 'Night Reset', 'Newspaper'], 23);
  assert.equal(nightSort[0], 'Night Reset', 'Night mode must prioritize wind-down habits over morning ones');
  assert.equal(device.timeAtmosphere(23).focusTag, 'WIND-DOWN');

  // Verify Dinner-Deck state machine (single write per action, safe corrupt-JSON throw)
  const fsState = new Map();
  let stateWrites = 0;
  const mockFm = {
    libraryDirectory: () => '/lib',
    documentsDirectory: () => '/docs',
    joinPath: (...a) => a.join('/'),
    fileExists: (p) => fsState.has(p),
    createDirectory: () => {},
    readString: (p) => fsState.get(p),
    writeString: (p, v) => { stateWrites++; fsState.set(p, v); }
  };
  const stateCtx = {
    console, Date, Math, Number, String, Boolean, Array, Object, JSON, RegExp, parseInt, isFinite, encodeURIComponent,
    args: {},
    config: { runsInWidget: true },
    Script: { name: () => 'Orbit' },
    FileManager: { local: () => mockFm, iCloud: () => mockFm },
    Keychain: { contains: () => false, get: () => '', set: () => {}, remove: () => {} }
  };
  vm.createContext(stateCtx);
  vm.runInContext(orbitCode.slice(0, orbitCode.indexOf('// Scriptable supports top-level await.')), stateCtx);
  assert.equal(stateCtx.applyDeckAction('next', 0).index, 1);
  assert.equal(stateWrites, 1, 'applyDeckAction must write state at most once per tap!');
  assert.equal(stateCtx.applyDeckAction('details', 0).detail, true);
  assert.equal(stateCtx.applyDeckAction('back', 0).detail, false);
  assert.equal(stateCtx.applyDeckAction('prev', 0).index, 0);
  assert.equal(stateCtx.applyDeckAction('prev', 0).index, 3);
  assert.equal(stateCtx.applyDeckAction('next', 0).index, 0);
  // Corrupt state file must throw instead of silently overwriting
  fsState.set(stateCtx.deckStatePath(), '{broken');
  assert.throws(() => stateCtx.readDeckState({ index: 0, detail: false }));
  assert.equal(fsState.get(stateCtx.deckStatePath()), '{broken');

  const worlds = ['finora', 'family', 'yutori', 'brief'];
  const sizes = ['small', 'medium', 'accessoryCircular', 'accessoryRectangular', 'accessoryInline'];
  let rendered = 0;

  for (const world of worlds) {
    for (const size of sizes) {
      for (const priv of [false, true]) {
        renderedText.length = 0;
        let capturedWidget = null;
        const ctx = {
          console, Date, Math, Number, String, Boolean, Array, Object, JSON, RegExp, parseInt, isFinite,
          args: { widgetParameter: priv ? (world + ':private') : world },
          config: { runsInWidget: true, runsInApp: false, widgetFamily: size },
          Script: {
            setWidget: (w) => { capturedWidget = w; },
            complete: () => {}
          },
          ListWidget: function () { return makeMockElement(); },
          DrawContext: MockDrawContext,
          Path: MockPath,
          Color: MockColor,
          LinearGradient: function () {},
          Size: function (w, h) { this.w = w; this.h = h; },
          Point: function (x, y) { this.x = x; this.y = y; },
          Rect: function (x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; },
          Font: {
            systemFont: (n) => n, regularSystemFont: (n) => n, mediumSystemFont: (n) => n,
            semiboldSystemFont: (n) => n, boldSystemFont: (n) => n
          },
          Keychain: { contains: () => false, get: () => '', set: () => {} },
          FileManager: {
            iCloud: () => ({ documentsDirectory: () => '/tmp', joinPath: (...a) => a.join('/'), fileExists: () => false }),
            local: () => ({ documentsDirectory: () => '/tmp', joinPath: (...a) => a.join('/'), fileExists: () => false })
          },
          Request: function () { this.response = { statusCode: 200 }; this.loadString = async () => JSON.stringify({ ok: false }); this.loadJSON = async () => ({ ok: false }); },
          Alert: function () {}
        };
        vm.createContext(ctx);
        await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', ctx, { filename: 'Orbit.js' });
        assert.ok(capturedWidget, `Widget did not render for ${world}/${size}/private=${priv}`);
        assert.ok(!renderedText.includes('Unlock to refresh Orbit'), 'A caught render failure is not a passing layout');
        if (priv || size.startsWith('accessory')) assert.doesNotMatch(renderedText.join(' '), /₹|Aria|Water|Read,|Dining/);
        rendered++;
      }
    }
  }
  // Also verify Shortcut brief-text & brief-text:private modes
  for (const param of ['brief-text', 'brief-text:private']) {
    let shortcutOut = null;
    const sCtx = {
      console, Date, Math, Number, String, Boolean, Array, Object, JSON, RegExp, parseInt, isFinite,
      args: { widgetParameter: param },
      config: { runsInWidget: false, runsInApp: false, widgetFamily: 'medium' },
      Script: { setWidget: () => {}, setShortcutOutput: (t) => { shortcutOut = t; }, complete: () => {} },
      ListWidget: function () { return makeMockElement(); },
      DrawContext: MockDrawContext, Path: MockPath, Color: MockColor,
      LinearGradient: function () {},
      Size: function (w, h) { this.w = w; this.h = h; },
      Point: function (x, y) { this.x = x; this.y = y; },
      Rect: function (x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; },
      Font: { systemFont: (n) => n, regularSystemFont: (n) => n, mediumSystemFont: (n) => n, semiboldSystemFont: (n) => n, boldSystemFont: (n) => n },
      Keychain: { contains: () => false, get: () => '', set: () => {} },
      FileManager: {
        iCloud: () => ({ documentsDirectory: () => '/tmp', joinPath: (...a) => a.join('/'), fileExists: () => false }),
        local: () => ({ documentsDirectory: () => '/tmp', joinPath: (...a) => a.join('/'), fileExists: () => false })
      },
      Request: function () { this.loadJSON = async () => ({ ok: false }); },
      Alert: function () {}
    };
    vm.createContext(sCtx);
    await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', sCtx, { filename: 'Orbit.js' });
    assert.ok(typeof shortcutOut === 'string' && shortcutOut.includes('YUTORI:'), `Shortcut output missing for ${param}`);
    assert.ok(!/-₹[\d,.]+\s*proj\.\s*over/i.test(shortcutOut), 'No double-negative allowed in Shortcut brief!');
    if (param.includes('private')) {
      assert.ok(!shortcutOut.includes('₹'), 'brief-text:private must NOT leak ₹ amounts!');
    }
  }

  // Verify Orbit Deck: all 4 cards × Front/Detail × public/private (16 renders)
  let deckRendered = 0;
  for (let cardIdx = 0; cardIdx < 4; cardIdx++) {
    for (const detail of [false, true]) {
      for (const priv of [false, true]) {
        renderedText.length = 0;
        let capturedDeck = null;
        const deckActions = [];
        const dMem = new Map();
        const dFm = {
          libraryDirectory: () => '/lib',
          documentsDirectory: () => '/docs',
          joinPath: (...a) => a.join('/'),
          fileExists: (p) => dMem.has(p),
          createDirectory: () => {},
          readString: (p) => dMem.get(p),
          writeString: (p, v) => dMem.set(p, v)
        };
        const mkDeckEl = () => {
          const el = makeMockElement();
          el.addStack = () => mkDeckEl();
          el.setAction = (label, opts) => { deckActions.push(opts && opts.id); };
          return el;
        };
        const dCtx = {
          console, Date, Math, Number, String, Boolean, Array, Object, JSON, RegExp, parseInt, isFinite, encodeURIComponent,
          args: {
            widgetParameter: (priv ? 'deck:private' : 'deck') + ',card:' + cardIdx + ',sim:19:00',
            widgetAction: detail ? { id: 'details' } : null
          },
          config: { runsInWidget: true, runsInApp: false, widgetFamily: 'medium' },
          Script: { name: () => 'Orbit', setWidget: (w) => { capturedDeck = w; }, complete: () => {} },
          ListWidget: function () { return mkDeckEl(); },
          DrawContext: MockDrawContext, Path: MockPath, Color: MockColor, LinearGradient: function () {},
          Size: function (w, h) { this.w = w; this.h = h; },
          Point: function (x, y) { this.x = x; this.y = y; },
          Rect: function (x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; },
          Font: Object.assign(function (name, size) { this.name = name; this.size = size; }, {
            systemFont: (n) => n, regularSystemFont: (n) => n, mediumSystemFont: (n) => n,
            semiboldSystemFont: (n) => n, boldSystemFont: (n) => n
          }),
          Keychain: { contains: () => false, get: () => '', set: () => {}, remove: () => {} },
          FileManager: { iCloud: () => dFm, local: () => dFm },
          Request: function () { this.response = { statusCode: 200 }; this.loadString = async () => JSON.stringify({ ok: false }); },
          Alert: function () {}
        };
        vm.createContext(dCtx);
        await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', dCtx, { filename: 'Orbit.js' });
        assert.ok(capturedDeck, `Deck did not render card=${cardIdx} detail=${detail} priv=${priv}`);
        assert.ok(deckActions.includes(detail ? 'back' : 'next'), `Deck missing ${detail ? 'back' : 'next'} button on card ${cardIdx}`);
        if (!detail) assert.ok(deckActions.includes('prev'), `Deck front missing tiny prev (‹) button on card ${cardIdx}`);
        assert.ok(!renderedText.join(' ').includes('safe/day'), 'Mindful guardrail must NOT say safe/day');
        if (priv) assert.doesNotMatch(renderedText.join(' '), /₹|Aria|Water|Read|Dining|Log dinner walk|First Big Smile/);
        if (!priv && !detail && cardIdx === 2) {
          assert.ok(renderedText.join(' ').includes('Log dinner walk'), 'Deck YUTORI card must show due task title for parity with Next Up');
          assert.ok(deckActions.includes('water_plus'), 'Deck YUTORI front must expose +0.5L button when public');
        }
        if (priv) assert.ok(!deckActions.includes('water_plus'), '+0.5L must stay hidden in :private mode');
        if (!priv && !detail && cardIdx === 1) assert.ok(renderedText.join(' ').includes('Burn '), 'Deck FINORA card must show Burn rate');
        deckRendered++;
      }
    }
  }

  console.log(`✓ Orbit.js passed all ${rendered}/40 classic renders + ${deckRendered}/16 Deck renders + 2/2 Shortcut brief-text tests!`);

  // ============================================================================
  // 3. Test Orbit Capture Gateway + Outbox
  // ============================================================================
  const captureCode = fs.readFileSync(path.join(ROOT, 'CaptureGateway.gs'), 'utf8');
  const writeToken = 'w'.repeat(32);
  const makeMutableSheet = (rows) => {
    const data = rows.map((r) => r.slice());
    return {
      _data: data,
      getLastRow: () => data.length,
      getLastColumn: () => data.reduce((m, r) => Math.max(m, r.length), 0),
      getDataRange: () => ({ getValues: () => data.map((r) => r.slice()) }),
      appendRow: (r) => { data.push(r.slice()); },
      getRange: (r, c, nr = 1, nc = 1) => ({
        getValue: () => (data[r - 1] && data[r - 1][c - 1] !== undefined ? data[r - 1][c - 1] : ''),
        getValues: () => {
          const out = [];
          for (let i = 0; i < nr; i++) {
            const row = [];
            for (let j = 0; j < nc; j++) row.push(data[r - 1 + i] && data[r - 1 + i][c - 1 + j] !== undefined ? data[r - 1 + i][c - 1 + j] : '');
            out.push(row);
          }
          return out;
        },
        getFormula: () => (r === 5 && c === 2 && data[3] && String(data[3][1]).includes('🔒') ? '=AGE()' : ''),
        setValue: (v) => { while (data.length < r) data.push([]); data[r - 1][c - 1] = v; }
      })
    };
  };

  const ytRawSheet = makeMutableSheet([['event_id','idempotency_key','occurred_at','local_date','event_type','domain','activity_id','metric_code','value_number','value_text','unit','source','source_record_id','captured_at','quality_status','schema_version','payload_json']]);
  const ytTaskSheet = makeMutableSheet([['task_id','local_date','title','domain','priority','estimated_minutes','actual_minutes','status','carried_forward_from','source','created_at','updated_at','notes']]);
  const famMemSheet = makeMutableSheet([['Banner'], [], [], ['Date','🔒 Age','Category','Milestone / Experience',"Child's Words / What Happened",'Photo / Drive Link']]);
  const famImmSheet = makeMutableSheet([[], [], [], [], [], [], [], [], [], [], ['Done','Age Stage','🔒 Due Date','Given Date','🔒 Status','Vaccine Name','Hybrid Plan','Guide','Notes / Reminders'], [false,'10w','2027-01-13','','Upcoming','Pentavalent-2','','','']]);
  const finTxSheet = makeMutableSheet([['Transaction ID','DateTime','Amount','Bank','Account Type','Merchant','Category','User Notes','Type','Instrument','Account','Card Name','Is Recurring','Is Internal Transfer','Needs Review','Counterparty','Ref No','Balance After','Schema Version','Review Status','Review Reason','Reviewed By','Reviewed At','Rule Applied','Rule Type','Category Confidence','Validation Flag','Created At','Last Updated At','Original Text','Source ID','Batch ID','Message Hash','Canonical Key','Merchant Cleaned','Is Investment','Is Card Payment','Flow Direction','Audit Trail','Budget Month','Income Month','Effective Account']]);

  const capCache = new Map();
  const capProps = { ORBIT_WRITE_TOKEN: writeToken, FINORA_SHEET_ID: 'F', FAMILY_SHEET_ID: 'G', YUTORI_SHEET_ID: 'Y', TZ: 'Asia/Kolkata', GEMINI_API_KEY: 'synthetic-key' };
  const capCtx = {
    console, Date, Math, Number, String, Boolean, Array, Object, JSON, RegExp, parseInt, isFinite,
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => capProps[k] ?? null, getProperties: () => Object.assign({}, capProps), setProperty: (k, v) => { capProps[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => capCache.get(k) || null, put: (k, v) => { capCache.set(k, v); } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    SpreadsheetApp: {
      flush: () => {},
      openById: (id) => ({
        getSheetByName: (name) => ({
          Y: { 'Raw_Events': ytRawSheet, 'Commitments': ytTaskSheet },
          G: { 'MEMORIES & MILESTONES': famMemSheet, 'Immunisation Schedule': famImmSheet },
          F: { 'Transaction Log': finTxSheet }
        }[id] || {})[name] || null
      })
    },
    Utilities: {
      formatDate: () => '2026-12-27',
      getUuid: () => '12345678-1234-1234-1234-1234567890ab',
      computeDigest: () => [1,2,3,4],
      DigestAlgorithm: { SHA_256: 'SHA256' }
    },
    ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput: (t) => ({ _text: t, setMimeType() { return this; } }) },
    UrlFetchApp: {
      fetch: () => ({
        getResponseCode: () => 200,
        getContentText: () => JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ world: 'FINORA', captureAction: 'finora_cash_expense', amount: 250, merchant: 'Auto', category: 'Transport', summary: 'Log ₹250 Auto cash', confidence: 'HIGH' }) }] } }]
        })
      })
    }
  };
  vm.createContext(capCtx);
  vm.runInContext(captureCode, capCtx);

  const capPost = (body) => JSON.parse(capCtx.doPost({ postData: { contents: JSON.stringify(body) } })._text);
  // Auth & validation checks
  assert.equal(capPost({ action: 'ping', token: 'wrong' }).error, 'UNAUTHORIZED');
  assert.equal(capPost({ action: 'delete_all', token: writeToken }).error, 'INVALID_ACTION');
  assert.equal(capPost({ action: 'ping', token: writeToken }).ok, true);
  // Formula-injection sanitization
  assert.equal(capCtx.cleanCellText_('=SUM(A1:A2)', 50), "'=SUM(A1:A2)");
  assert.equal(capCtx.cleanCellText_('+123', 50), "'+123");
  assert.equal(capCtx.cleanCellText_('@evil', 50), "'@evil");
  // Idempotent water write (sent twice -> 1 row!)
  assert.equal(capPost({ token: writeToken, action: 'yutori_water_add', requestId: 'req_water_001', litres: 0.5 }).duplicate, false);
  assert.equal(capPost({ token: writeToken, action: 'yutori_water_add', requestId: 'req_water_001', litres: 0.5 }).duplicate, true);
  assert.equal(ytRawSheet._data.length, 2);
  // Task create & complete
  assert.equal(capPost({ token: writeToken, action: 'yutori_task_create', requestId: 'req_task_001', title: 'Call clinic' }).ok, true);
  assert.equal(capPost({ token: writeToken, action: 'yutori_task_complete', requestId: 'req_task_002', title: 'Call clinic' }).ok, true);
  assert.equal(ytTaskSheet._data[1][7], 'COMPLETED');
  // Growing memory write MUST skip locked 🔒 Age column (col 1)!
  assert.equal(capPost({ token: writeToken, action: 'family_memory_add', requestId: 'req_mem_001', title: '=Smile', note: 'Cute laugh' }).ok, true);
  assert.equal(famMemSheet._data[4][1], undefined, '🔒 Age formula column MUST never be written!');
  assert.equal(famMemSheet._data[4][3], "'=Smile");
  assert.equal(capPost({ token: writeToken, action: 'family_prep_note', requestId: 'req_prep_001', note: 'Booked 10:30 AM' }).ok, true);
  assert.ok(famImmSheet._data[11][8].includes('Booked 10:30 AM'));
  // FINORA cash expense (flagged NEEDS_REVIEW) + pass-through tag
  const finRes = capPost({ token: writeToken, action: 'finora_cash_expense', requestId: 'req_fin_001', amount: 250, merchant: 'Auto', category: 'Transport' });
  assert.equal(finRes.ok, true);
  assert.equal(finTxSheet._data[1][2], -250);
  assert.equal(finTxSheet._data[1][26], 'NEEDS_REVIEW');
  assert.equal(capPost({ token: writeToken, action: 'finora_tag_passthrough', requestId: 'req_fin_002', transactionId: finRes.transactionId }).ok, true);
  assert.ok(finTxSheet._data[1][7].includes('[PASS-THROUGH]'));
  // parse_capture returns preview with ZERO sheet writes!
  const beforeLen = finTxSheet._data.length;
  const parseRes = capPost({ token: writeToken, action: 'parse_capture', text: '250 auto cash' });
  assert.equal(parseRes.ok, true);
  assert.equal(parseRes.readOnlyPreview, true);
  assert.equal(parseRes.preview.amount, 250);
  assert.equal(finTxSheet._data.length, beforeLen, 'parse_capture must NEVER write to sheets!');
  // Reject invalid parsed capture & primitive coercion attacks (boolean true !== 1!)
  assert.equal(capCtx.validateParsedCapture_({ world: 'FINORA', captureAction: 'finora_cash_expense', summary: 'Bad', amount: -50 }), null);
  assert.equal(capPost({ token: writeToken, action: 'yutori_water_add', requestId: 'req_bool_001', litres: true }).error, 'INVALID_LITRES');
  assert.equal(capPost({ token: writeToken, action: 'finora_cash_expense', requestId: 'req_bool_002', amount: true }).error, 'INVALID_AMOUNT');
  assert.equal(capPost({ token: writeToken, action: 'finora_tag_passthrough', requestId: 'req_txn_001', transactionId: 12345 }).error, 'INVALID_TXN_ID');
  // Centralized CAPTURE_DEFAULTS + initCaptureDefaultProperties() never overwrite existing values or secrets
  const capSeed = capCtx.initCaptureDefaultProperties();
  assert.equal(capProps.TZ, 'Asia/Kolkata');
  assert.equal(capProps.GEMINI_MODEL, 'gemini-2.5-flash');
  assert.ok(capSeed.seeded.includes('GEMINI_MODEL'));
  assert.ok(capSeed.kept.includes('TZ'));
  assert.equal(capCtx.verifyCaptureGateway().usingDefaults.length, 0);

  // Verify Orbit.js Outbox caps at 25 and strips tokens
  const obMem = new Map();
  const obFm = { libraryDirectory: () => '/lib', documentsDirectory: () => '/docs', joinPath: (...a) => a.join('/'), fileExists: (p) => obMem.has(p), createDirectory: () => {}, readString: (p) => obMem.get(p), writeString: (p, v) => obMem.set(p, v) };
  const obCtx = { console, Date, Math, Number, String, Boolean, Array, Object, JSON, RegExp, parseInt, isFinite, encodeURIComponent, args: {}, config: { runsInWidget: true }, Script: { name: () => 'Orbit' }, FileManager: { local: () => obFm, iCloud: () => obFm }, Keychain: { contains: () => false, get: () => '', set: () => {}, remove: () => {} } };
  vm.createContext(obCtx);
  vm.runInContext(orbitCode.slice(0, orbitCode.indexOf('// Scriptable supports top-level await.')), obCtx);
  for (let i = 0; i < 30; i++) obCtx.enqueueOutbox({ requestId: 'water-' + i, action: 'yutori_water_add', litres: 0.5, token: 'MUST_NOT_BE_SAVED' });
  const obItems = obCtx.readOutbox();
  assert.equal(obItems[0].requestId, 'water-0', 'Never evict unsynced captures');
  assert.equal((await obCtx.submitCaptureWithOutbox({action:'family_memory_add'})).error, 'OUTBOX_FULL');
  assert.equal(obItems.length, 25, 'Outbox must cap at 25 items');
  assert.ok(!JSON.stringify(obItems).includes('MUST_NOT_BE_SAVED'), 'Outbox must never persist tokens');
  // Reconcilable water bonus derives strictly from unsynced Outbox entries (zero double-counting!)
  assert.equal(obCtx.getOptimisticWaterBonus(), 12.5);
  obCtx.writeOutbox([]);
  assert.equal(obCtx.getOptimisticWaterBonus(), 0, 'Water bonus must drop to 0 once Outbox flushes');

  assert.equal(obCtx.dayStateKey(new Date(2026,0,4)), '2026-01-04');
  obCtx.writeOutbox([{requestId:'legacy', localDate:'2026-1-4'}]);
  assert.equal(obCtx.readOutbox()[0].localDate, '2026-01-04');
  obCtx.writeOutbox([]);
  const water = await obCtx.logWaterOnce();
  assert.ok(water.queued);
  assert.ok((await obCtx.logWaterOnce()).ignored);
  assert.equal(obCtx.getOptimisticWaterBonus(), 0.5);
  assert.ok(obCtx.cancelQueuedRetry(water.requestId));
  assert.equal(obCtx.getOptimisticWaterBonus(), 0);
  const task = await obCtx.submitCaptureWithOutbox({action:'yutori_task_complete',taskId:'task1'});
  obCtx.recordDetailDoneId('T:task1');
  assert.ok(obCtx.cancelQueuedRetry(task.requestId));
  assert.equal(obCtx.readDetailState().doneIds.length, 0);

  // ============================================================================
  // 3b. Test yutori_day_sync + habit states + Notes parsing + Digital upsert
  // ============================================================================
  const ytDigitalSheet = makeMutableSheet([['event_id','local_date','app','duration_minutes','purpose','worth','notes','open_count','first_seen_at','last_seen_at','classification_source','source','created_at','updated_at']]);
  const syncRaw = makeMutableSheet([['event_id','idempotency_key','occurred_at','local_date','event_type','domain','activity_id','metric_code','value_number','value_text','unit','source','source_record_id','captured_at','quality_status','schema_version','payload_json']]);
  const syncTasks = makeMutableSheet([['task_id','local_date','title','domain','priority','estimated_minutes','actual_minutes','status','carried_forward_from','source','created_at','updated_at','notes']]);
  const syncCache = new Map();
  const syncCtx = {
    console, Date, Math, Number, String, Boolean, Array, Object, JSON, RegExp, parseInt, isFinite,
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => capProps[k] ?? null, getProperties: () => Object.assign({}, capProps), setProperty: (k, v) => { capProps[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => syncCache.get(k) || null, put: (k, v) => { syncCache.set(k, v); } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    SpreadsheetApp: {
      flush: () => {},
      openById: () => ({ getSheetByName: (name) => ({ 'Raw_Events': syncRaw, 'Commitments': syncTasks, 'Digital_Discipline': ytDigitalSheet })[name] || null })
    },
    Utilities: {
      formatDate: (d, _tz, fmt) => (fmt === 'yyyy-MM-dd' ? d.toISOString().slice(0, 10) : '2027-01-02'),
      getUuid: () => 'abcdef12-1234-1234-1234-1234567890ab',
      computeDigest: () => [1,2,3,4],
      DigestAlgorithm: { SHA_256: 'SHA256' }
    },
    ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput: (t) => ({ _text: t, setMimeType() { return this; } }) },
    UrlFetchApp: { fetch: () => { throw new Error('unused'); } }
  };
  vm.createContext(syncCtx);
  vm.runInContext(captureCode, syncCtx);
  const syncPost = (body) => JSON.parse(syncCtx.doPost({ postData: { contents: JSON.stringify(body) } })._text);

  // Strict calendar date validation (rejects impossible dates like 2027-02-30)
  assert.equal(syncCtx.validIsoDate_('2027-02-30'), '');
  assert.equal(syncCtx.validIsoDate_('2027-01-02'), '2027-01-02');
  assert.equal(syncPost({ token: writeToken, action: 'yutori_habit_log', requestId: 'sync_bad_date', activityId: 'WORKOUT', localDate: '2027-02-30' }).error, 'INVALID_DATE');

  // Habit tag normalization + DONE / MISSED / SKIPPED + cross-requestId idempotency
  assert.equal(syncCtx.normalizeActivityId_('#MorningReset'), 'MORNING_RESET');
  assert.equal(syncCtx.normalizeActivityId_('Midday Reset'), 'MIDDAY_RESET');
  assert.equal(syncPost({ token: writeToken, action: 'yutori_habit_log', requestId: 'sync_hab_1', activityId: '#MorningReset', status: 'DONE', localDate: '2027-01-02' }).duplicate, false);
  assert.equal(syncPost({ token: writeToken, action: 'yutori_habit_log', requestId: 'sync_hab_2', activityId: 'MORNING_RESET', status: 'DONE', localDate: '2027-01-02' }).duplicate, true);
  assert.equal(syncPost({ token: writeToken, action: 'yutori_habit_log', requestId: 'sync_hab_3', activityId: 'WORKOUT', status: 'MISSED', localDate: '2027-01-02' }).ok, true);
  assert.equal(syncPost({ token: writeToken, action: 'yutori_habit_log', requestId: 'sync_hab_4', activityId: 'MIDDAY_RESET', status: 'SKIPPED', localDate: '2027-01-02' }).ok, true);
  assert.equal(syncRaw._data[1][4], 'ACTIVITY_OBSERVATION');
  assert.equal(syncRaw._data[2][4], 'ACTIVITY_MISSED');
  assert.equal(syncRaw._data[3][4], 'ACTIVITY_EXEMPT');
  assert.equal(syncRaw._data.length, 4);

  // Notes parsing: headers, curly apostrophe, dividers, hashtags, URL, duration, carry-forward + Dec->Jan year rollover
  assert.equal(syncCtx.parseNoteTaskLine_("TODAY\u2019S PRIORITIES", '2027-01-02'), null);
  assert.equal(syncCtx.parseNoteTaskLine_('----------------', '2027-01-02'), null);
  assert.equal(syncCtx.parseNoteTaskLine_('#Todo #Daily', '2027-01-02'), null);
  assert.equal(syncCtx.parseNoteTaskLine_('- [ ]', '2027-01-02'), null);
  const parsedCert = syncCtx.parseNoteTaskLine_('* GH 300 certification (1hr) — https://learn.mslevelup.com/learner_modules/list/1776161', '2027-01-02');
  assert.equal(parsedCert.title, 'GH 300 certification (1hr)');
  assert.equal(parsedCert.estimatedMinutes, 60);
  assert.equal(parsedCert.url, 'https://learn.mslevelup.com/learner_modules/list/1776161');
  const parsedRollover = syncCtx.parseNoteTaskLine_('○ renew insurance|12-30', '2027-01-02');
  assert.equal(parsedRollover.title, 'renew insurance');
  assert.equal(parsedRollover.carriedFrom, '2026-12-30');
  assert.equal(parsedRollover.completed, false);

  // Full yutori_day_sync batch: ignores noise, dedupes lines, auto-creates completed unseen tasks, handles partial errors, upserts Digital_Discipline
  const dayRes = syncPost({
    token: writeToken,
    action: 'yutori_day_sync',
    requestId: 'day_sync_20270102_a',
    localDate: '2027-01-02',
    mode: 'close',
    habits: [
      { activityId: '#NightReset', status: 'DONE' },
      { activityId: '!', status: 'DONE' }
    ],
    tasks: [
      "TODAY'S PRIORITIES",
      '----',
      '#Todo #Daily',
      '- [x] car cover wash billy|01-01',
      '- [x] car cover wash billy|01-01',
      '- [ ] sukanya yojana|01-01',
      '- [ ] renew insurance|12-30',
      '* GH 300 certification (1hr) — https://learn.mslevelup.com/learner_modules/list/1776161',
      { title: '=Formula task', status: 'OPEN', priority: 'P1' }
    ],
    digital: [
      { app: 'YouTube', durationMinutes: 45, openCount: 5, firstSeenAt: '10:00', lastSeenAt: '18:00' },
      { app: '=BadApp', durationMinutes: 10, openCount: 1 }
    ]
  });
  assert.equal(dayRes.ok, true);
  assert.equal(dayRes.partial, true);
  assert.equal(dayRes.summary.habits.saved, 1);
  assert.equal(dayRes.summary.tasks.completed, 1);
  assert.equal(dayRes.summary.tasks.created, 4);
  assert.equal(dayRes.summary.tasks.ignored, 3);
  assert.equal(dayRes.summary.tasks.duplicate, 1);
  assert.equal(dayRes.summary.digital.saved, 2);
  assert.equal(dayRes.summary.errors.length, 1);
  assert.deepEqual(dayRes.carryForwardTitles, ['sukanya yojana', 'renew insurance', 'GH 300 certification (1hr)', '=Formula task']);
  // Verify formula neutralization + carry-forward + URL stored cleanly
  assert.equal(syncTasks._data[1][7], 'COMPLETED');
  assert.equal(syncTasks._data[1][8], '2027-01-01');
  assert.equal(syncTasks._data[3][8], '2026-12-30');
  assert.equal(syncTasks._data[4][5], 60);
  assert.ok(syncTasks._data[4][12].includes('https://learn.mslevelup.com/learner_modules/list/1776161'));
  assert.equal(syncTasks._data[5][2], "'=Formula task");
  assert.equal(ytDigitalSheet._data[2][2], "'=BadApp");

  // Re-running day_sync with a NEW requestId must NOT duplicate open tasks, habits, or digital rows (upserts digital!)
  const dayRes2 = syncPost({
    token: writeToken,
    action: 'yutori_day_sync',
    requestId: 'day_sync_20270102_b',
    localDate: '2027-01-02',
    mode: 'sync',
    habits: [{ activityId: 'NIGHT_RESET', status: 'DONE' }],
    tasks: [
      '- [ ] sukanya yojana|01-01',
      '- [x] car cover wash billy|01-01',
      { title: '=Formula task', status: 'COMPLETED' }
    ],
    digital: [
      { app: 'YouTube', durationMinutes: 60, openCount: 7, firstSeenAt: '10:00', lastSeenAt: '21:30' }
    ]
  });
  assert.equal(dayRes2.ok, true);
  assert.equal(dayRes2.partial, false);
  assert.equal(dayRes2.summary.habits.duplicate, 1);
  assert.equal(dayRes2.summary.tasks.duplicate, 2);
  assert.equal(dayRes2.summary.tasks.completed, 1);
  assert.equal(dayRes2.summary.digital.updated, 1);
  assert.equal(syncTasks._data[5][7], 'COMPLETED');
  assert.equal(ytDigitalSheet._data[1][3], 60);
  assert.equal(ytDigitalSheet._data.length, 3);

  // Oversized payload > 32 KB rejected, normal non-sync action > 4 KB rejected
  assert.equal(syncPost({ token: writeToken, action: 'yutori_reflection_log', requestId: 'big_ref_001', note: 'x'.repeat(5000) }).error, 'INVALID_REQUEST');
  assert.equal(syncPost({ token: writeToken, action: 'yutori_day_sync', requestId: 'big_sync_001', tasks: [ 'a'.repeat(33000) ] }).error, 'INVALID_REQUEST');

  // Verify Bridge.gs treats ACTIVITY_EXEMPT/SKIPPED as neither completed nor missed,
  // and clears an earlier or out-of-order ACTIVITY_MISSED when completed on the same day.
  {
    const books = buildTestWorkbooks();
    const raw = [
      ['event_id','idempotency_key','local_date','event_type','activity_id','metric_code','value_number','quality_status','source','is_test'],
      ['e1','k1','2026-12-26','ACTIVITY_EXEMPT','WATER_INTAKE','SKIPPED',0,'VALID','DAY_SYNC',false],
      ['e2','k2','2026-12-26','ACTIVITY_MISSED','WALK','MISSED',0,'VALID','DAY_SYNC',false],
      ['e3','k3','2026-12-26','ACTIVITY_OBSERVATION','WALK','COMPLETED',1,'VALID','DAY_SYNC',false],
      ['e4','k4','2026-12-26','ACTIVITY_OBSERVATION','READ','COMPLETED',1,'VALID','DAY_SYNC',false],
      ['e5','k5','2026-12-26','ACTIVITY_MISSED','READ','MISSED',0,'VALID','DAY_SYNC',false],
      ['e6','k6','2026-12-26','ACTIVITY_MISSED','MEDITATE','MISSED',0,'VALID','DAY_SYNC',false]
    ];
    const origY = books.YUTORI_ID;
    const emptyHealth = makeSheet([['local_date','sleep_hours','water_litres','steps','exercise_minutes','weight_kg','source','is_test']]);
    books.YUTORI_ID = {
      getSheetByName: (name) => (name === 'Raw_Events' ? makeSheet(raw) : name === 'Health_Daily_Metrics' ? emptyHealth : origY.getSheetByName(name))
    };
    const bCtx = createBridgeContext(baseProps, books);
    const yRes = bCtx.readYutori_(bCtx.PropertiesService.getScriptProperties(), 'Asia/Kolkata', fixedNow);
    assert.equal(yRes.completedToday, 2, 'SKIPPED habit must not count as completed');
    assert.equal(yRes.missedToday, 1, 'Completed habit must override earlier or out-of-order MISSED on same day, leaving only MEDITATE missed');
  }

  console.log('✓ CaptureGateway.gs + Orbit Outbox passed all security, idempotency, 🔒-protection, day_sync & AI-parse tests!');

  // ============================================================================
  // 4. Test Orbit · Cinema (3 scenes, 5-control dock, SCENE_PACKS, night sleep,
  //    smart entry priority, zero duplicates, privacy, and navigation wrapping)
  // ============================================================================
  const cMem = new Map();
  const cFm = {
    libraryDirectory: () => '/lib', documentsDirectory: () => '/docs',
    joinPath: (...a) => a.join('/'), fileExists: (p) => cMem.has(p),
    createDirectory: () => {}, readString: (p) => cMem.get(p), writeString: (p, v) => cMem.set(p, v)
  };
  const mkCinemaCtx = (param, actionId, capConfigured, supportsActions = true, nativeControls = false) => {
    const meters = [];
    const texts = [];
    const actions = [];
    const mkEl = () => {
      const el = makeMockElement();
      el.addStack = () => mkEl();
      el.addImage = () => ({ imageSize: null, tintColor: null });
      el.addText = (s) => { texts.push(String(s)); return Object.assign(mkEl(), { _text: String(s) }); };
      if (nativeControls) {
        el.addButton = (label,opts) => actions.push(opts.id);
        el.addToggle = (label,on,opts) => actions.push(opts.id+':'+on);
        el.addProgress = (value,opts) => { meters.push([value,opts.style]); return {}; };
      }
      if (supportsActions) el.setAction = (lbl, opts) => { actions.push(opts && opts.id); };
      return el;
    };
    const kv = new Map();
    if (capConfigured) {
      kv.set('orbit.capture.url', 'https://script.google.com/macros/s/cap/exec');
      kv.set('orbit.capture.token', SECRET);
    }
    let widgetOut = null;
    const ctx = {
      console, Date, Math, Number, String, Boolean, Array, Object, JSON, RegExp, parseInt, isFinite, encodeURIComponent,
      args: { widgetParameter: param, widgetAction: actionId ? { id: actionId } : null },
      config: { runsInWidget: true, runsInApp: false, widgetFamily: 'medium' },
      Script: { name: () => 'Orbit', setWidget: (w) => { widgetOut = w; }, complete: () => {} },
      ListWidget: function () { return mkEl(); },
      DrawContext: MockDrawContext, Path: MockPath, Color: MockColor, LinearGradient: function () {},
      Size: function (w, h) { this.w = w; this.h = h; },
      Point: function (x, y) { this.x = x; this.y = y; },
      Rect: function (x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; },
      Font: Object.assign(function (n, s) { this.name = n; this.size = s; }, { systemFont: (n) => n, regularSystemFont: (n) => n, mediumSystemFont: (n) => n, semiboldSystemFont: (n) => n, boldSystemFont: (n) => n }),
      Keychain: { contains: (k) => kv.has(k), get: (k) => kv.get(k) || '', set: (k, v) => kv.set(k, v), remove: (k) => kv.delete(k) },
      FileManager: { local: () => cFm, iCloud: () => cFm },
      Request: function () { this.response = { statusCode: 200 }; this.loadString = async () => JSON.stringify({ ok: false }); },
      Alert: function () {}
    };
    vm.createContext(ctx);
    return { ctx, texts, actions, meters, getWidget: () => widgetOut };
  };

  // Pure helper assertions: parseParam, SCENE_PACKS, nextRefreshDate, finoraPlanGap, smart entry priority
  const helperRun = mkCinemaCtx('cinema,pack:obsidian,font:modern,sim:23:30,sheet:finora', null, false);
  vm.runInContext(orbitCode.slice(0, orbitCode.indexOf('// Scriptable supports top-level await.')), helperRun.ctx);
  {
    const api = helperRun.ctx;
    const style = api.parseParam('cinema,pack:minimal,progress:rings,density:calm,focus:growing,landscape:day');
    assert.equal(style.forcePrivate,false);
    assert.equal(style.style.focus,'growing');
    assert.equal(style.style.progress,'rings');
    assert.equal(api.orbitLight(22,style.style.landscape),13);
    assert.equal(api.parseParam('cinema,progress:unknown').forcePrivate,true);
    assert.match(api.orbitNavigationUrl('detail_map',false,true), /discreet=1$/);
    assert.match(api.orbitNavigationUrl('detail_map',true,true), /mask=1$/);
    // Traverse the actual Studio menu. Saving a new focus supersedes today's last tab.
    api.applyCinemaAction('cinema_finora',api.demoSnapshot());
    const choices = [3,1,5,3,7,1,9,3,2,-1];
    api.Alert = function () {
      this.addAction = this.addCancelAction = () => {};
      this.presentSheet = async () => { assert.ok(choices.length); return choices.shift(); };
      this.presentAlert = async () => 0;
    };
    await api.editStudio();
    assert.equal(api.readStudio().progress,'rings');
    assert.equal(api.readStudio().focus,'growing');
    assert.equal(api.applyCinemaAction(null,api.demoSnapshot(),api.readStudio().focus).sheet,'growing');
    await api.editStudio();
    assert.equal(api.readStudio().progress,'rings','Discard must preserve the saved style');
    assert.equal(choices.length,0);
    api.Keychain.remove('orbit.studio');
    const demo = api.demoSnapshot();
    const pace = {ok:true, safeToSpend:5, budgetCap:10, expectedPct:40, usedPct:50};
    assert.equal(api.orbitPace(pace,false).text,'10 points over pace');
    assert.equal(api.orbitPace({...pace,hidden:true},false),null);
    assert.equal(api.orbitLife('growing',demo,true),null);
    assert.equal(api.orbitLife('yutori',demo,false,2.5,1).water,1);
    assert.equal(api.orbitHistory('yutori',{yutori:{ok:true}},false),null);
    for (const tab of ['finora','yutori','growing']) {
      cMem.clear();
      assert.equal(api.orbitHistory(tab,demo,true),null);
      const history = api.orbitHistory(tab,demo,false);
      assert.ok(history.values.length >= 28);
      assert.ok(history.intensity.every(x=>x===null || (x>=0 && x<=1)));
      api.applyDetailAction('detail_'+tab);
      const render = (privacy,actionId) => {
        helperRun.texts.length = 0;
        api.Keychain.set('orbit.studio',JSON.stringify({privacy}));
        api.buildWidget('details','medium',{snapshot:demo,freshness:'live'},false,false,{actionId});
        return helperRun.texts.join(' ');
      };
      assert.match(render('full','detail_map'), /List/);
      assert.match(render('private'), /Orbit Studio privacy/);
      if (tab !== 'yutori') assert.match(render('discreet'), /Discreet view/);
      assert.match(render('full','detail_map'), /Map/);
    }
    api.Keychain.remove('orbit.studio');
    helperRun.actions.length = 0;
    helperRun.texts.length = 0;
    cMem.clear();
    const opts = api.parseParam('cinema,steps:8000,water:2.5');
    const sample = {
      yutori:{ok:true,remainingActivities:['Evening walk'],stepsToday:6420,waterToday:1.5,completedToday:3,dailyGoal:5},
      family:{ok:true,overdueCount:1},finora:{ok:true,paceState:'over'}
    };
    const model = api.buildCinemaModel(sample, 'yutori', false, 18, opts);
    assert.equal(model.headline, 'Time for a walk');
    assert.match(model.detailLine, /Evening walk/);
    assert.equal(model.metrics[0].text, '6,420/8,000');
    assert.equal(model.metrics[1].text, '1.5/2.5 L');
    const masked = api.buildCinemaModel(sample, 'yutori', true, 18, opts);
    assert.equal(masked.metrics.length, 0);
    assert.equal(masked.footer.growing.urgent, false);
    assert.equal(masked.footer.finora.urgent, false);
    assert.equal(api.parseParam('actions,order:cash-water-memory-capture').order[0], 'cash');
    assert.equal(api.parseParam('actions,order:cash-cash-memory-capture').forcePrivate, true);
    assert.equal(api.orbitPaymentLabel({paymentInDays:2}), 'Bill in 2d');
    assert.equal(api.orbitPaymentLabel({paymentInDays:8}), '');
    assert.equal(api.orbitPaymentLabel({paymentInDays:2,hidden:true}), '');
    assert.equal(api.orbitTxnStatus({amount:250,type:'refund'}), 'Refund received');
  }
  {
    const older = mkCinemaCtx('actions', null, false, false);
    const api = older.ctx;
    vm.runInContext(orbitCode.slice(0, orbitCode.indexOf('// Scriptable supports top-level await.')), api);
    api.URLScheme = {forRunningScript: () => 'scriptable:///run?scriptName=Orbit'};
    const opts = api.parseParam('actions,order:cash-water-memory-capture');
    const widget = api.buildWidget('actions', 'small', {snapshot:api.demoSnapshot(),freshness:'demo'}, false, false, opts);
    assert.equal(widget.url, 'scriptable:///run?scriptName=Orbit&orbitAction=quick');
    assert.ok(older.texts.indexOf('+ Expense') < older.texts.indexOf('+500 ml'));
  }
  // Existing installations keep their Keychain values. Website changes cannot alter the endpoints.
  {
    const {ctx} = mkCinemaCtx('details',null,true);
    vm.runInContext(orbitCode.slice(0,orbitCode.indexOf('// Scriptable supports top-level await.')),ctx);
    for (const [world,host] of [['finora','finora-living-world'],['family','growingtogether'],['yutori','yutori']]) {
      assert.equal(ctx.website(world),'https://'+host+'.hello-ishavipanda.workers.dev/');
    }
    ctx.Keychain.set('orbit.v2.finoraUrl','https://example.org/budget');
    ctx.Keychain.set('orbit.v2.url','https://script.google.com/macros/s/test/exec');
    assert.equal(ctx.website('finora'),'https://example.org/budget');
    const pick = async (sequence,link='')=>{
      ctx.Alert = function(){
        this.addAction=this.addCancelAction=this.addTextField=()=>{};
        this.presentSheet=async()=>sequence.shift()??-1;
        this.presentAlert=async()=>0;
        this.textFieldValue=()=>link;
      };
      await ctx.manageWebsites();
    };
    await pick([1,2]);
    assert.equal(ctx.website('finora'),'');
    await pick([1,1]);
    assert.match(ctx.website('finora'),/finora-living-world/);
    await pick([2,0],'https://example.org/care');
    for (const url of ['http://example.org/',ctx.Keychain.get('orbit.v2.url'),'https://example.org/?token=abc']) {
      await pick([2,0],url);
      assert.equal(ctx.website('family'),'https://example.org/care');
    }
    assert.equal(ctx.Keychain.get('orbit.v2.url'),'https://script.google.com/macros/s/test/exec');
    assert.equal(ctx.Keychain.get('orbit.capture.token'),SECRET);
    assert.equal(ctx.orbitWaterHint(3,3,0),'Goal met');
    assert.equal(ctx.orbitWaterHint(2.5,3,0),'500 ml left');
    assert.equal(ctx.orbitWaterHint(2.5,3,0.5),'Sync pending');
    assert.equal(ctx.orbitWaterHint(null,3,0),'Tap to log');
    assert.equal(ctx.orbitLedgerGroup([{category:'Dining'},{category:'Transfer'}]),'');
    assert.equal(ctx.orbitLedgerGroup([{category:'Transfer'},{category:'Transfer'}]),'TRANSFERS');
  }
  // Widget refreshes read a single local crop. Wallpaper setup stays outside the extension.
  {
    const {ctx} = mkCinemaCtx('actions',null,false);
    vm.runInContext(orbitCode.slice(0,orbitCode.indexOf('// Scriptable supports top-level await.')),ctx);
    ctx.FileManager.local=()=>({...cFm,fileExists:p=>p.startsWith('/lib/OrbitWallpaper/'),readImage:p=>p});
    ctx.Keychain.set('orbit.studio',JSON.stringify({background:'blur'}));
    for(const [world,family,part] of [
      ['cinema','medium','cinema'],['details','medium','details'],['finora-txns','medium','details'],
      ['actions','small','actions'],['actions','medium','wide']
    ]){
      for (const effect of ['blur','wallpaper']){
        const opts=ctx.parseParam(world+(effect==='blur'?'':',background:wallpaper')).style;
        const widget=ctx.buildWidget(world,family,{snapshot:ctx.demoSnapshot(),freshness:'demo'},false,false,opts);
        assert.equal(widget.backgroundImage,'/lib/OrbitWallpaper/'+part+'-'+effect+'.png');
      }
    }
    assert.equal(ctx.wallpaperImage('cinema','accessoryCircular','blur'),null);
    assert.equal(ctx.wallpaperImage('cinema','medium','standard'),null);
    ctx.FileManager.local=()=>cFm;
    assert.equal(ctx.wallpaperImage('cinema','medium','blur'),null);
  }
  // Native actions must work without app URLs and never replay an old confirmation.
  {
    cMem.clear();
    const run = mkCinemaCtx('actions',null,true,true,true), api = run.ctx;
    vm.runInContext(orbitCode.slice(0,orbitCode.indexOf('// Scriptable supports top-level await.')),api);
    const snap = {...api.demoSnapshot(),demo:false,generatedAt:new Date().toISOString()};
    api.writeCache(snap);
    const build = (world,actionId,extra={}) => {
      run.texts.length = run.actions.length = 0;
      return api.buildWidget(world,world==='actions'?'small':'medium',{snapshot:snap,freshness:'live'},false,false,{actionId,...extra});
    };
    assert.equal(api.parseParam('actions,background:transparent').style.background,'transparent');
    for (const progress of ['rings','bars']) {
      assert.equal(build('cinema',null,{background:'transparent',preview:true,focus:'yutori',progress}).backgroundStyle,'transparent');
      assert.ok(run.meters.some(([n,type])=>type===(progress==='rings'?'circular':'linear') && n>0 && n<=100));
    }
    build('details','detail_finora');
    assert.ok(run.actions.includes('detail_txn_0'));
    build('details','detail_txn_0');
    assert.match(run.texts.join(' '),/Back to recent/);
    for (const mapOn of [true,true,false]) {
      build('details','detail_map',{mapOn});
      assert.ok(run.actions.includes(mapOn?'detail_list':'detail_history'));
      assert.ok(!run.actions.some(id=>id.startsWith('detail_map:')), 'System toggle crowds out ledger rows');
    }
    build('details','detail_history');
    build('details','detail_history');
    assert.ok(run.texts.includes('List'));
    build('details','detail_list');
    assert.ok(run.texts.includes('Map'));
    const original = snap.finora.recentTxns;
    snap.finora.recentTxns = original.map(t=>({...t,category:'Card payment'}));
    build('details','detail_finora');
    assert.ok(run.texts.includes('CARD PAYMENTS'));
    assert.equal(run.actions.filter(id=>id.startsWith('detail_txn_')).length,3);
    build('details','detail_txn_0');
    assert.match(run.texts.join(' '), /Card payment/);
    snap.finora.recentTxns = original;
    build('details','detail_brief');
    assert.equal(run.actions.filter(id=>id==='detail_growing').length,2);
    api.Keychain.set('orbit.favorites', JSON.stringify({amount:80,merchant:'Tea',category:'Dining',memory:'Walk'}));
    build('actions',null,{privacy:'discreet'});
    assert.ok(!run.actions.some(id=>id.startsWith('preset_')));
    build('actions');
    assert.ok(run.actions.includes('preset_cash') && run.actions.includes('preset_memory'));
    build('actions','preset_cash');
    const save = run.actions.find(id=>id.startsWith('preset_save_cash_'));
    assert.ok(save && !save.includes('Tea') && run.actions.includes('preset_cancel'));
    const saves = [];
    api.submitCaptureWithOutbox = async e => {saves.push(e);return {ok:true};};
    assert.equal(await api.handleFavorite(save),'Saved');
    assert.equal(await api.handleFavorite(save),'Tap again');
    assert.equal(saves[0].amount,80);
    assert.equal(saves[0].merchant,'Tea');
    build('actions','preset_memory');
    const canceled = run.actions.find(id=>id.startsWith('preset_save_memory_'));
    assert.ok(canceled);
    await api.handleFavorite('preset_cancel');
    assert.equal(await api.handleFavorite(canceled),'Tap again');
    assert.equal(saves.length,1);
    snap.yutori.dueTasks = [{id:'t1',title:'Walk'},{id:'t2',title:'Read'}];
    api.writeCache(snap);
    build('details','detail_yutori');
    const done = run.actions.find(id=>id.startsWith('yutori_done_'));
    assert.ok(done);
    assert.equal(await api.completeDisplayedItem(done),'Saved');
    assert.equal(saves[1].taskId,'t1');
    assert.equal(api.buildCinemaModel(snap,'yutori',false,16,{}).headline,'Read');
    build('details','detail_yutori');
    assert.equal(await api.completeDisplayedItem(done),'Check list');
    assert.equal(saves.length,2);
    cMem.clear();
  }

  // Lock Screen selection, safe rendering and routing must agree in every family.
  {
    const {ctx, texts, actions} = helperRun;
    const sample = {
      family: {ok:true, daysUntil:16, childName:'Secret', nextTitle:'Secret visit'},
      finora: {ok:true, paceState:'calm', unpaidCommitted:55000, topCategory:{name:'Secret'}},
      yutori: {ok:true, completedToday:3, dailyGoal:5, waterToday:1.75,
        remainingActivities:['Morning stretch','Water','Evening walk','Write a reflection']},
      brief: {actions:[{text:'Secret AI copy'}]}
    };
    const cue = (hr, world = 'next', snap = sample) => ctx.lockModel(snap, world, hr, false, 'live', 0).title;
    assert.deepEqual([5.99,6,11,17,21,23].map(hr => cue(hr)),
      ['Rest well','Morning movement','Hydration break','Evening walk','Time to reflect','Rest well']);
    const y = sample.yutori, f = sample.finora, g = sample.family;
    const activity = (name, hr) => cue(hr,'next',{...sample,yutori:{...y,remainingActivities:[name]}});
    assert.equal(activity('Evening walk',7), 'Check your routine');
    assert.equal(activity('Morning walk',18), 'Check your routine');
    assert.equal(activity('Morning meditation',7), 'A quiet minute');
    assert.equal(cue(9,'water'), '1.75 L');
    assert.equal(cue(9,'water',{...sample,yutori:{ok:false}}),'No data');
    assert.equal(cue(9,'water',{...sample,yutori:{ok:true,waterToday:0}}),'0 L');
    assert.equal(ctx.lockModel(sample,'water',9,false,'live',0.5).compact, 'Queued');
    assert.equal(cue(9,'water',{...sample,yutori:{...y,waterToday:null}}), 'No log');
    assert.equal(cue(9,'oxygen'), '3/5');
    assert.equal(cue(9,'oxygen',{...sample,yutori:{...y,dailyGoal:0}}), 'No update');
    assert.equal(cue(9,'next',{...sample,yutori:{...y,completedToday:5}}), 'All clear');
    assert.equal(cue(9,'next',{...sample,yutori:{ok:false}}), 'No update');
    assert.equal(cue(9,'next',null), 'Offline');
    g.daysUntil = 1;
    assert.equal(cue(8), 'Care due tomorrow');
    y.dueTodayTasks = 1;
    y.dueTaskTitles = ['Secret commitment'];
    assert.equal(cue(8), '1 open task');
    f.paymentDueToday = true;
    assert.equal(cue(8), 'Payment due today');
    g.daysUntil = 0;
    assert.equal(cue(8), 'Care due today');
    g.overdueCount = 1;
    assert.equal(cue(8), 'Care overdue');
    assert.equal(cue(23), 'Rest well');
    g.hidden = true;
    assert.equal(cue(8), 'Payment due today');
    f.hidden = true;
    assert.equal(cue(8), '1 open task');
    y.hidden = true;
    assert.equal(cue(8), 'No update');
    g.hidden = f.hidden = y.hidden = false;
    const renderLock = (param, size, snapshot = sample, freshness = 'live') => {
      texts.length = 0;
      const p = ctx.parseParam(param);
      const w = ctx.buildWidget(p.world,size,{snapshot,freshness},p.forcePrivate,p.showAmounts,{simTime:{hour:18,minute:30}});
      return {text:texts.join(' '), url:w.url};
    };
    const url = 'https://example.org/family';
    ctx.Keychain.set('orbit.v2.familyUrl',url);
    for (const size of ['accessoryRectangular','accessoryInline','accessoryCircular']) {
      for (const param of ['next','cinema','brief','deck','family','yutori','finora','water','oxygen']) {
        const view = renderLock(param + ':amounts',size);
        assert.doesNotMatch(view.text, /₹|55000|Secret|%|streak/i);
        if (param === 'next') {
          assert.match(view.text,/Care/);
          assert.equal(view.url,url);
        }
        const masked = renderLock(param + ':private',size);
        assert.match(masked.text,/Private/);
        assert.doesNotMatch(masked.text,/Care|[0-9]|Secret|payment/i);
        assert.ok(!masked.url);
      }
    }
    assert.match(renderLock('next','accessoryRectangular',{...sample,generatedAt:'2000-01-01T10:00:00Z'}).text,/Refresh needed/);
    assert.match(renderLock('water','accessoryCircular',sample,'stale').text,/Refresh/);
    ctx.Keychain.set('orbit.v2.privateMode','true');
    assert.match(renderLock('next:amounts','accessoryInline').text,/Private/);
    ctx.Keychain.remove('orbit.v2.privateMode');
    ctx.Keychain.remove('orbit.v2.familyUrl');
    const linkSnap = {...sample,family:{ok:true,daysUntil:15,overdueCount:0},finora:{ok:true,paymentDueToday:false},
      yutori:{ok:true,dueTodayTasks:2,dueTaskTitles:['Secret']}};
    const linked = renderLock('next','accessoryRectangular',linkSnap);
    assert.match(linked.text,/2 open tasks/);
    assert.doesNotMatch(linked.text,/Secret/);
    assert.equal(linked.url,ctx.website('yutori'));
    linkSnap.finora.paymentDueToday=true;
    assert.equal(renderLock('next','accessoryRectangular',linkSnap).url,ctx.website('finora'));
    linkSnap.family.daysUntil=0;
    assert.equal(renderLock('next','accessoryRectangular',linkSnap).url,ctx.website('family'));
    assert.equal(actions.length,0);
    texts.length = 0;
    for (const param of ['', 'capture', 'actions', 'refresh', 'brief-text','finora-txns']) {
      const run = mkCinemaCtx(param,'water_plus',false);
      run.ctx.config.widgetFamily = 'accessoryRectangular';
      vm.runInContext(orbitCode.slice(0,orbitCode.indexOf('// Scriptable supports top-level await.')),run.ctx);
      await run.ctx.main();
      assert.ok(run.getWidget());
      assert.match(run.texts.join(' '),/ORBIT · SAMPLE/);
      assert.equal(run.actions.length,0);
    }
    for (const [param, family, expected] of [
      ['', 'accessoryCircular', '1.8 L'], ['  ', 'accessoryCircular', '1.8 L'],
      ['oxygen', 'accessoryCircular', '3/5'], ['water:private', 'accessoryCircular', 'Private'],
      ['next,sim:18:30', 'accessoryRectangular', '1 open task']
    ]) {
      const run = mkCinemaCtx(param, null, false);
      run.ctx.config.widgetFamily = family;
      vm.runInContext(orbitCode.slice(0,orbitCode.indexOf('// Scriptable supports top-level await.')),run.ctx);
      await run.ctx.main();
      assert.ok(run.texts.includes(expected), run.texts.join(' '));
      if (family === 'accessoryCircular') assert.equal(run.getWidget().addAccessoryWidgetBackground, true);
    }

    for (const [index, method] of ['presentAccessoryRectangular','presentAccessoryCircular','presentAccessoryCircular','presentAccessoryInline',null].entries()) {
      const run = mkCinemaCtx('',null,false);
      const original = run.ctx.ListWidget;
      const presented = [];
      run.ctx.ListWidget = function () {
        const w = new original();
        if (method) w[method] = async () => presented.push(method);
        return w;
      };
      run.ctx.Alert = function () {
        return {addAction() {}, addCancelAction() {}, presentSheet:async () => method ? index : -1};
      };
      vm.runInContext(orbitCode.slice(0,orbitCode.indexOf('// Scriptable supports top-level await.')),run.ctx);
      await run.ctx.previewLockScreen();
      assert.deepEqual(presented,method ? [method] : []);
      assert.equal(run.actions.length,0);
    }
    console.log('✓ Lock Screen priority, privacy, freshness, read-only routing and all three sizes passed.');
  }
  const cp = helperRun.ctx.parseParam('cinema,pack:obsidian,font:modern,sim:23:30,sheet:finora');
  assert.equal(cp.world, 'cinema');
  assert.equal(cp.pack, 'obsidian');
  assert.equal(cp.font, 'modern');
  assert.equal(cp.initialSheet, 'finora');
  assert.deepEqual(cp.simTime, { hour: 23, minute: 30 });
  assert.equal(helperRun.ctx.parseParam('cinema,unknown').forcePrivate, true);
  assert.deepEqual(vm.runInContext('Object.keys(SCENE_PACKS)', helperRun.ctx).sort(), ['aurora', 'cinema', 'obsidian']);

  // Night-sleep refresh sleeps until 06:00 when idle, caps at 3h with outbox
  const sleepIdle = helperRun.ctx.nextRefreshDate(new Date('2026-12-28T23:30:00'), { simHour: 23, hasOutbox: false });
  assert.equal(sleepIdle.getHours(), 6);
  const sleepQueue = helperRun.ctx.nextRefreshDate(new Date('2026-12-28T23:30:00'), { simHour: 23, hasOutbox: true });
  assert.ok((sleepQueue.getTime() - new Date('2026-12-28T23:30:00').getTime()) <= 181 * 60000);

  // Finora exact fixture math (₹4,650 safe -> ₹930 shield -> ₹744/d -> ₹320 short of ₹4,970 plan)
  const fFixture = { safeToSpend: 4650, daysLeft: 5, dailyAllowance: 930, paceState: 'watch', burnSeries: [5000, 4650], idealSeries: [5000, 4970] };
  assert.equal(helperRun.ctx.mindfulFinance(fFixture).bufferReserve, 930);
  assert.equal(helperRun.ctx.mindfulFinance(fFixture).targetDaily, 744);
  assert.equal(helperRun.ctx.finoraPlanGap(fFixture).gap, -320);
  assert.equal(helperRun.ctx.finoraPlanGap({ burnSeries: [5000, 4500], idealSeries: [5000, 4500] }).gap, 0);

  // Smart opening priority: overdue care beats budget risk; budget risk beats habits
  assert.equal(helperRun.ctx.pickInitialCinemaSheet({ family: { ok: true, overdueCount: 1 }, finora: { ok: true, paceState: 'over' }, yutori: { ok: true, dueTodayTasks: 1 } }), 'growing');
  assert.equal(helperRun.ctx.pickInitialCinemaSheet({ family: { ok: true, overdueCount: 0, daysUntil: 9 }, finora: { ok: true, paceState: 'over', safeToSpend: -100 }, yutori: { ok: true, dueTodayTasks: 0, remainingActivities: ['Read'], dailyGoal: 5, completedToday: 2 } }), 'finora');

  // Navigation wrapping, direct jump, active-tab detail toggle, ordinary refresh preserves sheet
  cMem.clear();
  assert.equal(helperRun.ctx.applyCinemaAction(null, { family: { ok: true }, finora: { ok: true }, yutori: { ok: true, dueTodayTasks: 1 } }).sheet, 'yutori');
  assert.equal(helperRun.ctx.applyCinemaAction('cinema_prev', { family: { ok: true }, finora: { ok: true }, yutori: { ok: true } }).sheet, 'growing');
  assert.equal(helperRun.ctx.applyCinemaAction('cinema_next', { family: { ok: true }, finora: { ok: true }, yutori: { ok: true } }).sheet, 'yutori');
  assert.equal(helperRun.ctx.applyCinemaAction('cinema_finora', { family: { ok: true }, finora: { ok: true }, yutori: { ok: true } }).sheet, 'finora');
  assert.equal(helperRun.ctx.applyCinemaAction('cinema_finora', { family: { ok: true }, finora: { ok: true }, yutori: { ok: true } }).detail, true);
  assert.equal(helperRun.ctx.applyCinemaAction(null, { family: { ok: true }, finora: { ok: true }, yutori: { ok: true } }).sheet, 'finora');

  // Render all 3 Cinema sheets × Front/Detail × public/private + water_plus visibility check
  let cinemaRendered = 0;
  for (const sh of ['yutori', 'finora', 'growing']) {
    for (const det of [false, true]) {
      for (const priv of [false, true]) {
        cMem.clear();
        const capOn = sh === 'yutori' && !priv && !det;
        const r = mkCinemaCtx((priv ? 'cinema:private' : 'cinema') + ',sheet:' + sh, det ? 'cinema_detail' : null, capOn);
        await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', r.ctx, { filename: 'Orbit.js' });
        assert.ok(r.getWidget(), `Cinema failed for ${sh}/${det}/${priv}`);
        for (const reqAct of ['cinema_prev', 'cinema_yutori', 'cinema_finora', 'cinema_growing', 'cinema_next']) {
          assert.ok(r.actions.includes(reqAct), `Cinema missing dock control ${reqAct}`);
        }
        if (priv) assert.doesNotMatch(r.texts.join(' '), /₹|Aria|Water|Read|Dining|7,420|First Big Smile/);
        if (capOn) assert.ok(r.actions.includes('water_plus'), 'Water + must show when capture is configured and public');
        else assert.ok(!r.actions.includes('water_plus'), 'Water + must stay hidden when unconfigured, private, or in detail');
        // No duplicate footer metric inside scene on front view (e.g. demo 3/5 appears exactly once!)
        if (!det) assert.equal(r.texts.filter((x) => x === '3/5').length, priv ? 0 : 1, 'Show progress once and only outside privacy mode');
        cinemaRendered++;
      }
    }
  }
  // Verify Growing memoryMode respects open tasks, and Finora detail includes review count + legend
  const memBlocked = helperRun.ctx.buildCinemaModel({
    family: { ok: true, overdueCount: 0, daysUntil: 15, latestMemoryTitle: 'Smile', childName: 'Aria', totalVaccines: 14, doneVaccines: 3 },
    yutori: { ok: true, completedToday: 5, dailyGoal: 5, dueTodayTasks: 1 },
    finora: { ok: true }
  }, 'growing', false, 20, {});
  assert.equal(memBlocked.italic, false, 'Memory quote must NOT hide an open due task');
  const finDet = helperRun.ctx.buildCinemaModel({
    family: { ok: true }, yutori: { ok: true },
    finora: { ok: true, safeToSpend: 4650, daysLeft: 5, dailyAllowance: 930, paceState: 'watch', pendingReviewCount: 2, burnSeries: [5000, 4650], idealSeries: [5000, 4970], topCategory: { name: 'Housing', sharePct: 35 } }
  }, 'finora', false, 19, {});
  assert.ok(finDet.detailLine.includes('2 unreviewed') && finDet.detailLine.includes('Actual') && finDet.detailLine.includes('Plan'));
  assert.ok(!/[✦●┄]/.test(finDet.detailLine), 'FINORA Cinema detailLine must not emit raw Unicode symbols');
  // Verify HTML login-page rejection works on unified httpPostJson for Capture Gateway too!
  const htmlCtx = mkCinemaCtx('cinema', null, true);
  htmlCtx.ctx.Request = function () { this.response = { statusCode: 200 }; this.loadString = async () => '<!DOCTYPE html><html>Login</html>'; };
  vm.runInContext(orbitCode.slice(0, orbitCode.indexOf('// Scriptable supports top-level await.')), htmlCtx.ctx);
  const htmlRes = await htmlCtx.ctx.postCaptureGateway({ action: 'ping' }, 5);
  assert.ok(String(htmlRes.error).startsWith('HTML_RESPONSE'), 'Capture Gateway must reject HTML login redirects cleanly');

  // Verify real age-chapter parser for Growing Botanical Growth Rings
  assert.equal(helperRun.ctx.parseAgeWeeks('7w'), 7);
  assert.ok(helperRun.ctx.parseAgeWeeks('3m') > 12 && helperRun.ctx.parseAgeWeeks('3m') < 14);
  assert.equal(helperRun.ctx.parseAgeWeeks('14d'), 2);
  assert.equal(helperRun.ctx.parseAgeWeeks(''), 6);

  // Verify unsupported family returns setup hint
  const smallC = mkCinemaCtx('cinema', null, false);
  smallC.ctx.config.widgetFamily = 'small';
  await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', smallC.ctx, { filename: 'Orbit.js' });
  assert.ok(smallC.texts.join(' ').includes('Medium'), 'Small Cinema widget must show setup hint');

  // Verify GROWING shows next appointment date (NOT noisy 8/46) and FINORA over-cap says 'over cap' (NOT vague 'Pause')
  const gModel = helperRun.ctx.buildCinemaModel({
    family: { ok: true, overdueCount: 0, daysUntil: 16, nextDayShort: 'Wed 13 Jan', totalVaccines: 46, doneVaccines: 8, childName: 'Aria', ageShort: '7w', daysSinceMemory: 4 },
    yutori: { ok: true, completedToday: 1, dailyGoal: 8, dueTodayTasks: 1 },
    finora: { ok: true, safeToSpend: -3200, overCapBy: 3200, daysLeft: 4, dailyAllowance: 0, paceState: 'over', unpaidCommitted: 5000, topCategory: { name: 'Dining', sharePct: 30 }, topCategoryDeltaPct: 22 }
  }, 'growing', false, 19, {});
  assert.ok(gModel.metrics.some((m) => m.text === 'Wed 13 Jan'), 'GROWING must display appointment date');
  assert.ok(!gModel.metrics.some((m) => m.text === '8/46'), 'GROWING must drop noisy 8/46 ratio from front card');
  assert.match(gModel.detailLine,/Wed 13 Jan/);
  assert.equal(gModel.footer.finora.label, 'Over', 'FINORA dock must show Over instead of vague Pause');
  const gDueModel = helperRun.ctx.buildCinemaModel({
    family: { ok: true, overdueCount: 0, daysUntil: 16, nextTitle: 'Pentavalent-2 +2', nextDayShort: 'Wed 13 Jan', childName: 'Aria', ageShort: '7w' },
    yutori: { ok: true }, finora: { ok: true }
  }, 'growing', false, 19, {});
  assert.equal(gDueModel.headline, 'Pentavalent-2 (3 due)', 'GROWING headline must expand cryptic +2 to (3 due)');
  const fOverModel = helperRun.ctx.buildCinemaModel({
    family: { ok: true }, yutori: { ok: true },
    finora: { ok: true, period: '2026-12', safeToSpend: -3200, overCapBy: 3200, daysLeft: 4, dailyAllowance: 0, paceState: 'over', unpaidCommitted: 5000, topCategory: { name: 'Dining', sharePct: 30 }, topCategoryDeltaPct: 22 }
  }, 'finora', false, 19, {});
  assert.ok(fOverModel.headline.includes('over cap'), 'FINORA over-cap hero must state exact over-cap amount');
  assert.ok(fOverModel.detailLine.includes('up 22% vs Nov') && fOverModel.detailLine.includes('Bills '), 'FINORA detail must use plain-English vs Nov delta & unpaid bills');
  assert.equal(fOverModel.eyebrowRight, 'OVER CAP · 4D LEFT', 'FINORA eyebrow must clarify days left');

  // Verify Bridge recentTxns & privacy redaction
  const bSnap = ctx1.buildOrbitSnapshot_(ctx1.PropertiesService.getScriptProperties(), false);
  assert.ok(Array.isArray(bSnap.finora.recentTxns) && bSnap.finora.recentTxns.length <= 3, 'Bridge must return up to 3 recentTxns');
  assert.strictEqual(typeof bSnap.finora.overCapBy, 'number');
  assert.ok(Array.isArray(masked.finora.recentTxns) && masked.finora.recentTxns.length === 0, 'Hidden FINORA must redact recentTxns');
  assert.strictEqual(masked.finora.overCapBy, null, 'Hidden FINORA must redact overCapBy');

  // Scriptable tap -> force:true -> refreshed transaction list, without retrying any writes.
  cMem.clear();
  const fresh = mkCinemaCtx('details','detail_finora',true);
  const client = fresh.ctx;
  vm.runInContext(orbitCode.slice(0,orbitCode.indexOf('// Scriptable supports top-level await.')),client);
  client.Keychain.set('orbit.v2.url','https://script.google.com/macros/s/abc/exec');
  client.Keychain.set('orbit.v2.token',SECRET);
  client.writeCache({...oldList,generatedAt:new Date().toISOString()});
  const requests = [];
  let offline = false;
  client.Request = function () {
    this.response = {statusCode:offline ? 503 : 200};
    this.loadString = async () => {
      const body = JSON.parse(this.body);
      requests.push(body.action);
      if (body.action === 'finora_cash_expense') return JSON.stringify({ok:true});
      assert.equal(body.force,true);
      return JSON.stringify({...readLedger(body.force),generatedAt:new Date().toISOString()});
    };
  };
  await client.main();
  assert.deepEqual(requests,['snapshot']);
  assert.ok(fresh.texts.includes('RECENT'));
  assert.match(fresh.texts.join(' '),/New capture.*10:50/);
  assert.doesNotMatch(fresh.texts.join(' '),/Backfill|over pace|under pace/);
  const saved = await client.submitCaptureWithOutbox({action:'finora_cash_expense',amount:12,merchant:'Coffee'});
  assert.ok(saved.ok);
  ledgerEntry('Coffee','2026-12-26 11:05:00',-12);
  offline = true;
  assert.equal((await client.loadSnapshotForWidget(false,{cacheOnly:true})).freshness,'stale');
  offline = false;
  assert.equal((await client.loadSnapshotForWidget(false,{cacheOnly:true})).snapshot.finora.recentTxns[0].id,'COFFEE');
  await client.loadSnapshotForWidget(false);
  assert.deepEqual(requests,['snapshot','finora_cash_expense','snapshot','snapshot']);
  const snap = client.demoSnapshot();
  snap.family.latestMemoryTitle = 'First smile';
  snap.family.daysUntil = 14;
  snap.brief.gentlePrompt = 'Recent memory: “First smile”. Notice one small joy today.';
  const care = client.buildCinemaModel(snap,'growing',false,13,{});
  assert.doesNotMatch(care.detailLine,/First smile|small joy/);
  assert.match(care.detailLine,/Tue 29 Dec/);
  snap.yutori = {ok:true,completedToday:5,dailyGoal:5};
  const memory = client.buildCinemaModel(snap,'growing',false,13,{});
  assert.match(memory.headline,/First smile/);
  assert.match(memory.detailLine,/Saved 4d ago/);
  assert.doesNotMatch(memory.detailLine,/First smile|Book slot/);
  assert.doesNotMatch(client.buildCinemaModel(snap,'growing',true,13,{}).detailLine,/smile/);
  cMem.clear();

  // Verify nav taps read cacheOnly (0 network calls even when cache is 40 min old!)
  const navCtx = mkCinemaCtx('cinema', 'cinema_next', false);
  const navUrls = [];
  navCtx.ctx.Keychain.contains = (k) => ['orbit.v2.url', 'orbit.v2.token', 'orbit.v4.snapshot'].includes(k);
  navCtx.ctx.Keychain.get = (k) => k === 'orbit.v2.url' ? 'https://script.google.com/macros/s/abc/exec' : k === 'orbit.v2.token' ? 'x'.repeat(64) : JSON.stringify(Object.assign(helperRun.ctx.demoSnapshot(), { generatedAt: new Date(Date.now() - 40 * 60000).toISOString() }));
  navCtx.ctx.Request = function (u) { navUrls.push(u); this.response = { statusCode: 200 }; this.loadString = async () => JSON.stringify({ ok: false }); };
  await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', navCtx.ctx, { filename: 'Orbit.js' });
  assert.equal(navUrls.length, 0, 'Navigation tap cinema_next must NOT hit the network');

  // Verify finora-txns / details 4-tab deck (public + private, ‹ › nav, merchant cleanup) & actions (small + medium)
  assert.equal(helperRun.ctx.cleanMerchantLabel('unspecified', 'Debt Service'), 'Debt Service');
  assert.equal(helperRun.ctx.cleanMerchantLabel('', 'Dining'), 'Dining');
  const txPub = mkCinemaCtx('finora-txns', null, true);
  await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', txPub.ctx, { filename: 'Orbit.js' });
  assert.ok(txPub.texts.join(' ').includes('Corner Bakery') && txPub.texts.join(' ').includes('Check') && txPub.texts.join(' ').includes('Expense'));
  assert.ok(txPub.actions.includes('detail_prev') && txPub.actions.includes('detail_next'));
  for (const [actId, mustInclude] of [['detail_yutori', 'YUTORI'], ['detail_growing', 'GROWING'], ['detail_brief', 'DAILY SUMMARY']]) {
    const dtR = mkCinemaCtx('details', actId, true);
    await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', dtR.ctx, { filename: 'Orbit.js' });
    assert.ok(dtR.texts.join(' ').includes(mustInclude), `details (${actId}) missing ${mustInclude}`);
  }
  for (const privAct of ['detail_finora', 'detail_yutori', 'detail_growing', 'detail_brief']) {
    const txPriv = mkCinemaCtx('details:private', privAct, true);
    await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', txPriv.ctx, { filename: 'Orbit.js' });
    assert.doesNotMatch(txPriv.texts.join(' '), /Corner Bakery|City Metro|₹|Ishu|Pentavalent/);
    assert.ok(txPriv.texts.join(' ').includes('masked'), `details:private (${privAct}) must show masked notice`);
  }
  const typo = mkCinemaCtx('details,unknown', 'detail_growing', true);
  await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', typo.ctx);
  assert.match(typo.texts.join(' '), /masked · unrecognized widget parameter/);
  assert.doesNotMatch(typo.texts.join(' '), /Ishu|Pentavalent/);
  const hiddenCare = mkCinemaCtx('details', 'detail_growing', false);
  vm.runInContext(orbitCode.slice(0,orbitCode.indexOf('// Scriptable supports top-level await.')), hiddenCare.ctx);
  const privateSample = hiddenCare.ctx.demoSnapshot();
  privateSample.family.hidden = true;
  hiddenCare.ctx.buildWidget('details','medium',{snapshot:privateSample,freshness:'live'},false,false,{actionId:'detail_growing'});
  assert.match(hiddenCare.texts.join(' '), /Growing Together or Bridge privacy settings/);
  assert.doesNotMatch(hiddenCare.texts.join(' '), /Ishu|Pentavalent/);
  const aiSnap = Object.assign(helperRun.ctx.demoSnapshot(), {
    generatedAt: new Date().toISOString(),
    brief: Object.assign({}, helperRun.ctx.demoSnapshot().brief, { source: 'gemini' })
  });
  const aiDetail = mkCinemaCtx('details', 'detail_brief', true);
  aiDetail.ctx.Keychain.contains = (k) => ['orbit.v2.url', 'orbit.v2.token', 'orbit.v4.snapshot'].includes(k);
  aiDetail.ctx.Keychain.get = (k) => k === 'orbit.v4.snapshot' ? JSON.stringify(aiSnap) : k === 'orbit.v2.url' ? 'https://script.google.com/macros/s/abc/exec' : 'x'.repeat(64);
  await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', aiDetail.ctx, { filename: 'Orbit.js' });
  assert.ok(aiDetail.texts.join(' ').includes('AI SUMMARY'), 'details brief tab must label AI SUMMARY when source=gemini');
  const aiCinema = mkCinemaCtx('cinema,sheet:finora', 'cinema_detail', true);
  aiCinema.ctx.Keychain.contains = aiDetail.ctx.Keychain.contains;
  aiCinema.ctx.Keychain.get = aiDetail.ctx.Keychain.get;
  await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', aiCinema.ctx, { filename: 'Orbit.js' });
  assert.ok(aiCinema.texts.includes('AI'), 'cinema must display AI pill when brief.source is gemini');
  for (const sz of ['small', 'medium']) {
    const actR = mkCinemaCtx('actions', null, true);
    actR.ctx.config.widgetFamily = sz;
    await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', actR.ctx, { filename: 'Orbit.js' });
    assert.ok(actR.actions.includes('water_plus'), `actions (${sz}) must expose inline water_plus`);
    assert.ok(actR.texts.includes('+500 ml') && actR.texts.includes('+ Expense') && actR.texts.includes('+ Memory') && actR.texts.includes('AI Log'));
    assert.ok(actR.texts.some((t) => /ml left|L left|Goal met|Tap to log/.test(t)), `actions (${sz}) must include water micro-stat`);
  }
  const doneSnap = Object.assign(helperRun.ctx.demoSnapshot(), {
    demo: false,
    generatedAt: new Date().toISOString(),
    yutori: Object.assign({}, helperRun.ctx.demoSnapshot().yutori, {
      dueTasks: [{ id: 'T-101', title: 'Pay bill' }],
      remainingItems: [{ id: 'WALK', name: 'Walk' }]
    })
  });
  const ytDone = mkCinemaCtx('details', 'detail_yutori', true);
  const ytOrigHas = ytDone.ctx.Keychain.contains;
  const ytOrigGet = ytDone.ctx.Keychain.get;
  ytDone.ctx.Keychain.contains = (k) => k === 'orbit.v4.snapshot' || k === 'orbit.v2.url' || k === 'orbit.v2.token' || ytOrigHas(k);
  ytDone.ctx.Keychain.get = (k) => k === 'orbit.v4.snapshot' ? JSON.stringify(doneSnap) : k === 'orbit.v2.url' ? 'https://script.google.com/macros/s/abc/exec' : k === 'orbit.v2.token' ? 'x'.repeat(64) : ytOrigGet(k);
  await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', ytDone.ctx, { filename: 'Orbit.js' });
  assert.ok(ytDone.actions.some(id=>id.startsWith('yutori_done_')), 'details yutori tab must expose 1-tap Done when capture is configured and task/habit id exists');
  assert.equal(helperRun.ctx.pickTopCompletableYutori(doneSnap).payload.action, 'yutori_task_complete');
  assert.equal(helperRun.ctx.pickTopCompletableYutori(doneSnap).payload.taskId, 'T-101');

  // Verify Tactile Obsidian Diorama plates exist, are valid lightweight JPEGs, and fallback works cleanly
  const assetDir = path.join(ROOT, 'assets');
  const expectedPlates = ['yutori_dawn.jpg', 'yutori_day.jpg', 'yutori_dusk.jpg', 'yutori_night.jpg', 'yutori_complete.jpg', 'finora_dawn.jpg', 'finora_day.jpg', 'finora_dusk.jpg', 'finora_night.jpg', 'finora_tight.jpg', 'finora_over.jpg', 'growing_dawn.jpg', 'growing_day.jpg', 'growing_dusk.jpg', 'growing_night.jpg', 'growing_overdue.jpg'];
  let totalPlateBytes = 0;
  for (const name of expectedPlates) {
    const buf = fs.readFileSync(path.join(assetDir, name));
    assert.ok(buf.length > 5000 && buf.length < 60000, `${name} unexpected size: ${buf.length}`);
    assert.equal(buf[0], 0xff); assert.equal(buf[1], 0xd8);
    totalPlateBytes += buf.length;
  }
  assert.ok(totalPlateBytes < 600000, `Total plates too large: ${totalPlateBytes}`);
  // Run the standalone preview without a browser and check its embedded assets
  // and scene choices against the same fixtures used by the device renderer.
  const previewHtml = fs.readFileSync(path.join(ROOT, 'preview.html'), 'utf8');
  const elements = new Map();
  const preview = vm.createContext({ document: { querySelectorAll: () => [], getElementById(id) {
    if (!elements.has(id)) elements.set(id, { classList: { toggle() {} }, setAttribute() {} });
    return elements.get(id);
  } } });
  vm.runInContext(previewHtml.match(/<script>([\s\S]+?)<\/script>/)[1], preview, { filename: 'preview.html' });
  const publicDir = path.resolve(ROOT, '../docs/orbit');
  const portrait = fs.readFileSync(path.join(publicDir,'index.html'),'utf8');
  const imported = JSON.parse(fs.readFileSync(path.join(publicDir,'Orbit.scriptable'),'utf8'));
  assert.equal(imported.name,'Orbit');
  assert.equal(imported.always_run_in_app,false);
  const normEol = s => String(s).replace(/\r\n/g, '\n');
  assert.ok(normEol(imported.script) === normEol(orbitCode), 'Stale Scriptable package. Run node orbit/sync-preview.cjs');
  assert.ok(portrait.includes('href="Orbit.scriptable"'));
  for (const marker of ['ORBIT LOCK MODEL','SHARED WATERSHED']) {
    const region = new RegExp('// BEGIN '+marker+'[\\s\\S]*?// END '+marker);
    const match = portrait.match(region);
    assert.ok(match && normEol(match[0]) === normEol(orbitCode.match(region)[0]), 'Stale portrait code. Run node orbit/sync-preview.cjs');
  }
  assert.ok(portrait.match(/^const PLATES = .*;$/m)[0] === previewHtml.match(/^const PLATES = .*;$/m)[0], 'Stale portrait images');
  new vm.Script(portrait.match(/<script>([\s\S]+?)<\/script>/)[1], {filename:'orbit/index.html'});
  const images = vm.runInContext('PLATES', preview);
  for (const name of expectedPlates) {
    const jpeg = fs.readFileSync(path.join(assetDir, name)).toString('base64');
    assert.ok(images[name] === 'data:image/jpeg;base64,' + jpeg, 'Stale preview image: ' + name);
  }
  const cinema = helperRun.ctx;
  const times = [[6.5, 'dawn'], [13, 'day'], [18.5, 'dusk'], [22.75, 'night']];
  for (const [hr, phase] of times) {
    for (const state of ['normal', 'tight', 'over', 'overdue']) {
      for (const goal of [false, true]) for (const priv of [false, true]) {
        const snap = {
          yutori: { ok: true, completedToday: goal ? 8 : 3, dailyGoal: 8 },
          finora: { ok: true, safeToSpend: state === 'over' ? -10 : 500, dailyAllowance: 100, paceState: state === 'tight' ? 'watch' : state === 'over' ? 'over' : 'calm' },
          family: { ok: true, overdueCount: state === 'overdue' ? 1 : 0 }
        };
        const plates = preview.previewPlates(phase, state, goal, priv);
        for (const sheet of ['yutori', 'finora', 'growing']) {
          const model = cinema.buildCinemaModel(snap, sheet, priv, hr, {});
          const chosen = cinema.selectPlateName(sheet, hr, model, snap, priv);
          let expected = sheet + '_' + phase + '.jpg';
          if (!priv && phase === 'dusk') {
            if (sheet === 'yutori' && goal) expected = 'yutori_complete.jpg';
            if (sheet === 'finora' && state === 'tight') expected = 'finora_tight.jpg';
            if (sheet === 'finora' && state === 'over') expected = 'finora_over.jpg';
            if (sheet === 'growing' && state === 'overdue') expected = 'growing_overdue.jpg';
          }
          assert.equal(chosen, expected);
          assert.equal(plates[sheet], chosen, 'Preview mismatch at ' + hr + ' for ' + sheet);
        }
      }
    }
  }
  assert.equal(cinema.selectPlateName('finora', 18, { overCap: true }, { finora: { hidden: true } }), 'finora_dusk.jpg');
  assert.equal(cinema.selectPlateName('growing', 18, { overdue: true }, { family: { hidden: true } }), 'growing_dusk.jpg');
  const newMoon = new Date('2000-01-06T18:14:00Z');
  const fullMoon = new Date('2000-01-21T12:00:00Z');
  for (const [hr, phase] of [[5.49, 'night'], [5.5, 'dawn'], [9, 'day'], [17, 'dusk'], [20.49, 'dusk'], [20.5, 'night']]) {
    assert.equal(cinema.watershedTimePhase(hr), phase);
    assert.equal(cinema.buildCinemaModel({}, 'yutori', false, hr, {}).isNight, phase === 'night');
    assert.equal(cinema.watershedMoonEvent(hr, newMoon), phase === 'night' ? 'new' : 'none');
    assert.equal(cinema.watershedMoonEvent(hr, fullMoon), phase === 'night' ? 'full' : 'none');
  }
  assert.equal(cinema.watershedMoonEvent(23, new Date('2000-01-14T00:00:00Z')), 'none');
  // Canvas and DrawContext both consume exactly the same offline scene code.
  const region = /\/\/ BEGIN SHARED WATERSHED[\s\S]*?\/\/ END SHARED WATERSHED/;
  assert.ok(previewHtml.match(region)[0] === orbitCode.match(region)[0], 'Run node orbit/sync-preview.cjs');
  for (const sky of ['natural', 'universe', 'minimal']) {
    const config = cinema.parseParam('cinema,sky:' + sky + ',sim:22:45');
    assert.equal(config.sky, sky);
    assert.equal(config.forcePrivate, false);
  }
  assert.equal(cinema.parseParam('cinema').sky, 'natural');
  assert.equal(cinema.parseParam('cinema,sky:unknown').forcePrivate, true);
  assert.equal(cinema.parseParam('cinema:private,sky:universe').forcePrivate, true);

  const at = (hr, mode = 'natural', override) => cinema.watershedState(newMoon, hr, mode, override);
  assert.deepStrictEqual(at(6.5), at(6.99), 'No re-roll between widget refresh slots');
  assert.notEqual(at(6.5).slot, at(7).slot);
  assert.notEqual(at(6.5).day, cinema.watershedState(fullMoon, 6.5, 'natural').day);
  const trace = (env, scene, seconds = 0) => {
    const ops = [];
    const record = type => (...args) => {
      for (const n of args.flat(2)) if (typeof n === 'number') assert.ok(Number.isFinite(n));
      ops.push([type, ...args]);
    };
    cinema.paintWatershed({ line: record('line'), polygon: record('polygon'), ellipse: record('ellipse') }, env, scene, seconds);
    return ops;
  };
  const bench = { sheet: 'yutori', plate: 'yutori_night.jpg' };
  const grove = { sheet: 'growing', plate: 'growing_night.jpg' };
  const lake = { sheet: 'finora', plate: 'finora_day.jpg' };
  const light = at(23, 'natural', { lunar: 0.5 });
  const dark = at(23, 'natural', { lunar: 0 });
  assert.ok(light.moonUp && !dark.moonUp);
  assert.ok(trace(light, bench).some(op => op[0] === 'polygon'));
  assert.ok(!trace(dark, bench).some(op => op[0] === 'polygon'));
  assert.ok(trace(light, grove).some(op => op[0] === 'polygon'));
  assert.ok(trace(light, { ...grove, memories: 6 }).length > trace(light, grove).length);
  assert.deepStrictEqual(trace(light, { ...grove, memories: 6 }), trace(light, { ...grove, memories: 90 }));
  assert.deepStrictEqual(trace(at(13), grove), trace(at(13), { ...grove, memories: 6 }));
  assert.ok(trace(light, { ...bench, goal: true }).length > trace(light, bench).length);
  assert.deepStrictEqual(trace(light, bench), trace(light, bench));
  assert.notDeepStrictEqual(trace(light, bench), trace(light, bench, 2));
  assert.deepStrictEqual(trace(at(23, 'minimal'), bench), trace(at(23, 'minimal'), bench, 2));
  assert.deepStrictEqual(trace(at(23, 'minimal'), bench), trace(light, { ...bench, detail: true }));
  assert.equal(trace(at(13, 'minimal'), lake).length, 0);

  const seen = new Set();
  for (let i = 1; i <= 90; i++) {
    const date = new Date(2026, 0, i);
    for (let hour = 0; hour < 24; hour += 0.5) {
      const env = cinema.watershedState(date, hour, 'natural');
      assert.notEqual(env.event, 'visitor');
      assert.equal(env.phase, cinema.watershedTimePhase(hour));
      if (env.event === 'meteor') assert.ok(env.night && !env.moonUp);
      if (env.event === 'butterfly') assert.equal(env.phase, 'day');
      if (env.event === 'birds' || env.event === 'boat') assert.ok(!env.night);
      seen.add(env.event);
    }
    const alternate = cinema.watershedState(date, 23, 'universe');
    if (alternate.event === 'visitor') {
      assert.ok(!alternate.moonUp);
      seen.add('visitor');
    }
  }
  for (const event of ['meteor', 'visitor', 'boat', 'birds', 'smoke', 'butterfly', 'none']) {
    assert.ok(seen.has(event), 'Unreachable event ' + event);
    if (event === 'none') continue;
    preview.chooseEvent(event);
    assert.equal(vm.runInContext('previewEnvironment(TIMES.find(t=>t.id===S.time).hr).event', preview), event);
  }
  for (const phase of ['new','waxing','first','gibbous','full','waning','last','crescent']) {
    preview.toggleMoon(phase);
    const env = vm.runInContext('previewEnvironment(TIMES.find(t=>t.id===S.time).hr)', preview);
    assert.equal(env.moonUp, phase !== 'new', 'Wrong preview time for ' + phase);
    assert.equal(env.event, phase === 'new' ? 'meteor' : 'none');
  }
  preview.toggleMoon('crescent');
  assert.equal(vm.runInContext('S.moon', preview), 'none');
  console.log('✓ Orbit sky passed 90 days of half-hour slots, lunar visibility, discovery, motion and parity checks.');
  console.log('✓ Orbit preview matches 16 assets and 192 widget scene choices, including privacy and lunar checks.');
  assert.equal(helperRun.ctx.smartHeadline('Complete PFIS v1.0.2 dashboard'), 'Ship PFIS dashboard');
  assert.equal(helperRun.ctx.smartHeadline('Evening walk'), 'Evening walk');
  assert.equal(helperRun.ctx.isValidJpegBytes(new Uint8Array([0xff, 0xd8, ...new Array(2000).fill(0)])), true);
  assert.equal(helperRun.ctx.isValidJpegBytes(new Uint8Array([0x3c, 0x21, ...new Array(2000).fill(0)])), false, 'Reject HTML disguised as JPEG');
  assert.equal(helperRun.ctx.isValidJpegBytes(new Uint8Array([0xff, 0xd8, ...new Array(260000).fill(0)])), false, 'Reject oversized plate');
  assert.equal(helperRun.ctx.cachedPlateCount(), 0);

  // Render all 3 sheets with a mocked cached plate Image to verify drawImageInRect compositing path
  let plateDrawCalls = 0;
  const pCtx = mkCinemaCtx('cinema', null, true);
  pCtx.ctx.Image = { fromFile: () => ({ __mockPlate: true }) };
  const origDC = pCtx.ctx.DrawContext;
  pCtx.ctx.DrawContext = function () {
    const dc = new origDC();
    dc.drawImageInRect = () => { plateDrawCalls++; };
    return dc;
  };
  pCtx.ctx.FileManager.local = () => {
    const base = {
      libraryDirectory: () => '/lib', documentsDirectory: () => '/docs',
      joinPath: (...a) => a.join('/'),
      fileExists: (p) => String(p).includes('OrbitPlates_v4') && String(p).endsWith('.jpg'),
      createDirectory: () => {}, readString: () => null, writeString: () => {}
    };
    return base;
  };
  for (const sh of ['yutori', 'finora', 'growing']) {
    const pr = mkCinemaCtx('cinema,sheet:' + sh, null, true);
    pr.ctx.Image = pCtx.ctx.Image;
    pr.ctx.DrawContext = pCtx.ctx.DrawContext;
    pr.ctx.FileManager = pCtx.ctx.FileManager;
    await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', pr.ctx, { filename: 'Orbit.js' });
  }
  assert.equal(plateDrawCalls, 3, 'Each Cinema sheet must composite its cached diorama plate');
  // Verify micro-labels render on public graphs and stay masked on :private
  const pubLabels = []; const privLabels = [];
  cMem.clear();
  const lCtx = mkCinemaCtx('cinema,sheet:finora', 'cinema_detail', true);
  lCtx.ctx.Image = pCtx.ctx.Image;
  lCtx.ctx.FileManager = pCtx.ctx.FileManager;
  const baseDC2 = lCtx.ctx.DrawContext;
  lCtx.ctx.DrawContext = function () { const dc = new baseDC2(); const dt = dc.drawText.bind(dc); dc.drawText = (t) => { pubLabels.push(String(t)); dt(t); }; return dc; };
  await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', lCtx.ctx, { filename: 'Orbit.js' });
  assert.ok(pubLabels.includes('Cap') && pubLabels.includes('Plan') && pubLabels.includes('20% kept') && pubLabels.includes('Actual') && pubLabels.includes('Now'), 'FINORA Detail graph must draw Cap/Plan/20% kept/Actual/Now labels');
  // Front View over Watershed plate stays atmospheric (no floating chart labels cutting across stone dam!)
  const frontLabels = []; cMem.clear();
  const fCtx = mkCinemaCtx('cinema,sheet:finora', null, true);
  fCtx.ctx.Image = pCtx.ctx.Image;
  fCtx.ctx.FileManager = pCtx.ctx.FileManager;
  fCtx.ctx.DrawContext = function () { const dc = new baseDC2(); const dt = dc.drawText.bind(dc); dc.drawText = (t) => { frontLabels.push(String(t)); dt(t); }; return dc; };
  await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', fCtx.ctx, { filename: 'Orbit.js' });
  assert.ok(!frontLabels.includes('Cap') && !frontLabels.includes('Plan'), 'Watershed Front View must stay pure atmospheric without floating chart labels');
  cMem.clear();
  const lpCtx = mkCinemaCtx('cinema:private,sheet:finora', null, true);
  lpCtx.ctx.DrawContext = function () { const dc = new baseDC2(); const dt = dc.drawText.bind(dc); dc.drawText = (t) => { privLabels.push(String(t)); dt(t); }; return dc; };
  await vm.runInContext('(async () => {\n' + orbitCode + '\n})()', lpCtx.ctx, { filename: 'Orbit.js' });
  assert.ok(!privLabels.includes('Now') && !privLabels.includes('Cap'), 'Private FINORA graph must NOT draw data labels');

  console.log(`✓ Orbit · Cinema passed all ${cinemaRendered}/12 renders + dock, speed, insights, finora-txns, actions, diorama plates (${Math.round(totalPlateBytes / 1024)} KB), night-sleep, SCENE_PACKS, math, priority & privacy tests!`);
}

testOrbitRenders().catch((err) => {
  console.error(err);
  process.exit(1);
});

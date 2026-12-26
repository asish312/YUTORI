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
  const propsStore = Object.assign({}, propsObj);
  const cacheStore = {};
  const ctx = {
    console: { log: () => {}, warn: () => {}, error: () => {} },
    Date, Math, Number, String, Boolean, Array, Object, JSON, RegExp, parseInt, parseFloat, isNaN,
    PropertiesService: {
      getScriptProperties: () => ({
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
  CHILD_NAME: 'Ishavi',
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
assert.strictEqual(g.childName, 'Ishavi');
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

// Test 7: previewAlerts dry-run executes safely without UrlFetchApp
const alertPreview = ctx1.previewAlerts();
assert.ok(typeof alertPreview.count === 'number' && Array.isArray(alertPreview.alerts));

console.log('✓ Bridge.gs passed all calculation, real-fixture, privacy, brief, alert & caching tests!');

// ============================================================================
// 2. Mock Scriptable runtime & render ALL 40 widget permutations of Orbit.js
// ============================================================================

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
    addText: (s) => Object.assign(makeMockElement(), { _text: String(s) })
  };
  return el;
}

class MockDrawContext {
  constructor() { this.size = null; this.opaque = false; this.respectScreenScale = true; }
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
  // Wrap top-level await in async function for Node vm evaluation
  const wrapped = '(async () => {\n' + orbitCode + '\n})()';
  const worlds = ['finora', 'family', 'yutori', 'brief'];
  const sizes = ['small', 'medium', 'accessoryCircular', 'accessoryRectangular', 'accessoryInline'];
  let rendered = 0;

  for (const world of worlds) {
    for (const size of sizes) {
      for (const priv of [false, true]) {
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
        await vm.runInContext('(async () => {\n' + orbitCode.replace(/\bmain\(\);/, 'await main();') + '\n})()', ctx, { filename: 'Orbit.js' });
        assert.ok(capturedWidget, `Widget did not render for ${world}/${size}/private=${priv}`);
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
    await vm.runInContext('(async () => {\n' + orbitCode.replace(/\bmain\(\);/, 'await main();') + '\n})()', sCtx, { filename: 'Orbit.js' });
    assert.ok(typeof shortcutOut === 'string' && shortcutOut.includes('YUTORI:'), `Shortcut output missing for ${param}`);
    assert.ok(!/-₹[\d,.]+\s*proj\.\s*over/i.test(shortcutOut), 'No double-negative allowed in Shortcut brief!');
    if (param.includes('private')) {
      assert.ok(!shortcutOut.includes('₹'), 'brief-text:private must NOT leak ₹ amounts!');
    }
  }

  console.log(`✓ Orbit.js passed all ${rendered}/40 simulated widget renders + 2/2 Shortcut brief-text tests!`);
}

testOrbitRenders().catch((err) => {
  console.error(err);
  process.exit(1);
});

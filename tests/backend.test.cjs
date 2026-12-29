const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const code = fs.readFileSync(
  require('node:path').join(__dirname, '../apps-script/Core.gs'),
  'utf8'
);
const c = vm.createContext({});
vm.runInContext(code, c);
assert.equal(c.yDate_('2024-02-29'), '2024-02-29');
assert.throws(() => c.yDate_('2026-02-30'));
const a = {
  id: 'WATER',
  type: 'NUMBER',
  aggregation: 'LATEST',
  unit: 'LITRES',
  minimum: 0,
  maximum: 10,
  domain: 'HEALTH'
};
assert.equal(
  c.yValidate_({ activity: 'WATER', value: 0, date: '2026-12-13' }, [a], '2026-12-13').value,
  0
);
assert.throws(() => c.yValidate_({ activity: 'WATER', value: null }, [a], '2026-12-13'));
assert.throws(() => c.yValidate_({ activity: 'WATER', value: 11 }, [a], '2026-12-13'));
assert.equal(c.yAggregate_(a, []).value, null);
const rows = [1, 2, 3].map((value_number) => ({
  activity_id: 'WATER',
  quality_status: 'VALID',
  source: 'MANUAL',
  value_number
}));
assert.equal(c.yAggregate_(a, rows).value, 3);
assert.equal(c.yAggregate_({ ...a, aggregation: 'SUM' }, rows).value, 6);
assert.equal(c.ySafeCell_('=1+2'), "'=1+2");
assert.throws(() => c.yRequestId_('bad'));
console.log('10 backend core assertions passed');

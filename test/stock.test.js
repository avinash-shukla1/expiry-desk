import test from 'node:test';
import assert from 'node:assert/strict';
import {
  shiftDay, emptyBook, receive, planSale, sell, discard, summary, money, units, verifyPreview
} from '../docs/stock.js';

const today = '2026-12-30';
const curd = { name: 'Curd 400g', code: 'C2', qty: 5, cost: 5000, expiry: '2027-01-09' };
const early = { ...curd, code: 'A1', qty: 3, cost: 4250, expiry: today };
const expired = { ...curd, code: 'B8', qty: 9, expiry: '2026-12-29' };

function stock(...batches) {
  return batches.reduce((book, batch) => receive(book, batch, today), emptyBook());
}

test('four packs come from the three shortest-dated units and one later unit', () => {
  const before = stock(curd, expired, early);
  const after = sell(before, 'curd 400g', 4, today);
  assert.deepEqual(after.events[0].picks.map(p => [p.code, p.qty]), [['A1', 3], ['C2', 1]]);
  assert.equal(after.events[0].cost, 17750);
  assert.deepEqual(after.batches.map(b => b.qty), [4, 9, 0]);
  assert.deepEqual(before.batches.map(b => b.qty), [5, 9, 3]);
  assert.equal(summary(after, today).risk, 0);
});

test('an expired batch cannot fill a shortfall and no partial sale is recorded', () => {
  const book = stock(curd, expired, early);
  const snapshot = structuredClone(book);
  assert.throws(() => sell(book, curd.name, 9, today), /short/);
  assert.deepEqual(book, snapshot);
  assert.equal(summary(sell(book, curd.name, 8, today), today).available, 0);
});

test('seven days includes today and day six, excluding day seven and expired lots', () => {
  const book = stock(early, expired, { ...curd, expiry: shiftDay(today, 6) },
    { ...curd, code: 'Z7', expiry: shiftDay(today, 7) });
  const totals = summary(book, today);
  assert.equal(totals.risk, 37750);
  assert.equal(totals.expired, 9);
  assert.equal(totals.available, 13);
  assert.deepEqual(totals.days.map(d => d.qty), [3, 0, 0, 0, 0, 0, 5]);
});

test('same-day ties are deterministic and separate pack sizes stay separate', () => {
  const book = stock({ ...early, code: 'Z9' }, { ...early, name: 'Curd 200g' }, early);
  const picks = planSale(book, curd.name, 4, today);
  assert.deepEqual(picks.map(p => p.code), ['A1', 'Z9']);
});

test('batch identity ignores case and extra spaces for the same product', () => {
  assert.throws(() => receive(stock(curd), { ...curd, name: ' CURD  400g ', code: 'c2' }, today), /duplicate/);
});

test('discard removes only an expired batch and is recorded once', () => {
  const book = stock(early, expired);
  assert.throws(() => discard(book, early.name, early.code, today), /expired/);
  const changed = discard(book, expired.name, expired.code, today);
  assert.equal(changed.events[0].qty, 9);
  assert.deepEqual(changed.batches.map(b => b.qty), [3, 0]);
  assert.throws(() => discard(changed, expired.name, expired.code, today));
});

test('validate calendar days including leap years', () => {
  assert.equal(shiftDay('2028-02-28', 1), '2028-02-29');
  assert.equal(shiftDay('2028-02-29', 1), '2028-03-01');
  for (const expiry of ['2026-02-29', '2027-04-31', '', '01/03/2027']) {
    assert.throws(() => stock({ ...curd, expiry }), /date/);
  }
});

test('decimal rupees are stored in paise and packs are whole units', () => {
  assert.equal(money('19.90'), 1990);
  assert.equal(money('1.1'), 110);
  assert.equal(money('0.29'), 29);
  assert.equal(units('003'), 3);
  for (const bad of ['-1', '1.2', '0', '2kg', '', '1e3', true, [3], 1.5]) {
    assert.throws(() => sell(stock(curd), curd.name, bad, today));
  }
  for (const bad of ['1.001', '1e2', '-10', '', '99999999999999999']) {
    assert.throws(() => money(bad));
  }
});

test('preview becomes stale on a concurrent update or a change of day', () => {
  const original = stock(curd);
  const newer = sell(original, curd.name, 1, today);
  assert.throws(() => verifyPreview(newer, original.revision, today, today), /stale/);
  assert.throws(() => verifyPreview(original, original.revision, today, shiftDay(today, 1)), /stale/);
  verifyPreview(original, original.revision, today, today);
});

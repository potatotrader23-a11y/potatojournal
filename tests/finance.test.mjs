import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addMonths,
  billPayment,
  carriedInto,
  debtDue,
  debtEnds,
  debtLeft,
  debtPace,
  dueText,
  freeFrom,
  monthlyTotals,
  monthSummary,
  peso,
  readAmount,
  spendingGroups,
} from '../lib/finance.ts';
import { cleanFinance, readEntry } from '../lib/finance-rows.ts';
import { financeCsv } from '../lib/backup.ts';

const month = '2027-01';
let count = 0;
const debt = (name, amount, monthly = null, interest = null) => ({
  id: name,
  name,
  amount,
  monthly,
  interest,
  createdAt: '',
});
const bill = (name, amount, dueDay = null, kind = 'Bill') => ({
  id: name,
  name,
  kind,
  amount,
  dueDay,
  createdAt: '',
});
const entry = (kind, amount, date = '2027-01-05', link = {}) => ({
  id: 'entry-' + ++count,
  kind,
  amount,
  date,
  label: link.label ?? 'Food',
  debtId: link.debtId ?? null,
  billId: link.billId ?? null,
  createdAt: '',
});

test('this month counts what came in, went out and is still to pay', () => {
  const debts = [debt('Loan', 12000, 2000)];
  const bills = [bill('Rent', 6000, 5), bill('Internet', 1699, 15)];
  const entries = [
    entry('in', 18000),
    entry('spent', 250.5),
    entry('bill', 6000, '2027-01-04', { billId: 'Rent' }),
    entry('debt', 500, '2027-01-06', { debtId: 'Loan' }),
  ];
  const summary = monthSummary(month, debts, bills, entries);
  assert.equal(summary.out, 6750.5);
  assert.equal(summary.billsLeft, 1699);
  assert.equal(summary.debtsLeft, 1500);
  assert.equal(summary.needed, 9949.5);
  assert.equal(summary.extra, 8050.5);
});

test('paying a bill or a planned debt payment does not change the extra', () => {
  const debts = [debt('Loan', 12000, 2000)];
  const bills = [bill('Rent', 6000)];
  const before = monthSummary(month, debts, bills, [entry('in', 9000)]);
  const after = monthSummary(month, debts, bills, [
    entry('in', 9000),
    entry('bill', 6000, '2027-01-04', { billId: 'Rent' }),
    entry('debt', 2000, '2027-01-04', { debtId: 'Loan' }),
  ]);
  assert.equal(before.extra, 1000);
  assert.equal(after.extra, 1000);
});

test('money left over rolls on, and a short month never does', () => {
  const entries = [
    entry('in', 1000, '2026-10-03'),
    entry('spent', 4000, '2026-10-09'),
    entry('in', 5000, '2026-11-03'),
    entry('spent', 1000, '2026-11-09'),
    entry('spent', 1500, '2026-12-09'),
  ];
  assert.equal(carriedInto('2026-11', entries), 0);
  assert.equal(carriedInto('2026-12', entries), 4000);
  assert.equal(carriedInto(month, entries), 2500);
  assert.equal(monthSummary(month, [], [], entries).extra, 2500);
});

test('the last payment is only what is left', () => {
  const small = debt('Loan', 1500, 2000);
  assert.equal(debtDue(small, [], month), 1500);
  const paid = [entry('debt', 1500, '2027-01-02', { debtId: 'Loan' })];
  assert.equal(debtLeft(small, paid), 0);
  assert.equal(debtDue(small, paid, month), 0);
});

test('debt-free month without interest', () => {
  // 6,000 at 2,000 a month: January, February, March.
  const loan = [debt('Loan', 6000, 2000)];
  assert.equal(freeFrom(debtEnds(loan, [], month)), '2027-03');
  // January is already paid, so the last payment is still March.
  const paid = [entry('debt', 2000, '2027-01-02', { debtId: 'Loan' })];
  assert.equal(freeFrom(debtEnds(loan, paid, month)), '2027-03');
  assert.equal(
    freeFrom(debtEnds([...loan, debt('Card', 10000, 1000)], [], month)),
    '2027-10',
  );
});

test('interest pushes the month out, and can outrun the payment', () => {
  // 10,000 at 3% with 1,000 a month: worked by hand month by month.
  let left = 10000 - 1000;
  let months = 0;
  while (left > 0.004) {
    left = left * 1.03 - 1000;
    months += 1;
  }
  const card = [debt('Card', 10000, 1000, 3)];
  assert.equal(debtEnds(card, [], month).get('Card'), addMonths(month, months));
  assert.ok(months > 9);
  const stuck = [debt('Card', 10000, 250, 3)];
  assert.equal(debtEnds(stuck, [], month).get('Card'), null);
  assert.equal(freeFrom(debtEnds(stuck, [], month)), null);
});

test('without a plan, the date follows what was really paid', () => {
  const loan = debt('Loan', 9000);
  assert.equal(freeFrom(debtEnds([loan], [], month)), null);
  const entries = [
    entry('debt', 1000, '2026-12-02', { debtId: 'Loan' }),
    entry('debt', 2000, '2027-01-02', { debtId: 'Loan' }),
  ];
  assert.equal(debtPace(loan, entries, month).amount, 1500);
  // 6,000 left at 1,500 a month from February.
  assert.equal(freeFrom(debtEnds([loan], entries, month)), '2027-05');
});

test('paying more ends the debts sooner, smallest first', () => {
  const debts = [debt('Big', 12000, 1000), debt('Small', 3000, 500)];
  const now = debtEnds(debts, [], month);
  const faster = debtEnds(debts, [], month, 1000);
  assert.equal(freeFrom(now), '2027-12');
  assert.equal(faster.get('Small'), '2027-02');
  assert.ok(freeFrom(faster) < freeFrom(now));
});

test('bills come back every month', () => {
  const rent = bill('Rent', 6000);
  const entries = [entry('bill', 6000, '2026-12-30', { billId: 'Rent' })];
  assert.ok(billPayment(rent, entries, '2026-12'));
  assert.equal(billPayment(rent, entries, month), undefined);
});

test('groups, months and due days', () => {
  const bills = [bill('Music', 149, 3, 'Subscription')];
  const entries = [
    entry('spent', 100),
    entry('spent', 50, '2027-01-07', { label: 'Coffee' }),
    entry('bill', 149, '2027-01-07', { billId: 'Music' }),
    entry('bill', 900, '2027-01-07'),
    entry('in', 5000),
  ];
  assert.deepEqual(
    spendingGroups(entries, bills, month).map(({ name }) => name),
    ['Bills', 'Subscriptions', 'Food', 'Other'],
  );
  const months = monthlyTotals(entries, month);
  assert.equal(months.length, 6);
  assert.equal(months[0].month, '2026-08');
  assert.equal(months[5].net, 3801);
  assert.equal(dueText(31, '2027-02-28'), 'Due today');
  assert.equal(dueText(3, '2027-01-02'), 'Due tomorrow');
  assert.equal(dueText(22, '2027-01-02'), 'Due on the 22nd');
  assert.equal(dueText(1, '2027-01-02'), 'Was due on the 1st');
  assert.equal(addMonths('2026-12', 1), '2027-01');
});

test('amounts are read and written safely', () => {
  assert.equal(readAmount('₱1,250.50'), 1250.5);
  for (const bad of ['', '0', '-5', '1e9', '12.345', 'abc', '1.2.3', null])
    assert.equal(readAmount(bad), null);
  assert.equal(peso(1250.5), '₱1,250.50');
  assert.equal(peso(0.1 + 0.2), '₱0.30');
  assert.equal(
    monthSummary(month, [], [], [entry('in', 0.1), entry('in', 0.2)]).income,
    0.3,
  );
});

test('the server refuses anything that does not add up', () => {
  const id = '10000000-0000-4000-8000-000000000001';
  const good = { kind: 'debt', amount: 5, label: 'x', date: '2027-01-02' };
  assert.equal(cleanFinance('entries', { ...good, debtId: id }).debt_id, id);
  for (const bad of [
    { ...good, amount: 0 },
    { ...good, date: '2027-02-30' },
    { ...good, label: ' ' },
    { ...good, kind: 'gift' },
    { ...good, kind: 'spent', debtId: id },
    { ...good, debtId: 'nope' },
  ])
    assert.equal(typeof cleanFinance('entries', bad), 'string');
  assert.equal(
    typeof cleanFinance('bills', {
      name: 'x',
      amount: 1,
      kind: 'Bill',
      dueDay: 32,
    }),
    'string',
  );
  assert.equal(
    cleanFinance('bills', {
      name: ' Rent ',
      amount: '1,000',
      kind: 'Bill',
      dueDay: '',
    }).name,
    'Rent',
  );
  assert.equal(
    typeof cleanFinance('debts', { name: 'x', amount: 1, interest: 101 }),
    'string',
  );
  assert.equal(
    readEntry({
      id,
      entry_date: '2027-01-02',
      kind: 'in',
      amount: '5.00',
      label: 'x',
    }).amount,
    5,
  );
});

test('the backup has everything, and names cannot become formulas', () => {
  const loan = debt('=Loan, big', 5000, 1000);
  const lines = financeCsv(
    [loan],
    [bill('Rent', 6000, 5)],
    [entry('debt', 1500, '2027-01-02', { debtId: loan.id, label: 'Loan' })],
  )
    .trim()
    .split('\r\n');
  assert.equal(lines.length, 4);
  assert.match(lines[1], /^Debt,"'=Loan, big",,5000,3500,1000,/);
  assert.match(lines[2], /^Bill,Rent,,6000,,,,5,/);
  assert.match(lines[3], /^Debt payment,Loan,2027-01-02,1500,/);
});

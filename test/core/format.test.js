import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ML_PER_OZ,
  QUICK_AMOUNTS,
  STEP,
  mlToOz,
  ozToMl,
  formatAmount,
  breastControls,
  parseAmount,
  formatDuration,
  formatClock,
  formatEventSummary,
  formatDayTiles,
  formatReminder,
  formatTime,
  formatDayLabel,
  dayChoices,
  agoChoices,
  toTimeInput,
  fromTimeInput,
  isFutureTime,
} from '../../app/js/core/format.js';
import {
  makeBreastManual,
  startBreast,
  switchSide,
  pauseBreast,
  makeBottle,
  makeDiaper,
  makeSleepManual,
  startSleep,
} from '../../app/js/core/events.js';
import { addDays, startOfDay } from '../../app/js/core/days.js';

const MIN = 60000;
const T = Date.UTC(2026, 10, 15, 3, 0);

test('constants', () => {
  assert.equal(ML_PER_OZ, 29.5735);
  assert.deepEqual(QUICK_AMOUNTS, { ml: [30, 60, 90, 120], oz: [1, 2, 3, 4] });
  assert.deepEqual(STEP, { ml: 10, oz: 0.5 });
});

test('amounts', () => {
  assert.equal(formatAmount(90, 'ml'), '90 ml');
  assert.equal(formatAmount(90, 'oz'), '3 oz');
  assert.equal(formatAmount(100, 'oz'), '3.4 oz');
  assert.equal(ozToMl(4), 118);
  assert.equal(formatAmount(ozToMl(4), 'oz'), '4 oz');
  assert.ok(Math.abs(mlToOz(ML_PER_OZ * 2) - 2) < 1e-9);
});

test('ml amounts show one decimal when there is one', () => {
  assert.equal(formatAmount(30.5, 'ml'), '30.5 ml');
  assert.equal(formatAmount(30.2, 'ml'), '30.2 ml');
  assert.equal(formatAmount(30.2 + 30.1, 'ml'), '60.3 ml');
  assert.equal(formatAmount(120, 'ml'), '120 ml');
});

test('parseAmount reads a typed amount', () => {
  assert.equal(parseAmount('30.5'), 30.5);
  assert.equal(parseAmount('30,5'), 30.5);
  assert.equal(parseAmount(' 30.25 '), 30.3);
  assert.equal(parseAmount('90'), 90);
  assert.equal(parseAmount('90.'), 90);
  assert.equal(parseAmount('.5'), 0.5);
});

test('parseAmount rejects anything that is not a positive amount', () => {
  for (const bad of ['', ' ', 'abc', '0', '0.0', '0.04', '-5', '30.5.1', '1e3', '30 ml']) {
    assert.equal(parseAmount(bad), null, bad);
  }
});

test('formatDuration', () => {
  assert.equal(formatDuration(30000), '0m');
  assert.equal(formatDuration(45 * MIN), '45m');
  assert.equal(formatDuration(130 * MIN), '2h 10m');
  assert.equal(formatDuration(120 * MIN), '2h');
});

test('formatClock', () => {
  assert.equal(formatClock(392000), '6:32');
  assert.equal(formatClock(3723000), '1:02:03');
  assert.equal(formatClock(5000), '0:05');
});

test('formatEventSummary', () => {
  const now = T + 999 * MIN;
  assert.equal(formatEventSummary(makeBreastManual(T, 12, 8), 'ml', now), 'Breast · L 12m R 8m');
  assert.equal(formatEventSummary(makeBreastManual(T, 10, 0), 'ml', now), 'Breast · L 10m');
  assert.equal(formatEventSummary(startBreast('L', T), 'ml', now), 'Breast · feeding now');
  assert.equal(formatEventSummary(makeBottle(90, T), 'ml', now), 'Bottle · 90 ml');
  assert.equal(formatEventSummary(makeBottle(90, T), 'oz', now), 'Bottle · 3 oz');
  assert.equal(formatEventSummary(makeDiaper('wet', T), 'ml', now), 'Diaper · wet');
  assert.equal(formatEventSummary(makeDiaper('solid', T), 'ml', now), 'Diaper · solid');
  assert.equal(formatEventSummary(makeDiaper('both', T), 'ml', now), 'Diaper · wet + solid');
  assert.equal(formatEventSummary(makeSleepManual(T, T + 80 * MIN), 'ml', now), 'Sleep · 1h 20m');
  assert.equal(formatEventSummary(startSleep(T), 'ml', now), 'Sleep · asleep now');
});

test('day tiles: one per logging button, values first', () => {
  const totals = { feeds: 3, breasts: 2, bottles: 1, sleeps: 3, breastMs: 95 * MIN, bottleMl: 240, sleepMs: 800 * MIN, wet: 6, solid: 3 };
  assert.deepEqual(formatDayTiles(totals, 'ml'), [
    { kind: 'breast', value: '1h 35m', caption: '2 feeds', empty: false },
    { kind: 'bottle', value: '240 ml', caption: '1 bottle', empty: false },
    { kind: 'sleep', value: '13h 20m', caption: '3 sleeps', empty: false },
    { kind: 'diaper', value: '6 · 3', caption: 'wet · solid', empty: false },
  ]);
});

test('day tiles with nothing logged are marked empty', () => {
  const none = { feeds: 0, breasts: 0, bottles: 0, sleeps: 0, breastMs: 0, bottleMl: 0, sleepMs: 0, wet: 0, solid: 0 };
  const tiles = formatDayTiles(none, 'oz');
  assert.deepEqual(tiles.map((t) => t.empty), [true, true, true, true]);
  assert.equal(tiles[1].value, '0 oz');
  assert.equal(tiles[0].caption, '0 feeds');
});

test('formatReminder', () => {
  const at = T + 90 * MIN;
  assert.equal(formatReminder({ at, due: false }, T + 10 * MIN), `Next feed ${formatTime(at)} · in 1h 20m`);
  assert.equal(formatReminder({ at, due: false }, at - 20000), `Next feed ${formatTime(at)} · in 1m`);
  assert.equal(formatReminder({ at, due: true }, at + 5 * MIN), `Feed due · ${formatTime(at)}`);
});

test('formatDayLabel', () => {
  const today = startOfDay(Date.now());
  assert.equal(formatDayLabel(today, today), 'Today');
  assert.equal(formatDayLabel(addDays(today, -1), today), 'Yesterday');
  const older = formatDayLabel(addDays(today, -3), today);
  assert.notEqual(older, 'Today');
  assert.notEqual(older, 'Yesterday');
});

test('time fields offer yesterday and today, not a calendar', () => {
  const now = new Date(2026, 10, 15, 3, 5).getTime();
  const today = startOfDay(now);
  const expected = [
    { day: addDays(today, -1), label: 'Yesterday' },
    { day: today, label: 'Today' },
  ];
  assert.deepEqual(dayChoices(now - 20 * 60000, now), expected);
  assert.deepEqual(dayChoices(new Date(2026, 10, 14, 22, 30).getTime(), now), expected);
});

test('editing an older event also offers its own day', () => {
  const now = new Date(2026, 10, 15, 3, 5).getTime();
  const today = startOfDay(now);
  const old = new Date(2026, 10, 12, 21, 30).getTime();
  const choices = dayChoices(old, now);
  assert.deepEqual(choices[0], { day: startOfDay(old), label: formatDayLabel(startOfDay(old), today) });
  assert.deepEqual(choices.slice(1).map((c) => c.label), ['Yesterday', 'Today']);
});

test('minutes-ago choices for logging something a little late', () => {
  const now = new Date(2026, 10, 28, 3, 0).getTime();
  const choices = agoChoices(now);
  assert.deepEqual(choices.map((c) => c.label), ['5m ago', '10m ago', '15m ago', '30m ago']);
  assert.deepEqual(choices.map((c) => c.short), ['5m', '10m', '15m', '30m']);
  assert.deepEqual(choices.map((c) => c.at), [5, 10, 15, 30].map((m) => now - m * 60000));
  assert.ok(choices.every((c) => c.ok));
});

test('woke-up choices before the sleep began are not offered', () => {
  const now = new Date(2026, 10, 28, 3, 0).getTime();
  const fellAsleep = now - 12 * 60000;
  assert.deepEqual(agoChoices(now, fellAsleep).map((c) => c.ok), [true, true, false, false]);
  assert.deepEqual(agoChoices(now, now - 10 * 60000).map((c) => c.ok), [true, false, false, false]);
});

test('time input helpers use local wall-clock time', () => {
  const ms = new Date(2026, 10, 15, 3, 5, 42).getTime();
  const day = startOfDay(ms);
  assert.equal(toTimeInput(ms), '03:05');
  assert.equal(toTimeInput(new Date(2026, 10, 15, 23, 59).getTime()), '23:59');
  assert.equal(fromTimeInput(day, '03:05'), new Date(2026, 10, 15, 3, 5).getTime());
  assert.equal(fromTimeInput(day, '22:40'), new Date(2026, 10, 15, 22, 40).getTime());
  assert.equal(fromTimeInput(day, ''), null);
  assert.equal(fromTimeInput(day, '25:00'), null);
  assert.equal(fromTimeInput(day, 'nonsense'), null);
});

test('fromTimeInput is right on the day the clocks go back', () => {
  const day = startOfDay(new Date(2026, 10, 1, 12).getTime()); // US clocks go back Nov 1, 2026
  assert.equal(fromTimeInput(day, '03:00'), new Date(2026, 10, 1, 3, 0).getTime());
  assert.equal(fromTimeInput(day, '23:00'), new Date(2026, 10, 1, 23, 0).getTime());
});

test('isFutureTime allows a minute of clock slack', () => {
  const now = 1_000_000;
  assert.equal(isFutureTime(now + 30000, now), false);
  assert.equal(isFutureTime(now - 3600000, now), false);
  assert.equal(isFutureTime(now + 120000, now), true);
});

test('feeding controls while a side is counting', () => {
  assert.deepEqual(breastControls(startBreast('L', T)), {
    paused: false,
    label: 'Left side',
    toggle: 'Pause',
    sides: [
      { side: 'L', name: 'Left', pressed: true, suggested: false, caption: 'Now' },
      { side: 'R', name: 'Right', pressed: false, suggested: false, caption: 'Switch' },
    ],
  });
});

test('feeding controls while paused point to resuming or switching', () => {
  const ev = pauseBreast(switchSide(startBreast('L', T), 'R', T + 5 * MIN), T + 9 * MIN);
  assert.deepEqual(breastControls(ev), {
    paused: true,
    label: 'Paused',
    toggle: 'Resume right',
    sides: [
      { side: 'L', name: 'Left', pressed: false, suggested: false, caption: 'Switch' },
      { side: 'R', name: 'Right', pressed: false, suggested: true, caption: 'Resume' },
    ],
  });
});

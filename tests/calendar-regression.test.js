#!/usr/bin/env node
'use strict';
// Run from the repository root: node tests/calendar-regression.test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = { window: {} };
vm.createContext(context);
vm.runInContext(fs.readFileSync('calendar-engine.js', 'utf8'), context, { filename: 'calendar-engine.js' });
vm.runInContext(fs.readFileSync('holiday-engine.js', 'utf8'), context, { filename: 'holiday-engine.js' });
const engine = context.window.StoryCalendarEngine.create({ proj: () => null, esc: s => String(s) });
const holidays = context.window.StoryHolidayEngine;
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('✓ ' + name); }
  catch (error) { console.error('✗ ' + name + '\n' + error.stack); process.exitCode = 1; }
}
function date(y,m,d) { return { y, m, d }; }

test('Gregorian date parsing accepts valid dates and rejects invalid dates', () => {
  assert.equal(engine.autoKey('29 February 2024'), 20240229);
  assert.equal(engine.autoKey('2024-02-29'), 20240229);
  assert.equal(engine.autoKey('29 February 2023'), null);
  assert.equal(engine.autoKey('31 April 2024'), null);
  assert.equal(engine.autoKey('0 January 2024'), null);
  assert.equal(engine.autoKey('10000'), null);
});
test('date canonicalisation and parts preserve the parsed date', () => {
  assert.equal(engine.canonDate('2024-02-29'), '29 February 2024');
  assert.deepEqual(JSON.parse(JSON.stringify(engine.dateParts('29 February 2024'))), { d: 29, m: 2, y: 2024 });
  assert.equal(engine.canonDate('not a date'), null);
});
test('Gregorian leap-year rules include century exceptions', () => {
  assert.equal(engine.dim(2000, 2), 29);
  assert.equal(engine.dim(1900, 2), 28);
  assert.equal(engine.dim(2024, 2), 29);
  assert.equal(engine.dim(2023, 2), 28);
});
test('custom calendar month names and variable month lengths are respected', () => {
  const custom = context.window.StoryCalendarEngine.create({
    proj: () => ({ calendar: { months: [{ name: 'Dawn', days: 30 }, { name: 'Dusk', days: 29 }], weekdays: ['One','Two','Three','Four','Five','Six','Seven'], startWeekday: 0 } }),
    esc: s => String(s)
  });
  assert.equal(custom.autoKey('30 Dawn 2024'), 20240130);
  assert.equal(custom.autoKey('30 Dusk 2024'), null);
  assert.equal(custom.autoKey('29 Dusk 2024'), 20240229);
  assert.equal(custom.yearLen(2024), 59);
});
test('nth weekday handles fifth and last weekday cases', () => {
  assert.equal(engine.nthDay(2024, 2, 5, 0), 0);
  assert.equal(engine.nthDay(2024, 2, 4, 0), 25);
  assert.equal(engine.nthDay(2024, 2, -1, 4), 29);
});
test('date spans count both endpoints and cross leap day', () => {
  assert.equal(engine.spanDays(2024, 2, 28, 2024, 3, 1), 3);
  assert.equal(engine.spanDays(2024, 12, 30, 2025, 1, 2), 4);
  assert.equal(engine.spanDays(2024, 3, 2, 2024, 3, 1), 0);
});
test('fixed annual and bounded recurrence matching works', () => {
  const item = { rule: 'yearly', m: 2, d: 29, y0: 2020, y1: 2028 };
  assert.equal(engine.itemOn(item, 2024, 2, 29), true);
  assert.equal(engine.itemOn(item, 2023, 2, 28), false);
  assert.equal(engine.itemOn(item, 2032, 2, 29), false);
  assert.equal(engine.itemInYear(item, 2024), true);
  assert.equal(engine.itemInYear(item, 2032), false);
});
test('nth-weekday recurrence respects selected weekday and year bounds', () => {
  const item = { rule: 'nth', m: 2, n: 4, wd: 0, y0: 2020, y1: 2025 };
  assert.equal(engine.itemOn(item, 2024, 2, 25), true);
  assert.equal(engine.itemOn(item, 2024, 2, 18), false);
  assert.equal(engine.itemOn(item, 2026, 2, 22), false);
});
test('cross-year recurring spans match the new-year portion', () => {
  const item = { rule: 'yearly', m: 12, d: 30, em: 1, ed: 2 };
  assert.equal(engine.itemOn(item, 2025, 1, 1), true);
  assert.equal(engine.itemOn(item, 2024, 12, 29), false);
  assert.equal(engine.itemOn(item, 2025, 1, 3), false);
});
test('explicit date occurrences and occurrence spans match correctly', () => {
  const item = { rule: 'dates', occ: [{ y: 2024, m: 12, d: 30, ey: 2025, em: 1, ed: 2 }] };
  assert.equal(engine.itemOn(item, 2024, 12, 31), true);
  assert.equal(engine.itemOn(item, 2025, 1, 2), true);
  assert.equal(engine.itemOn(item, 2025, 1, 3), false);
  assert.equal(engine.itemInYear(item, 2025), true);
});
test('school-day traversal includes leap day and skips rest days and breaks', () => {
  const seen = [];
  const count = engine.walkDays(date(2024,2,28), date(2024,3,1), (y,m,d) => seen.push([y,m,d]), 20);
  assert.equal(count, 3);
  assert.deepEqual(JSON.parse(JSON.stringify(seen)), [[2024,2,28],[2024,2,29],[2024,3,1]]);
  assert.deepEqual(JSON.parse(JSON.stringify(engine.schoolEndDate(date(2024,2,2), 2, [0,6], [[20240205,20240205]]))), { y: 2024, m: 2, d: 6 });
});
test('term-linked character schedules resolve across overlapping schools without leaking into breaks', () => {
  const character = {
    id: 'c1', name: 'Ada',
    schedules: [{ id: 'weekly', name: 'Weekly', disciplines: [], slots: [{ day: 1, start: '09:00', duration: 2, disciplineId: 'math' }] }]
  };
  const termA = { id: 't1', school: 'North', name: 'Autumn', scheduleRefs: [{ charId: 'c1', scheduleId: 'weekly' }] };
  const termB = { id: 't2', school: 'South', name: 'Spring', scheduleRefs: [{ charId: 'c1', scheduleId: 'weekly' }, { charId: 'missing', scheduleId: 'gone' }] };
  const getCharacter = id => id === 'c1' ? character : null;
  const linked = engine.resolveTermSchedules({ all: [{ kind: 't', term: termA }, { kind: 't', term: termB }] }, getCharacter);
  assert.equal(linked.length, 1, 'same character timetable should appear once across overlapping terms');
  assert.equal(linked[0].schedule.id, 'weekly');
  assert.equal(linked[0].terms.map(x => x.id).join(','), 't1,t2');
  assert.equal(engine.resolveTermSchedules({ all: [{ kind: 'b', term: termA }, { kind: 'r', term: termB }] }, getCharacter).length, 0);
  assert.equal(engine.resolveTermSchedules({ all: [{ kind: 't', term: termB }] }, getCharacter).length, 0, 'stale character and timetable references should be ignored');
});
test('calendar weekday names map to the Monday-first character timetable convention', () => {
  assert.equal(engine.weekdayNumber(['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], 0), 7);
  assert.equal(engine.weekdayNumber(['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], 1), 1);
  assert.equal(engine.weekdayNumber(['First','Second','Third'], 0), 0);
});
test('main calendar and standalone School Planner both link and render character timetables inline', () => {
  for (const file of ['index.html', 'calendar.html']) {
    const source = fs.readFileSync(file, 'utf8');
    assert.match(source, /data-term-schedule/);
    assert.match(source, /scheduleRefs/);
    assert.match(source, /function linkedCharacterSchedulesHtml\(/);
    assert.match(source, /linkedCharacterSchedulesHtml\(schoolCalc\(\)\.days\[k\],y,mo,d\)/);
    assert.match(source, /function charTimetable\(s,dayOnly\)/);
    assert.match(source, /cur\.scheduleRefs=Array\.isArray\(m\.scheduleRefs\)/);
  }
});
test('Gregorian Easter computus and movable observances match known dates', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(holidays.easterSunday(2024))), { year: 2024, month: 3, day: 31 });
  assert.deepEqual(JSON.parse(JSON.stringify(holidays.easterSunday(2025))), { year: 2025, month: 4, day: 20 });
  assert.deepEqual(JSON.parse(JSON.stringify(holidays.easterSunday(2026))), { year: 2026, month: 4, day: 5 });
  const y = holidays.getYear('catholic', 2024);
  const byId = Object.fromEntries(y.map(x => [x.id.split(':')[2], x.occ[0]]));
  assert.deepEqual(JSON.parse(JSON.stringify(byId['good-friday'])), { y: 2024, m: 3, d: 29 });
  assert.deepEqual(JSON.parse(JSON.stringify(byId['pentecost'])), { y: 2024, m: 5, d: 19 });
  assert.equal(y.length, 21);
});
test('holiday provider bounds and civil-holiday distinction are explicit', () => {
  assert.equal(holidays.getYear('catholic', 1582).length, 0);
  assert.equal(holidays.getYear('catholic', 1583).length, 21);
  assert.equal(holidays.getYear('unknown', 2024).length, 0);
  assert.ok(holidays.getYear('catholic', 2024).every(x => x.publicHoliday === false));
});
test('both app documents load the shared engines and parse their inline scripts', () => {
  for (const file of ['index.html', 'calendar.html']) {
    const html = fs.readFileSync(file, 'utf8');
    assert.match(html, /calendar-engine\.js/);
    assert.match(html, /holiday-engine\.js/);
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
      .filter(match => !/\bsrc\s*=/.test(match[1]))
      .map(match => match[2]).filter(source => source.trim());
    assert.equal(scripts.length, 1, file + ' should have one inline application script');
    new vm.Script(scripts[0], { filename: file + ' inline script' });
  }
});
test('main and standalone calendars retain the same birthday-link lifecycle', () => {
  const main = fs.readFileSync('index.html', 'utf8');
  const standalone = fs.readFileSync('calendar.html', 'utf8');
  for (const source of [main, standalone]) {
    for (const marker of [
      'function syncCharacterBirthday(c)',
      'function syncProfileFromBirthdayItem(it,old)',
      'function clearCharacterBirthday(c,itemId)',
      "source='character-birthday'",
      "save('characters',c)",
      "holidaySettings"
    ]) assert.ok(source.includes(marker), 'Missing birthday/holiday integration marker: ' + marker);
    assert.match(source, /birthdayItemId/);
    assert.match(source, /source==='character-birthday'/);
  }
  assert.ok(main.includes('function syncCharacterBirthday(c)'));
  assert.ok(standalone.includes('function syncCharacterBirthday(c)'));
});
test('calendar kit export/import and offline shell include holiday configuration and engine', () => {
  for (const file of ['index.html', 'calendar.html']) {
    const source = fs.readFileSync(file, 'utf8');
    assert.match(source, /holidaySettings/);
  }
  const sw = fs.readFileSync('sw.js', 'utf8');
  new vm.Script(sw, { filename: 'sw.js' });
  assert.match(sw, /var C='so-shell-\d+'/);
  assert.match(sw, /'calendar-engine\.js'/);
  assert.match(sw, /'holiday-engine\.js'/);
}
);
console.log('\n' + passed + ' regression tests passed.');

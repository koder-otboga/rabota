'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Calendar = require('../src/calendar.js');

test('toKey uses the local calendar date', () => {
  assert.equal(Calendar.toKey(new Date(2024, 1, 29)), '2024-02-29');
});

test('date keys validate real dates', () => {
  assert.equal(Calendar.isValidKey('2024-02-29'), true);
  assert.equal(Calendar.isValidKey('2023-02-29'), false);
  assert.equal(Calendar.isValidKey('not-a-date'), false);
});

test('month grid starts on Monday and always contains 42 cells', () => {
  const cells = Calendar.buildMonthGrid(new Date(2024, 1, 1), new Date(2024, 1, 15));
  assert.equal(cells.length, 42);
  assert.equal(cells[0].key, '2024-01-29');
  assert.equal(cells[0].inCurrentMonth, false);
  assert.equal(cells[3].key, '2024-02-01');
  assert.equal(cells[3].inCurrentMonth, true);
  assert.equal(cells[17].key, '2024-02-15');
  assert.equal(cells[17].isToday, true);
  assert.equal(new Set(cells.map((cell) => cell.key)).size, 42);
});

test('withDay updates notes and colors without mutating the previous state', () => {
  const initial = Calendar.emptyData();
  const withNote = Calendar.withDay(initial, '2024-02-01', { note: 'Встреча' });
  const withColor = Calendar.withDay(withNote, '2024-02-01', { color: '#10b981' });

  assert.equal(initial.days['2024-02-01'], undefined);
  assert.deepEqual(withNote.days['2024-02-01'], { note: 'Встреча', color: '' });
  assert.deepEqual(withColor.days['2024-02-01'], { note: 'Встреча', color: '#10B981' });
});

test('withDay removes a day when note and color are empty', () => {
  let data = Calendar.withDay(Calendar.emptyData(), '2024-02-01', { note: 'Тест', color: '#FF0000' });
  data = Calendar.withDay(data, '2024-02-01', { note: '' });
  assert.deepEqual(data.days['2024-02-01'], { note: '', color: '#FF0000' });
  data = Calendar.withDay(data, '2024-02-01', { color: '' });
  assert.equal(data.days['2024-02-01'], undefined);
});

test('sanitizeData removes invalid values and limits note length', () => {
  const data = Calendar.sanitizeData({
    days: {
      '2024-02-01': { note: 'ok', color: '#fff' },
      '2024-02-02': { note: 'x'.repeat(6000), color: 'red' },
      '2023-02-29': { note: 'invalid date' },
      invalid: { note: 'invalid key' }
    }
  });

  assert.deepEqual(data.days['2024-02-01'], { note: 'ok', color: '' });
  assert.equal(data.days['2024-02-02'].note.length, Calendar.MAX_NOTE_LENGTH);
  assert.equal(data.days['2024-02-02'].color, '');
  assert.equal(data.days['2023-02-29'], undefined);
  assert.equal(data.days.invalid, undefined);
});

test('colorWithAlpha converts hex colors to rgba', () => {
  assert.equal(Calendar.colorWithAlpha('#FF0000', 0.2), 'rgba(255, 0, 0, 0.2)');
  assert.equal(Calendar.colorWithAlpha('invalid', 0.2), null);
});

test('date formatting uses Russian month names', () => {
  assert.equal(Calendar.formatMonth(new Date(2024, 1, 1)), 'Февраль 2024');
  assert.equal(Calendar.formatFullDate('2024-02-01'), 'чт, 1 февраля 2024');
});

test('sumMonthNumbers adds integers and decimal numbers for the selected month', () => {
  const data = {
    days: {
      '2024-02-01': { note: '5 и 2,5', color: '' },
      '2024-02-02': { note: '-1 + 3.25', color: '' },
      '2024-03-01': { note: '100', color: '' }
    }
  };

  assert.equal(Calendar.sumMonthNumbers(data, '2024-02'), 9.75);
  assert.equal(Calendar.sumMonthNumbers(data, '2024-03'), 100);
});

test('sumMonthNumbers returns zero without numbers and formatNumber uses a comma', () => {
  const data = Calendar.withDay(Calendar.emptyData(), '2024-02-01', { note: 'без чисел' });
  assert.equal(Calendar.sumMonthNumbers(data, '2024-02'), 0);
  assert.equal(Calendar.formatNumber(9.75), '9,75');
  assert.equal(Calendar.formatNumber(0), '0');
});

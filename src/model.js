(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CalendarModel = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSION = 1;
  const MAX_NOTE_LENGTH = 5000;
  const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
  const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
  const PRESET_COLORS = Object.freeze([
    Object.freeze({ name: 'Без цвета', value: '' }),
    Object.freeze({ name: 'Жёлтый', value: '#F59E0B' }),
    Object.freeze({ name: 'Зелёный', value: '#10B981' }),
    Object.freeze({ name: 'Синий', value: '#3B82F6' }),
    Object.freeze({ name: 'Фиолетовый', value: '#8B5CF6' }),
    Object.freeze({ name: 'Розовый', value: '#EC4899' }),
    Object.freeze({ name: 'Красный', value: '#EF4444' }),
    Object.freeze({ name: 'Бирюзовый', value: '#14B8A6' })
  ]);

  function emptyData() {
    return { version: VERSION, days: {} };
  }

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function toKey(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function isValidKey(key) {
    const match = DATE_KEY_PATTERN.exec(key);
    if (!match) {
      return false;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  }

  function fromKey(key) {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  function startOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  function addMonths(date, amount) {
    return new Date(date.getFullYear(), date.getMonth() + amount, 1);
  }

  function buildMonthGrid(date, today = new Date()) {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const mondayIndex = (firstDay.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - mondayIndex);
    const todayKey = toKey(today);
    const cells = [];

    for (let index = 0; index < 42; index += 1) {
      const day = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index);
      const key = toKey(day);
      cells.push({
        key,
        day: day.getDate(),
        inCurrentMonth: day.getFullYear() === year && day.getMonth() === month,
        isToday: key === todayKey
      });
    }

    return cells;
  }

  function sanitizeColor(color) {
    return typeof color === 'string' && COLOR_PATTERN.test(color) ? color.toUpperCase() : '';
  }

  function sanitizeData(input) {
    const result = emptyData();
    if (!input || typeof input !== 'object' || !input.days || typeof input.days !== 'object') {
      return result;
    }

    for (const [key, value] of Object.entries(input.days)) {
      if (!isValidKey(key) || !value || typeof value !== 'object') {
        continue;
      }
      const note = typeof value.note === 'string' ? value.note.slice(0, MAX_NOTE_LENGTH) : '';
      const color = sanitizeColor(value.color);
      if (note || color) {
        result.days[key] = { note, color };
      }
    }

    return result;
  }

  function withDay(data, key, patch) {
    if (!isValidKey(key)) {
      throw new Error('Некорректная дата');
    }
    const source = data && data.days ? data.days : {};
    const current = source[key] || { note: '', color: '' };
    const hasNote = Object.prototype.hasOwnProperty.call(patch, 'note');
    const hasColor = Object.prototype.hasOwnProperty.call(patch, 'color');
    const note = hasNote ? String(patch.note ?? '').slice(0, MAX_NOTE_LENGTH) : current.note || '';
    const color = hasColor ? sanitizeColor(patch.color) : current.color || '';
    const days = { ...source, [key]: { note, color } };

    if (!note && !color) {
      delete days[key];
    }

    return { version: VERSION, days };
  }

  function colorWithAlpha(color, alpha) {
    const clean = sanitizeColor(color);
    if (!clean) {
      return null;
    }
    const red = parseInt(clean.slice(1, 3), 16);
    const green = parseInt(clean.slice(3, 5), 16);
    const blue = parseInt(clean.slice(5, 7), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  function extractNumbers(text) {
    if (typeof text !== 'string') {
      return [];
    }
    const matches = text.match(/[+-]?\d+(?:[.,]\d+)?/g) || [];
    return matches.map((value) => Number(value.replace(',', '.')));
  }

  function sumMonthNumbers(data, monthPrefix = '') {
    const days = data && data.days ? data.days : {};
    let total = 0;
    for (const [key, day] of Object.entries(days)) {
      if (monthPrefix && !key.startsWith(monthPrefix)) {
        continue;
      }
      for (const value of extractNumbers(day && day.note)) {
        total += value;
      }
    }
    return Math.round((total + Number.EPSILON) * 100) / 100;
  }

  function formatNumber(value) {
    const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
    if (Object.is(rounded, -0)) {
      return '0';
    }
    return String(rounded).replace('.', ',');
  }

  function formatMonth(date) {
    const parts = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).formatToParts(date);
    const month = parts.find((part) => part.type === 'month').value;
    const year = parts.find((part) => part.type === 'year').value;
    return `${month} ${year}`;
  }

  return {
    VERSION,
    MAX_NOTE_LENGTH,
    PRESET_COLORS,
    emptyData,
    toKey,
    fromKey,
    isValidKey,
    startOfMonth,
    addMonths,
    buildMonthGrid,
    sanitizeData,
    withDay,
    colorWithAlpha,
    formatMonth,
    sumMonthNumbers,
    formatNumber
  };
});

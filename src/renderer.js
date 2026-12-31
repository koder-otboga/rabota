(function () {
  'use strict';

  const Model = window.CalendarModel;
  const elements = {
    grid: document.getElementById('calendar-grid'),
    monthTitle: document.getElementById('month-title'),
    monthSummary: document.getElementById('month-summary'),
    previousMonth: document.getElementById('previous-month'),
    nextMonth: document.getElementById('next-month'),
    todayButton: document.getElementById('today-button'),
    saveStatus: document.getElementById('save-status'),
    saveStatusText: document.getElementById('save-status-text'),
    colorPopover: document.getElementById('color-popover')
  };
  const state = {
    currentMonth: Model.startOfMonth(new Date()),
    data: Model.emptyData(),
    activeColorKey: null,
    saveTimer: null,
    saving: false,
    saveAgain: false,
    revision: 0
  };
  const cellElements = new Map();
  const fullDateFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  function capitalize(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  function getStorage() {
    if (!window.calendarStorage) {
      throw new Error('Локальное хранилище недоступно');
    }
    return window.calendarStorage;
  }

  function setStatus(text, status) {
    elements.saveStatusText.textContent = text;
    elements.saveStatus.dataset.state = status;
  }

  function getDay(key) {
    return state.data.days[key] || { note: '', color: '' };
  }

  function getColorName(color) {
    const preset = Model.PRESET_COLORS.find((item) => item.value === color);
    return preset ? preset.name : color;
  }

  function applyCellAppearance(cell, key) {
    if (!cell) {
      return;
    }
    const day = getDay(key);
    const colorButton = cell.querySelector('.color-button');
    cell.style.backgroundColor = day.color ? Model.colorWithAlpha(day.color, 0.16) : '';
    cell.style.borderColor = day.color ? Model.colorWithAlpha(day.color, 0.55) : '';
    colorButton.style.background = day.color || '';
    colorButton.title = day.color ? `Цвет: ${getColorName(day.color)}` : 'Выбрать цвет';
  }

  function closeColorPopover() {
    elements.colorPopover.hidden = true;
    state.activeColorKey = null;
    for (const option of elements.colorPopover.querySelectorAll('.color-option')) {
      option.classList.remove('selected');
    }
    for (const button of elements.grid.querySelectorAll('.color-button.active')) {
      button.classList.remove('active');
    }
  }

  function positionColorPopover(button) {
    const rect = button.getBoundingClientRect();
    const popover = elements.colorPopover;
    const left = Math.max(8, Math.min(rect.right - popover.offsetWidth, window.innerWidth - popover.offsetWidth - 8));
    const below = rect.bottom + 8;
    const top = below + popover.offsetHeight > window.innerHeight ? rect.top - popover.offsetHeight - 8 : below;
    popover.style.left = `${left}px`;
    popover.style.top = `${Math.max(8, top)}px`;
  }

  function openColorPopover(key, button) {
    state.activeColorKey = key;
    const currentColor = getDay(key).color;
    for (const option of elements.colorPopover.querySelectorAll('.color-option')) {
      option.classList.toggle('selected', option.dataset.color === currentColor);
    }
    for (const colorButton of elements.grid.querySelectorAll('.color-button.active')) {
      colorButton.classList.remove('active');
    }
    button.classList.add('active');
    elements.colorPopover.hidden = false;
    positionColorPopover(button);
  }

  function selectColor(color) {
    const key = state.activeColorKey;
    if (!key) {
      return;
    }
    state.data = Model.withDay(state.data, key, { color });
    applyCellAppearance(cellElements.get(key), key);
    closeColorPopover();
    updateMonthSummary();
    scheduleSave();
  }

  function createDayCell(cellData) {
    const cell = document.createElement('article');
    cell.className = 'day-cell';
    cell.dataset.date = cellData.key;
    if (!cellData.inCurrentMonth) {
      cell.classList.add('outside-month');
    }
    if (cellData.isToday) {
      cell.classList.add('today');
    }

    const header = document.createElement('div');
    header.className = 'day-header';

    const dayNumber = document.createElement('span');
    dayNumber.className = 'day-number';
    dayNumber.textContent = String(cellData.day);

    const colorButton = document.createElement('button');
    colorButton.type = 'button';
    colorButton.className = 'color-button';
    colorButton.setAttribute('aria-label', `Цвет дня ${fullDateFormatter.format(Model.fromKey(cellData.key))}`);
    colorButton.addEventListener('click', (event) => {
      event.stopPropagation();
      if (state.activeColorKey === cellData.key && !elements.colorPopover.hidden) {
        closeColorPopover();
      } else {
        openColorPopover(cellData.key, colorButton);
      }
    });

    header.append(dayNumber, colorButton);

    const note = document.createElement('textarea');
    note.className = 'day-note';
    note.value = getDay(cellData.key).note;
    note.maxLength = Model.MAX_NOTE_LENGTH;
    note.placeholder = 'Заметка…';
    note.setAttribute('aria-label', `Заметка на ${fullDateFormatter.format(Model.fromKey(cellData.key))}`);
    note.addEventListener('focus', closeColorPopover);
    note.addEventListener('input', () => {
      state.data = Model.withDay(state.data, cellData.key, { note: note.value });
      updateMonthSummary();
      scheduleSave();
    });

    cell.append(header, note);
    applyCellAppearance(cell, cellData.key);
    return cell;
  }

  function updateMonthSummary() {
    const monthPrefix = Model.toKey(state.currentMonth).slice(0, 7);
    let notes = 0;
    let colored = 0;

    for (const [key, day] of Object.entries(state.data.days)) {
      if (!key.startsWith(monthPrefix)) {
        continue;
      }
      if (day.note.trim()) {
        notes += 1;
      }
      if (day.color) {
        colored += 1;
      }
    }

    const parts = [
      notes ? `Заметок: ${notes}` : 'Заметок пока нет',
      `Сумма: ${Model.formatNumber(Model.sumMonthNumbers(state.data, monthPrefix))}`
    ];
    if (colored) {
      parts.push(`Цветных дней: ${colored}`);
    }
    elements.monthSummary.textContent = parts.join(' · ');
  }

  function renderCalendar() {
    closeColorPopover();
    elements.monthTitle.textContent = capitalize(Model.formatMonth(state.currentMonth));
    elements.grid.replaceChildren();
    cellElements.clear();

    const fragment = document.createDocumentFragment();
    for (const cellData of Model.buildMonthGrid(state.currentMonth)) {
      const cell = createDayCell(cellData);
      cellElements.set(cellData.key, cell);
      fragment.append(cell);
    }
    elements.grid.append(fragment);
    updateMonthSummary();
  }

  function scheduleSave() {
    state.revision += 1;
    setStatus('Изменения не сохранены', 'dirty');
    if (state.saveTimer) {
      clearTimeout(state.saveTimer);
    }
    state.saveTimer = setTimeout(() => {
      state.saveTimer = null;
      saveNow();
    }, 450);
  }

  async function saveNow() {
    if (state.saving) {
      state.saveAgain = true;
      return;
    }

    state.saving = true;
    const revisionAtStart = state.revision;
    setStatus('Сохранение…', 'saving');

    try {
      await getStorage().save(state.data);
      if (state.revision === revisionAtStart) {
        setStatus('Все изменения сохранены', 'saved');
      }
    } catch (error) {
      console.error(error);
      setStatus('Не удалось сохранить', 'error');
    } finally {
      state.saving = false;
      if (state.saveAgain || state.revision !== revisionAtStart) {
        state.saveAgain = false;
        if (state.saveTimer) {
          clearTimeout(state.saveTimer);
          state.saveTimer = null;
        }
        saveNow();
      }
    }
  }

  function flushSave() {
    if (state.saveTimer) {
      clearTimeout(state.saveTimer);
      state.saveTimer = null;
      saveNow();
    }
  }

  function changeMonth(amount) {
    flushSave();
    state.currentMonth = Model.addMonths(state.currentMonth, amount);
    renderCalendar();
  }

  function showToday() {
    flushSave();
    state.currentMonth = Model.startOfMonth(new Date());
    renderCalendar();
  }

  function buildColorOptions() {
    for (const color of Model.PRESET_COLORS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `color-option${color.value ? '' : ' none'}`;
      button.dataset.color = color.value;
      button.title = color.name;
      button.setAttribute('aria-label', color.name);
      if (color.value) {
        button.style.backgroundColor = color.value;
      }
      button.addEventListener('click', () => selectColor(color.value));
      elements.colorPopover.append(button);
    }
  }

  function bindEvents() {
    elements.previousMonth.addEventListener('click', () => changeMonth(-1));
    elements.nextMonth.addEventListener('click', () => changeMonth(1));
    elements.todayButton.addEventListener('click', showToday);

    document.addEventListener('click', (event) => {
      if (elements.colorPopover.hidden) {
        return;
      }
      if (elements.colorPopover.contains(event.target) || event.target.closest('.color-button')) {
        return;
      }
      closeColorPopover();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeColorPopover();
      }
    });

    window.addEventListener('resize', closeColorPopover);
    window.addEventListener('beforeunload', flushSave);
  }

  async function init() {
    buildColorOptions();
    bindEvents();
    elements.monthTitle.textContent = capitalize(Model.formatMonth(state.currentMonth));

    try {
      const loaded = await getStorage().load();
      state.data = Model.sanitizeData(loaded);
      setStatus('Все изменения сохранены', 'saved');
    } catch (error) {
      console.error(error);
      setStatus('Не удалось загрузить данные', 'error');
    }

    renderCalendar();
  }

  init();
})();

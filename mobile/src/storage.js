'use strict';

const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const { emptyData, sanitizeData } = require('./calendar');

const STORAGE_KEY = 'calendar-notes-v1';

async function load() {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return emptyData();
  }

  try {
    return sanitizeData(JSON.parse(raw));
  } catch {
    throw new Error('Не удалось прочитать сохранённые заметки');
  }
}

async function save(data) {
  const clean = sanitizeData(data);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  return clean;
}

module.exports = { load, save, STORAGE_KEY };

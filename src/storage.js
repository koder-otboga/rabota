'use strict';

const fs = require('fs/promises');
const path = require('path');
const { emptyData, sanitizeData } = require('./model.js');

function createStorage(filePath) {
  if (!filePath) {
    throw new Error('Путь к файлу данных обязателен');
  }

  async function load() {
    let raw;
    try {
      raw = await fs.readFile(filePath, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') {
        return emptyData();
      }
      throw error;
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('Файл с заметками повреждён');
    }
    return sanitizeData(parsed);
  }

  async function save(data) {
    const clean = sanitizeData(data);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const temporaryPath = `${filePath}.${process.pid}.tmp`;

    try {
      await fs.writeFile(temporaryPath, `${JSON.stringify(clean, null, 2)}\n`, 'utf8');
      await fs.rename(temporaryPath, filePath);
    } catch (error) {
      await fs.unlink(temporaryPath).catch(() => {});
      throw error;
    }

    return clean;
  }

  return { load, save };
}

module.exports = { createStorage };

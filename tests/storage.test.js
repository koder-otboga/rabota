'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { createStorage } = require('../src/storage.js');

async function createTemporaryStorage(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'calendar-notes-'));
  t.after(async () => {
    await fs.rm(directory, { recursive: true, force: true });
  });
  const filePath = path.join(directory, 'data', 'notes.json');
  return { filePath, storage: createStorage(filePath) };
}

test('load returns empty data when the file does not exist', async (t) => {
  const { storage } = await createTemporaryStorage(t);
  assert.deepEqual(await storage.load(), { version: 1, days: {} });
});

test('save and load preserve notes and colors', async (t) => {
  const { storage } = await createTemporaryStorage(t);
  const data = {
    version: 1,
    days: {
      '2024-02-01': { note: 'Встреча с командой', color: '#3B82F6' },
      '2024-02-15': { note: '', color: '#F59E0B' }
    }
  };

  await storage.save(data);
  assert.deepEqual(await storage.load(), data);
});

test('save sanitizes data and leaves no temporary file', async (t) => {
  const { filePath, storage } = await createTemporaryStorage(t);
  const saved = await storage.save({
    days: {
      '2024-02-01': { note: 'ok', color: 'red' },
      invalid: { note: 'removed' }
    }
  });

  assert.deepEqual(saved, {
    version: 1,
    days: {
      '2024-02-01': { note: 'ok', color: '' }
    }
  });
  assert.deepEqual(await fs.readdir(path.dirname(filePath)), ['notes.json']);
});

test('load reports a damaged data file', async (t) => {
  const { filePath, storage } = await createTemporaryStorage(t);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, '{damaged', 'utf8');
  await assert.rejects(storage.load(), /повреждён/);
});

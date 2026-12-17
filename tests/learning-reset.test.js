import assert from 'node:assert/strict';
import test from 'node:test';
import { clearRecordsAfterReset } from '../src/lib/learningReset.js';

class MemoryStorage {
  values = new Map();
  get length() { return this.values.size; }
  key(index) { return [...this.values.keys()][index] ?? null; }
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

function withStorage(run) {
  const previous = [globalThis.localStorage, globalThis.sessionStorage];
  globalThis.localStorage = new MemoryStorage();
  globalThis.sessionStorage = new MemoryStorage();
  try {
    run(globalThis.localStorage, globalThis.sessionStorage);
  } finally {
    [globalThis.localStorage, globalThis.sessionStorage] = previous;
  }
}

const localKeys = [
  'codegram-wrong-notes-v1', 'codegram-study-level', 'codegram-study-level-html', 'codegram-language',
  'codegram.study.solved-date', 'codegram-code-draft-v1:html:html-1-1:p1', 'codegram-code-problem-v1:html:html-1-1',
  'coddy-demo-progress', 'coddy-demo-progress-python',
];

test('a new server reset clears every learning record but keeps the login', () => withStorage((local, session) => {
  localKeys.forEach((key) => local.setItem(key, 'old'));
  local.setItem('other-site-setting', 'keep');
  session.setItem('codegram-quiz-html-html-1-1', 'old');
  session.setItem('codegram-lesson-mode-html-1-1', 'old');
  session.setItem('codegram-access-token', 'token');
  session.setItem('codegram-login-return-mode', 'quiz');

  assert.equal(clearRecordsAfterReset(2), true);
  assert.deepEqual([...local.values.keys()].sort(), ['codegram-learning-reset-id', 'other-site-setting']);
  assert.deepEqual([...session.values.keys()].sort(), ['codegram-access-token', 'codegram-login-return-mode']);
}));

test('records made after a reset survive until the next reset', () => withStorage((local) => {
  assert.equal(clearRecordsAfterReset(1), false);
  local.setItem('codegram-wrong-notes-v1', 'new');
  assert.equal(clearRecordsAfterReset(1), false);
  assert.equal(local.getItem('codegram-wrong-notes-v1'), 'new');
  assert.equal(clearRecordsAfterReset(2), true);
  assert.equal(local.getItem('codegram-wrong-notes-v1'), null);
}));

test('a missing or invalid reset number changes nothing', () => withStorage((local) => {
  local.setItem('codegram-wrong-notes-v1', 'keep');
  [undefined, null, 0, -1, 'x', {}].forEach((value) => assert.equal(clearRecordsAfterReset(value), false));
  assert.equal(local.getItem('codegram-wrong-notes-v1'), 'keep');
}));

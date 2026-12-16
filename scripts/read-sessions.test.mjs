import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { print, redact, summarize } from '../plugins/vcom/skills/start/scripts/read-sessions.mjs';

function setup(t, sessions, remote) {
  const base = mkdtempSync(join(tmpdir(), 'vcom-sessions-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const work = join(base, 'work', 'invoice-tool');
  mkdirSync(join(work, '.git'), { recursive: true });
  if (remote) writeFileSync(join(work, '.git', 'config'), `[remote "origin"]\n\turl = ${remote}\n`);
  mkdirSync(join(base, 'projects', 'p'), { recursive: true });
  sessions(work).forEach((records, i) => {
    writeFileSync(join(base, 'projects', 'p', `${i}.jsonl`), records.map((r) => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n'));
  });
  return { root: join(base, 'projects'), work };
}
const user = (cwd, content, extra = {}) => ({ type: 'user', cwd, timestamp: '2026-11-02T10:00:00Z', message: { role: 'user', content }, ...extra });
const write = (cwd, file_path, content) => ({ type: 'assistant', cwd, message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path, content } }] } });

test('takes titles, requests, files and pull requests, and groups worktrees with their project', (t) => {
  const { root } = setup(t, (work) => [
    [user(work, '<system-reminder>noise</system-reminder>'), user(work, 'Match supplier bills to payments'),
      { type: 'ai-title', aiTitle: 'Invoice matching' }, write(work, join(work, 'match.py'), 'SECRET-BODY'),
      { type: 'pr-link', prUrl: 'https://github.com/acme/invoice-tool/pull/4' }],
    [user(join(work, '.claude', 'worktrees', 'x'), [{ type: 'text', text: 'Add a monthly email' }])],
  ], 'git@github.com:acme/invoice-tool.git');
  const result = summarize(root);
  assert.equal(result.projects.length, 1);
  const text = print(result);
  for (const expected of ['Invoice matching: Match supplier bills', 'Add a monthly email', 'match.py', 'pull/4', 'https://github.com/acme/invoice-tool']) {
    assert.ok(text.includes(expected), `missing: ${expected}`);
  }
  assert.ok(!text.includes('SECRET-BODY') && !text.includes('noise'));
});

test('replies and tool results are never printed', (t) => {
  const { root } = setup(t, (work) => [[user(work, 'Summarize the review'),
    { type: 'assistant', cwd: work, message: { content: [{ type: 'text', text: 'PRIVATE-REPLY' }] } },
    user(work, [{ type: 'tool_result', content: 'PRIVATE-RESULT' }])]]);
  assert.ok(!print(summarize(root)).includes('PRIVATE'));
});

test('a person-chosen title wins, and unreadable lines are ignored', (t) => {
  const { root } = setup(t, (work) => [[user(work, 'hello'), 'not json', { type: 'custom-title', customTitle: 'Chosen' }, { type: 'ai-title', aiTitle: 'Automatic' }]]);
  const text = print(summarize(root));
  assert.ok(text.includes('Chosen') && !text.includes('Automatic'));
});

test('projects can be skipped or picked', (t) => {
  const { root } = setup(t, (work) => [[user(work, 'hello')]]);
  assert.equal(summarize(root, { skip: ['INVOICE-tool'] }).read, 0);
  assert.equal(summarize(root, { project: 'invoice' }).read, 1);
  assert.equal(summarize(root, { project: 'other' }).read, 0);
});

test('dates come from the session, not from the file', (t) => {
  const { root } = setup(t, (work) => [[user(work, 'hello'), user(work, 'more', { timestamp: '2026-11-04T10:00:00Z' })]]);
  assert.match(print(summarize(root)), /2026-11-02 to 2026-11-04/);
});

const SECRETS = [
  'use sk-ant-api03-abcdefghijklmnop please', 'token ghp_abcdefghijklmnopqrstuvwx', 'AKIAABCDEFGHIJKLMNOP',
  'password: hunter2!', 'my api key is abc123', 'mail jane.doe@example.com', 'https://user:pa55word@host/x',
  'https://host/x?sig=abc', 'card 4111 1111 1111 1111', 'Authorization: Bearer abcdefghijklmnop',
  'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc', 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8',
];
for (const text of SECRETS) {
  test(`removes the secret in "${text.slice(0, 22)}..."`, () => {
    const result = redact(text);
    assert.match(result, /\[removed\]/);
    for (const leak of ['abcdefghijklmnop', 'hunter2', 'abc123', 'jane.doe', 'pa55word', 'sig=', '4111', 'a1b2c3d4', 'eyJhb']) assert.ok(!result.includes(leak), `${leak} in ${result}`);
  });
}

test('ordinary text is left alone', () => {
  const text = 'Build the weekly sales report for 2026-11-02 from systems/erp-ledger and send 1200 rows';
  assert.equal(redact(text), text);
});

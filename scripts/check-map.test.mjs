import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { checkMap, parseEntry } from './check-map.mjs';

const TODAY = new Date('2026-12-16T12:00:00Z');
const KINDS = { systems: 'system', workflows: 'workflow', projects: 'project', datasets: 'dataset', teams: 'team' };

function entry(id, extra = {}) {
  const fields = {
    id, kind: KINDS[id.split('/')[0]], title: 'A title', status: 'active',
    owner: '\n  contact: finance-operations-lead\n  team: teams/finance-ops',
    last_verified: '2026-12-12', summary: 'What it does.', ...extra,
  };
  return Object.entries(fields).filter(([, v]) => v !== null).map(([k, v]) => `${k}: ${v}`).join('\n');
}

function run(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'vcom-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const all = { 'teams/finance-ops.yaml': entry('teams/finance-ops'), ...files };
  for (const [name, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return checkMap(root, TODAY);
}

const PAPER_EXAMPLE = `id: workflows/commission-engine
kind: workflow            # system | workflow | project | dataset | team
title: Automated Seller Commission Engine
status: active            # proposed | active | deprecated | archived
owner:
  contact: finance-operations-lead
  team: teams/finance-ops
contributors:
  - sales-operations-analyst
  - teams/platform-automation
domain:
  - finance
  - sales-operations
depends_on:
  - systems/erp-ledger
  - datasets/exchange-rates
feeds_into:
  - systems/purchase-orders
artifacts:
  repo: org/commission-engine
  runbook: docs/commission-engine.md
last_verified: 2026-12-12
summary: >
  Computes biweekly seller commissions from ERP delivery and payment
  records and emits purchase orders for accounting approval.
`;

test('the example in the paper passes', (t) => {
  const files = { 'workflows/commission-engine.yaml': PAPER_EXAMPLE };
  for (const id of ['teams/platform-automation', 'systems/erp-ledger', 'datasets/exchange-rates', 'systems/purchase-orders']) {
    files[`${id}.yaml`] = entry(id);
  }
  assert.deepEqual(run(t, files), { errors: [], warnings: [], count: 6 });
});

test('comments, lists and folded text are read correctly', () => {
  const parsed = parseEntry(PAPER_EXAMPLE);
  assert.equal(parsed.kind, 'workflow');
  assert.deepEqual(parsed.depends_on, ['systems/erp-ledger', 'datasets/exchange-rates']);
  assert.equal(parsed.owner.team, 'teams/finance-ops');
  assert.match(parsed.summary, /payment records and emits/);
  assert.deepEqual(parseEntry('domain: [finance, sales]  # two').domain, ['finance', 'sales']);
  assert.equal(parseEntry('title: "Orders: weekly"').title, 'Orders: weekly');
  assert.equal(parseEntry('title: Windows file\r\nstatus: active\r\n').status, 'active');
});

test('text the reader cannot be sure about is an error', () => {
  assert.throws(() => parseEntry('title: Orders: weekly'), /quotes/);
  assert.throws(() => parseEntry('title: a\ntitle: b'), /twice/);
  assert.throws(() => parseEntry('owner:\n\tteam: x'), /not tabs/);
  assert.throws(() => parseEntry('just some words'), /expected/);
});

const REJECTED = {
  'an id that does not match the path': [{ id: 'systems/other' }, /file path says/],
  'a kind that does not match the folder': [{ kind: 'workflow' }, /kind should be/],
  'an unknown status': [{ status: 'live' }, /status must be/],
  'a missing owner': [{ owner: null }, /owner.team is missing/],
  'an owner that is not in the map': [{ owner: '\n  contact: x\n  team: teams/nobody' }, /not in the map/],
  'a broken reference': [{ depends_on: '\n  - systems/ghost' }, /"systems\/ghost", which is not in the map/],
  'a misspelled field': [{ dependson: 'systems/crm' }, /not a field/],
  'a missing summary': [{ summary: null }, /summary is missing/],
  'a date that does not exist': [{ last_verified: '2026-02-30' }, /must be a date/],
  'archiving without a reason': [{ status: 'archived' }, /retired_reason/],
};
for (const [name, [extra, expected]] of Object.entries(REJECTED)) {
  test(`rejects ${name}`, (t) => {
    const { errors } = run(t, { 'systems/crm.yaml': entry('systems/crm', extra) });
    assert.match(errors.join('\n'), expected);
  });
}

test('a unit cannot be archived while an active unit depends on it', (t) => {
  const archived = entry('systems/crm', { status: 'archived', retired_reason: 'Replaced.' });
  const dependent = (status) => entry('workflows/leads', { status, depends_on: '\n  - systems/crm' });
  const blocked = run(t, { 'systems/crm.yaml': archived, 'workflows/leads.yaml': dependent('active') });
  assert.match(blocked.errors.join('\n'), /cannot be archived while workflows\/leads/);
  const claim = run(t, { 'systems/crm.yaml': archived, 'workflows/leads.yaml': dependent('proposed') });
  assert.deepEqual(claim.errors, []);
});

test('a link written from both ends is rejected', (t) => {
  const { errors } = run(t, {
    'systems/stock.yaml': entry('systems/stock', { feeds_into: '\n  - workflows/sync' }),
    'workflows/sync.yaml': entry('workflows/sync', { depends_on: '\n  - systems/stock' }),
  });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /already lists this unit/);
});

test('old entries and quiet claims are warnings, and vcom.json sets the limits', (t) => {
  const files = {
    'systems/crm.yaml': entry('systems/crm', { last_verified: '2026-08-01' }),
    'projects/new-crm.yaml': entry('projects/new-crm', { status: 'proposed', last_verified: '2026-11-01' }),
  };
  const normal = run(t, files);
  assert.deepEqual(normal.errors, []);
  assert.equal(normal.warnings.length, 2);
  assert.equal(run(t, { ...files, 'vcom.json': '{"verify_days": 365, "claim_days": 60}' }).warnings.length, 0);
});

test('one unreadable entry does not break references to it', (t) => {
  const { errors } = run(t, {
    'systems/crm.yaml': 'nonsense',
    'workflows/leads.yaml': entry('workflows/leads', { depends_on: '\n  - systems/crm' }),
  });
  assert.equal(errors.length, 1);
});

test('an empty map passes', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'vcom-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(checkMap(root, TODAY), { errors: [], warnings: [], count: 0 });
});

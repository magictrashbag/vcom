#!/usr/bin/env node
// Checks every entry in a VCOM map. No dependencies; needs Node 18 or later.
//
//   node scripts/check-map.mjs [map folder] [--strict]
//
// Errors make the command fail. Warnings (stale entries, quiet claims) do not,
// unless --strict is given. The scheduled check uses --strict.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export const FOLDERS = {
  systems: 'system',
  workflows: 'workflow',
  projects: 'project',
  datasets: 'dataset',
  teams: 'team',
};
const STATUSES = ['proposed', 'active', 'deprecated', 'archived'];
const FIELDS = [
  'id', 'kind', 'title', 'status', 'owner', 'contributors', 'domain', 'depends_on',
  'feeds_into', 'artifacts', 'last_verified', 'summary', 'replaced_by', 'retired_reason',
];
const DEFAULTS = { verify_days: 90, claim_days: 30 };

// --- Reading entries -------------------------------------------------------
// Entries use a small part of YAML: text values, lists, one level of nesting,
// and folded text (>). Anything else is an error, so a typo cannot be misread.

function scalar(raw, line) {
  let text = raw.trim();
  const quote = text[0];
  if (quote === '"' || quote === "'") {
    const end = text.indexOf(quote, 1);
    if (end === -1) throw new Error(`line ${line}: the quote is never closed`);
    const rest = text.slice(end + 1).trim();
    if (rest && !rest.startsWith('#')) throw new Error(`line ${line}: unexpected text after the closing quote`);
    return text.slice(1, end);
  }
  text = text.replace(/(^|\s+)#.*$/, '').trim();
  if (/^[&*!{|>%@`]/.test(text)) throw new Error(`line ${line}: "${text}" uses YAML that entries do not support`);
  if (/:\s/.test(text)) throw new Error(`line ${line}: put quotes around text that contains a colon`);
  return text;
}

function value(raw, line) {
  const text = raw.trim();
  if (!text.startsWith('[')) return scalar(raw, line);
  const list = text.replace(/\s+#.*$/, '');
  if (!list.endsWith(']')) throw new Error(`line ${line}: the list is never closed`);
  return list.slice(1, -1).split(',').map((item) => scalar(item, line)).filter(Boolean);
}

export function parseEntry(source) {
  const lines = source.replace(/^﻿/, '').split(/\r?\n/);
  const entry = {};
  let i = 0;
  const tabbed = lines.findIndex((text) => /^\s*\t/.test(text));
  if (tabbed !== -1) throw new Error(`line ${tabbed + 1}: indent with spaces, not tabs`);
  const blank = (text) => /^\s*(#.*)?$/.test(text);

  while (i < lines.length) {
    if (blank(lines[i]) || lines[i].trim() === '---') { i += 1; continue; }
    const top = /^([a-z_]+):(?:\s+(.*))?$/.exec(lines[i]);
    if (!top) throw new Error(`line ${i + 1}: expected "field: value"`);
    const [, key, rest = ''] = top;
    if (Object.hasOwn(entry, key)) throw new Error(`line ${i + 1}: "${key}" appears twice`);
    i += 1;

    if (/^[>|][-+]?\s*(#.*)?$/.test(rest.trim())) {
      const text = [];
      while (i < lines.length && (/^\s+\S/.test(lines[i]) || lines[i].trim() === '')) text.push(lines[i++].trim());
      entry[key] = text.join(' ').trim();
      continue;
    }
    if (rest.replace(/(^|\s+)#.*$/, '').trim()) { entry[key] = value(rest, i); continue; }

    // Nothing after the colon: a list or a nested group follows, or the field is empty.
    let nested = null;
    while (i < lines.length) {
      if (blank(lines[i])) { i += 1; continue; }
      const item = /^\s*-\s+(.*)$/.exec(lines[i]);
      const pair = /^\s+([A-Za-z_][\w-]*):\s+(.*)$/.exec(lines[i]);
      if (item) {
        nested ??= [];
        if (!Array.isArray(nested)) throw new Error(`line ${i + 1}: a list and named values are mixed`);
        nested.push(scalar(item[1], i + 1));
      } else if (pair) {
        nested ??= {};
        if (Array.isArray(nested)) throw new Error(`line ${i + 1}: a list and named values are mixed`);
        nested[pair[1]] = scalar(pair[2], i + 1);
      } else if (/^\s/.test(lines[i])) {
        throw new Error(`line ${i + 1}: could not read this line`);
      } else break;
      i += 1;
    }
    entry[key] = nested ?? '';
  }
  return entry;
}

// --- Checking entries ------------------------------------------------------

const asList = (item) => (Array.isArray(item) ? item : item ? [item] : []);

function daysSince(date, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) return null;
  const then = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(then.getTime()) || then.toISOString().slice(0, 10) !== date) return null;
  return Math.floor((today - then) / 86_400_000);
}

function listFiles(folder) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true }).flatMap((item) => {
    const path = join(folder, item.name);
    return item.isDirectory() ? listFiles(path) : [path];
  });
}

export function checkMap(root, today = new Date()) {
  const errors = [];
  const warnings = [];
  const entries = new Map();
  const settingsFile = join(root, 'vcom.json');
  let settings = DEFAULTS;
  if (existsSync(settingsFile)) {
    try {
      settings = { ...DEFAULTS, ...JSON.parse(readFileSync(settingsFile, 'utf8')) };
    } catch {
      errors.push('vcom.json: this is not valid JSON');
    }
  }

  for (const folder of Object.keys(FOLDERS)) {
    for (const file of listFiles(join(root, folder))) {
      const name = relative(root, file).split(sep).join('/');
      if (name.endsWith('/.gitkeep')) continue;
      if (!name.endsWith('.yaml')) { errors.push(`${name}: entries must end in .yaml`); continue; }
      try {
        entries.set(name.slice(0, -5), { ...parseEntry(readFileSync(file, 'utf8')), folder });
      } catch (problem) {
        errors.push(`${name}: ${problem.message}`);
        entries.set(name.slice(0, -5), null); // It exists, so references to it are not broken.
      }
    }
  }

  for (const [path, entry] of entries) {
    if (!entry) continue;
    const fail = (message) => errors.push(`${path}.yaml: ${message}`);
    const warn = (message) => warnings.push(`${path}.yaml: ${message}`);

    for (const key of Object.keys(entry)) {
      if (key !== 'folder' && !FIELDS.includes(key)) fail(`"${key}" is not a field entries use`);
    }
    for (const key of ['title', 'summary']) if (!entry[key]) fail(`${key} is missing`);
    if (entry.id !== path) fail(`id is "${entry.id ?? ''}" but the file path says "${path}"`);
    if (entry.kind !== FOLDERS[entry.folder]) fail(`kind should be "${FOLDERS[entry.folder]}" in ${entry.folder}/`);
    if (!STATUSES.includes(entry.status)) fail(`status must be one of: ${STATUSES.join(', ')}`);

    const { team, contact } = entry.owner ?? {};
    if (!contact) fail('owner.contact is missing');
    if (!team) fail('owner.team is missing');
    else if (!team.startsWith('teams/') || !entries.has(team)) fail(`owner.team "${team}" is not in the map`);
    else if (entry.status !== 'archived' && entries.get(team)?.status === 'archived') fail(`owner.team "${team}" is archived`);

    const links = [
      ...asList(entry.depends_on).map((id) => ['depends_on', id]),
      ...asList(entry.feeds_into).map((id) => ['feeds_into', id]),
      ...asList(entry.replaced_by).map((id) => ['replaced_by', id]),
      ...asList(entry.contributors).filter((id) => id.startsWith('teams/')).map((id) => ['contributors', id]),
    ];
    for (const [field, id] of links) {
      if (id === path) fail(`${field} points to itself`);
      else if (!entries.has(id)) fail(`${field} points to "${id}", which is not in the map`);
      else if (field === 'feeds_into' && asList(entries.get(id)?.depends_on).includes(path)) {
        fail(`remove feeds_into "${id}", because ${id} already lists this unit under depends_on`);
      }
    }

    if (entry.status === 'archived') {
      if (!entry.retired_reason) fail('an archived entry needs retired_reason');
      for (const [other, dependent] of entries) {
        if (dependent?.status === 'active' && asList(dependent.depends_on).includes(path)) {
          fail(`cannot be archived while ${other} is active and depends on it`);
        }
      }
      continue; // An archived entry no longer needs confirming.
    }

    const age = daysSince(entry.last_verified, today);
    if (age === null) fail('last_verified must be a date such as 2026-01-31');
    else if (age < -1) fail('last_verified is in the future');
    else if (entry.status === 'proposed' && age > settings.claim_days) {
      warn(`this claim has been quiet for ${age} days; confirm it or close it`);
    } else if (entry.status !== 'proposed' && age > settings.verify_days) {
      warn(`last confirmed ${age} days ago; ask ${contact ?? 'the owner'} to confirm or archive it`);
    }
  }
  return { errors, warnings, count: entries.size };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const root = resolve(args.find((arg) => !arg.startsWith('--')) ?? '.');
  if (!existsSync(root)) {
    console.error(`There is no folder at ${root}`);
    process.exit(2);
  }
  const { errors, warnings, count } = checkMap(root);
  for (const line of errors) console.log(`ERROR  ${line}`);
  for (const line of warnings) console.log(`WARN   ${line}`);
  console.log(`${count} entries checked: ${errors.length} errors, ${warnings.length} warnings`);
  process.exitCode = errors.length || (args.includes('--strict') && warnings.length) ? 1 : 0;
}

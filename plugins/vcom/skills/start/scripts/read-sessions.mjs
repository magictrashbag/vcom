#!/usr/bin/env node
// Summarizes this computer's past Claude Code sessions, grouped by project.
// It only reads local files and prints to the screen. It sends nothing anywhere.
//
//   node read-sessions.mjs [--days 180] [--project <text>] [--skip <text>]... [--folder <sessions folder>]
//
// From each session it takes the title, the opening request (shortened), the dates,
// the files created and any pull requests. Replies, file contents and tool results
// are never printed, and text that looks like a credential is removed.

import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const HEAD = 6 * 1024 * 1024; // Long sessions are sampled from both ends to stay fast.
const TAIL = 2 * 1024 * 1024;
const LIMITS = { projects: 60, sessions: 12, files: 12, request: 220 };

const SECRETS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /\b(sk|pk|rk)[-_][\w-]{12,}/g,
  /\b(gh[pousr]_|github_pat_|glpat-|xox[a-z]-|AKIA|ASIA|AIza|ya29\.)[\w./-]{8,}/g,
  /\beyJ[\w-]{8,}\.[\w-]+(\.[\w-]+)?/g,
  /\b(?:bearer|basic)\s+[\w.~+/=-]{12,}/gi,
  /(?<=:\/\/)[^\s/@]+:[^\s/@]+@/g,
  /(?<=https?:\/\/[^\s?]+)\?\S+/g,
  /(?<=\b(?:password|passwd|passphrase|pwd|secret|token|api[-_ ]?key|credentials?)["']?\s*(?:is\s|[:=])\s*)\S+/gi,
  /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g,
  /\b(?:\d[ -]?){12,18}\d\b/g,
  /\b(?=[\w+/=-]*\d)(?=[\w+/=-]*[a-z])[\w+=-]{32,}/gi,
];

export function redact(text) {
  return SECRETS.reduce((result, pattern) => result.replace(pattern, '[removed]'), text);
}

const tidy = (text, length) => {
  const line = redact(text).replace(/\s+/g, ' ').trim();
  return line.length > length ? `${line.slice(0, length)}…` : line;
};

function readPart(file, size) {
  const handle = openSync(file, 'r');
  try {
    const take = (start, length) => {
      const buffer = Buffer.alloc(length);
      return buffer.toString('utf8', 0, readSync(handle, buffer, 0, length, start));
    };
    return size <= HEAD + TAIL ? take(0, size) : `${take(0, HEAD)}\n${take(size - TAIL, TAIL)}`;
  } finally {
    closeSync(handle);
  }
}

// What the person typed, or '' for text the app added on its own.
function typedText(content) {
  const parts = typeof content === 'string'
    ? [content]
    : (Array.isArray(content) ? content : []).filter((part) => part?.type === 'text').map((part) => part.text);
  return parts.map((part) => String(part).trim())
    .filter((part) => part && !/^(<|\[Request interrupted|\[SYSTEM|Caveat:|Another Claude session|This session is being continued)/.test(part))
    .join(' ');
}

export function readSession(file) {
  const { size, mtime } = statSync(file);
  const session = { request: '', title: '', folder: '', files: new Set(), pulls: new Set(), first: '', last: mtime.toISOString() };
  let named = false;
  const text = readPart(file, size);
  const latest = /^"timestamp":\s*"(\d{4}-\d\d-\d\dT[^"]+)"/.exec(text.slice(Math.max(0, text.lastIndexOf('"timestamp"'))));
  if (latest) session.last = latest[1];
  for (const line of text.split('\n')) {
    // Cheap tests first: most lines are tool output and are never parsed.
    const isTitle = line.includes('"type":"ai-title"') || line.includes('"type":"custom-title"');
    const isPull = line.includes('"type":"pr-link"');
    const isRequest = !session.request && line.includes('"type":"user"');
    const isWrite = line.includes('"name":"Write"');
    if (!isTitle && !isPull && !isRequest && !isWrite && session.folder) continue;
    let record;
    try { record = JSON.parse(line); } catch { continue; }
    if (!record || typeof record !== 'object' || record.isSidechain) continue;
    if (record.cwd && !session.folder) session.folder = record.cwd;
    if (record.timestamp && !session.first) session.first = record.timestamp;
    if (record.type === 'custom-title' && record.customTitle) { session.title = record.customTitle; named = true; }
    if (record.type === 'ai-title' && record.aiTitle && !named) session.title = record.aiTitle;
    if (record.type === 'pr-link' && record.prUrl) session.pulls.add(record.prUrl);
    if (record.type === 'user' && !record.isMeta && !session.request) session.request = typedText(record.message?.content);
    if (record.type === 'assistant' && Array.isArray(record.message?.content)) {
      for (const part of record.message.content) {
        if (part?.type === 'tool_use' && part.name === 'Write' && part.input?.file_path) session.files.add(part.input.file_path);
      }
    }
  }
  return session;
}

const slashes = (path) => path.replace(/\\/g, '/');
const within = (path, folder) => `${slashes(path).toLowerCase()}/`.startsWith(`${slashes(folder).toLowerCase()}/`);

// The repository a folder belongs to, so that worktrees and subfolders count as one project.
function findProject(folder, cache) {
  const clean = slashes(folder).replace(/\/\.claude\/worktrees\/.*$/, '');
  if (cache.has(clean)) return cache.get(clean);
  const project = { folder: clean, remote: '' };
  for (let at = clean; ; at = dirname(at)) {
    const config = join(at, '.git', 'config');
    if (existsSync(config)) {
      project.folder = at;
      const url = /\[remote "origin"\][^[]*?url\s*=\s*(\S+)/.exec(readFileSync(config, 'utf8'))?.[1] ?? '';
      project.remote = redact(url.replace(/^git@([^:]+):/, 'https://$1/')).replace(/\.git$/, '');
      break;
    }
    if (dirname(at) === at) break;
  }
  cache.set(clean, project);
  return project;
}

export function summarize(root, { days = 0, skip = [], project: only = '' } = {}) {
  const projects = new Map();
  const cache = new Map();
  const oldest = days ? Date.now() - days * 86_400_000 : 0;
  let read = 0;
  let unreadable = 0;
  let found = 0;
  for (const folder of readdirSync(root, { withFileTypes: true })) {
    if (!folder.isDirectory()) continue;
    for (const name of readdirSync(join(root, folder.name))) {
      const file = join(root, folder.name, name);
      if (!name.endsWith('.jsonl')) continue;
      let session;
      found += 1;
      try {
        if (statSync(file).mtimeMs < oldest) continue;
        session = readSession(file);
      } catch { unreadable += 1; continue; }
      if (!session.folder || !(session.request || session.title)) continue;
      if (within(session.folder, tmpdir()) && !within(root, tmpdir())) continue;
      const project = findProject(session.folder, cache);
      const label = `${project.folder} ${project.remote}`.toLowerCase();
      if (skip.some((text) => label.includes(text.toLowerCase()))) continue;
      if (only && !label.includes(only.toLowerCase())) continue;
      read += 1;
      const key = project.remote || project.folder;
      if (!projects.has(key)) projects.set(key, { ...project, sessions: [] });
      projects.get(key).sessions.push(session);
    }
  }
  const list = [...projects.values()];
  for (const { sessions } of list) sessions.sort((a, b) => b.last.localeCompare(a.last));
  list.sort((a, b) => b.sessions.length - a.sessions.length);
  return { projects: list, read, unreadable, found };
}

export function print({ projects, read, unreadable }, all = false) {
  const home = slashes(homedir());
  const short = (path) => (within(path, home) ? `~${slashes(path).slice(home.length)}` : slashes(path));
  const day = (date) => date.slice(0, 10);
  const out = [`${read} sessions in ${projects.length} projects${unreadable ? `, ${unreadable} could not be read` : ''}`];
  for (const { folder, remote, sessions } of projects.slice(0, LIMITS.projects)) {
    const dates = sessions.flatMap((item) => [item.first || item.last, item.last]).sort();
    out.push('', `## ${basename(folder) || folder}`, `folder: ${short(folder)}`);
    if (remote) out.push(`repository: ${remote}`);
    out.push(`sessions: ${sessions.length}, ${day(dates[0])} to ${day(dates.at(-1))}`);
    const shown = all ? sessions : sessions.slice(0, LIMITS.sessions);
    for (const item of shown) {
      const request = item.request ? tidy(item.request, LIMITS.request) : '';
      out.push(`- ${day(item.last)} ${[tidy(item.title, 100), request].filter(Boolean).join(': ')}`);
    }
    if (shown.length < sessions.length) out.push(`- and ${sessions.length - shown.length} older sessions`);
    const made = [...new Set(sessions.flatMap((item) => [...item.files]))].filter((file) => within(file, folder))
      .map((file) => slashes(file).slice(folder.length + 1));
    if (made.length) out.push(`files created: ${redact(made.slice(0, LIMITS.files).join(', '))}${made.length > LIMITS.files ? `, and ${made.length - LIMITS.files} more` : ''}`);
    const pulls = [...new Set(sessions.flatMap((item) => [...item.pulls]))];
    if (pulls.length) out.push(`pull requests: ${pulls.slice(0, LIMITS.files).join(', ')}`);
  }
  if (projects.length > LIMITS.projects) {
    out.push('', '## Smaller projects', 'Use --project <name> to see one in full.');
    for (const { folder, sessions } of projects.slice(LIMITS.projects)) {
      out.push(`- ${short(folder)} (${sessions.length}): ${tidy(sessions[0].title || sessions[0].request, 90)}`);
    }
  }
  return out.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const values = (name) => args.flatMap((arg, i) => (arg === name && args[i + 1] ? [args[i + 1]] : []));
  const root = values('--folder')[0] ?? join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects');
  if (!existsSync(root)) {
    console.log('No past sessions were found on this computer.');
  } else {
    const only = values('--project')[0] ?? '';
    const result = summarize(root, { days: Number(values('--days')[0] ?? 0), skip: values('--skip'), project: only });
    console.log(print(result, Boolean(only)));
    if (result.found && !result.read && args.length === 0) {
      // Claude Code does not promise to keep this file format, so say so instead of reporting no work.
      console.log('Session files exist but none could be understood. Claude Code may have changed how it stores them.');
    }
  }
}

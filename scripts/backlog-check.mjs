#!/usr/bin/env node
// Valida el backlog y (opcionalmente) regenera backlog/STATUS.md conservando estados existentes.
// Uso:
//   node scripts/backlog-check.mjs            -> valida IDs, dependencias y ciclos; imprime la siguiente tarea elegible
//   node scripts/backlog-check.mjs --write    -> además reescribe STATUS.md (conserva estado/fecha/commit/nota)
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const epicsDir = join(root, 'backlog', 'epics');
const statusPath = join(root, 'backlog', 'STATUS.md');

const files = readdirSync(epicsDir)
  .filter((f) => /^E\d{2}-.*\.md$/.test(f))
  .sort();
const tasks = [];
for (const file of files) {
  const text = readFileSync(join(epicsDir, file), 'utf8');
  const epic = file.slice(0, 3);
  const epicTitle = (text.match(/^# (E\d{2}) · (.+)$/m) || [])[2] || file;
  const blocks = text.split(/^### /m).slice(1);
  for (const b of blocks) {
    const head = b.split('\n')[0];
    const m = head.match(/^(E\d{2}-T\d{2}) — (.+)$/);
    if (!m) continue;
    const deps = ((b.match(/\*\*Depende de:\*\*\s*(.+)/) || [])[1] || '—')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^E\d{2}-T\d{2}$/.test(s));
    const size = (b.match(/\*\*Tamaño:\*\*\s*([SML])/) || [])[1] || '?';
    const human = /\*\*HUMANO:\*\*\s*sí/.test(b);
    tasks.push({ id: m[1], title: m[2].trim(), epic, epicTitle, deps, size, human, file });
  }
}

const ids = new Set(tasks.map((t) => t.id));
const errors = [];
const seen = new Set();
for (const t of tasks) {
  if (seen.has(t.id)) errors.push(`ID duplicado: ${t.id}`);
  seen.add(t.id);
  for (const d of t.deps) if (!ids.has(d)) errors.push(`${t.id} depende de ${d}, que no existe`);
}
// Ciclos (DFS)
const byId = Object.fromEntries(tasks.map((t) => [t.id, t]));
const state = {};
const visit = (id, stack) => {
  if (state[id] === 2) return;
  if (state[id] === 1) {
    errors.push(`Ciclo: ${[...stack, id].join(' -> ')}`);
    return;
  }
  state[id] = 1;
  for (const d of byId[id]?.deps || []) visit(d, [...stack, id]);
  state[id] = 2;
};
tasks.forEach((t) => visit(t.id, []));

// Estados existentes
const prev = {};
if (existsSync(statusPath)) {
  for (const line of readFileSync(statusPath, 'utf8').split('\n')) {
    const m = line.match(
      /^\| (E\d{2}-T\d{2}) \|[^|]*\|[^|]*\| (\w[\w-]*) \| ([^|]*) \| ([^|]*) \| ([^|]*) \|/,
    );
    if (m) prev[m[1]] = { status: m[2], date: m[3].trim(), commit: m[4].trim(), note: m[5].trim() };
  }
}
const statusOf = (id) => prev[id]?.status || 'TODO';
const next = tasks.find(
  (t) => statusOf(t.id) === 'TODO' && t.deps.every((d) => statusOf(d) === 'DONE'),
);

if (errors.length) {
  console.error('Errores en el backlog:\n- ' + errors.join('\n- '));
  process.exit(1);
}
console.log(`Backlog OK: ${tasks.length} tareas en ${files.length} épicas.`);
console.log(
  next
    ? `Siguiente tarea elegible: ${next.id} — ${next.title}${next.human ? ' (HUMANO)' : ''}`
    : 'No hay tareas elegibles.',
);
const pendingHuman = tasks.filter((t) => t.human && statusOf(t.id) !== 'DONE').map((t) => t.id);
if (pendingHuman.length) console.log(`Tareas HUMANO pendientes: ${pendingHuman.join(', ')}`);

if (process.argv.includes('--write')) {
  const out = [];
  out.push('# STATUS — tablero de avance');
  out.push('');
  out.push(
    'Estados: `TODO` · `IN_PROGRESS` · `BLOCKED` · `BLOCKED-HUMAN` · `DONE`. Lo actualiza Claude al iniciar y cerrar cada tarea.',
  );
  out.push(
    'Regenerar conservando estados: `node scripts/backlog-check.mjs --write`. Fechas en America/El_Salvador.',
  );
  out.push('');
  let current = '';
  for (const t of tasks) {
    if (t.epic !== current) {
      current = t.epic;
      out.push('');
      out.push(`## ${t.epic} · ${t.epicTitle}`);
      out.push('');
      out.push('| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |');
      out.push('| --- | --- | --- | --- | --- | --- | --- |');
    }
    const p = prev[t.id] || {};
    const title = `${t.title}${t.human ? ' **(HUMANO)**' : ''} · ${t.size}`.replace(/\|/g, '/');
    out.push(
      `| ${t.id} | ${title} | ${t.deps.join(', ') || '—'} | ${p.status || 'TODO'} | ${p.date || ' '} | ${p.commit || ' '} | ${p.note || ' '} |`,
    );
  }
  writeFileSync(statusPath, out.join('\n') + '\n');
  console.log('STATUS.md escrito.');
}

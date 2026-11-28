#!/usr/bin/env node
// Checks that an env template (default: .env.example) declares every required variable and
// holds no real values: secrets must be <markers>, passwords must be the public dev_only_* ones.
// Prints variable names and verdicts only, never values.
// Usage: node scripts/check-env-example.mjs [path]
import { readFileSync } from 'node:fs';

const REQUIRED = [
  'NODE_ENV',
  'APP_URL',
  'API_URL',
  'DATABASE_URL',
  'DATABASE_URL_MIGRATE',
  'DATABASE_URL_SYSTEM',
  'REDIS_URL',
  'S3_ENDPOINT',
  'S3_BUCKET',
  'S3_ACCESS_KEY',
  'S3_SECRET_KEY',
  'S3_REGION',
  'SMTP_URL',
  'MAIL_FROM',
  'JWT_SECRET',
  'MFA_ENC_KEY',
  'FILE_KEK',
  'TZ_DISPLAY',
];
const SECRETS = ['JWT_SECRET', 'MFA_ENC_KEY', 'FILE_KEK'];
const MARKER = /^<[^<>]+>$/;
const DEV_ONLY = /^dev_only_/;

const parse = (text) => {
  const vars = new Map();
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const name = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (value.length >= 2 && value[0] === value.at(-1) && (value[0] === '"' || value[0] === "'")) {
      value = value.slice(1, -1);
    }
    vars.set(name, value);
  }
  return vars;
};

const urlPassword = (value) => {
  try {
    return decodeURIComponent(new URL(value).password);
  } catch {
    return '';
  }
};

const check = (vars) => {
  const failures = [];
  for (const name of REQUIRED) {
    if (!vars.has(name)) failures.push(`${name}: missing`);
  }
  for (const name of SECRETS) {
    if (vars.has(name) && !MARKER.test(vars.get(name))) {
      failures.push(`${name}: must be a <marker>, not a value`);
    }
  }
  for (const [name, value] of vars) {
    const password = urlPassword(value);
    if (password !== '' && !DEV_ONLY.test(password)) {
      failures.push(`${name}: URL password must be a public dev_only_* value`);
    }
  }
  const s3Secret = vars.get('S3_SECRET_KEY');
  if (s3Secret !== undefined && !DEV_ONLY.test(s3Secret) && !MARKER.test(s3Secret)) {
    failures.push('S3_SECRET_KEY: must be a dev_only_* value or a <marker>');
  }
  return failures;
};

const path = process.argv[2] ?? '.env.example';
let text;
try {
  text = readFileSync(path, 'utf8');
} catch {
  console.error(`check-env-example: cannot read ${path}`);
  process.exit(2);
}

const vars = parse(text);
const failures = check(vars);
if (failures.length > 0) {
  console.error(`check-env-example: FAIL (${String(failures.length)})`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(
  `check-env-example: PASS (${String(REQUIRED.length)} required variables, ${String(SECRETS.length)} secret markers, no real values)`,
);

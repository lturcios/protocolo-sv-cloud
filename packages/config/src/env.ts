// Environment validation shared by every app (docs/11 §Gestión de secretos).
// Pure: the caller passes the source (`loadEnv(schema, process.env)`); nothing is read here.
import { z } from 'zod';

export interface EnvIssue {
  readonly variable: string;
  readonly message: string;
}

/** Thrown when the environment does not satisfy the app schema. Never contains values. */
export class EnvValidationError extends Error {
  readonly issues: readonly EnvIssue[];

  constructor(issues: readonly EnvIssue[]) {
    const lines = issues.map((issue) => `  - ${issue.variable}: ${issue.message}`);
    super(`Invalid environment configuration:\n${lines.join('\n')}`);
    this.name = 'EnvValidationError';
    this.issues = issues;
  }
}

export type EnvSource = Readonly<Record<string, string | undefined>>;

/**
 * Validates `source` against `schema` and returns the parsed values.
 * Empty values count as missing. Every problem is reported at once, by variable name only,
 * so secrets never reach logs or error messages.
 */
export function loadEnv<S extends z.ZodType>(schema: S, source: EnvSource): z.output<S> {
  const normalized: Record<string, string | undefined> = {};
  for (const [name, value] of Object.entries(source)) {
    normalized[name] = value === '' ? undefined : value;
  }

  const result = schema.safeParse(normalized);
  if (result.success) return result.data;

  const issues = result.error.issues.map((issue): EnvIssue => {
    const variable = issue.path.map(String).join('.') || '(root)';
    const missing =
      issue.code === 'invalid_type' &&
      issue.path.length === 1 &&
      normalized[variable] === undefined;
    return { variable, message: missing ? 'missing' : issue.message };
  });
  throw new EnvValidationError(issues);
}

const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

const decodedByteLength = (value: string): number => {
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0;
  return (value.length / 4) * 3 - padding;
};

export interface Base64KeyOptions {
  /** The decoded key must have at least this many bytes (e.g. JWT_SECRET). */
  readonly minBytes?: number;
  /** The decoded key must have exactly this many bytes (e.g. AES-256 KEKs). */
  readonly exactBytes?: number;
}

/** Schema for a base64-encoded random key such as JWT_SECRET, MFA_ENC_KEY or FILE_KEK. */
export function base64Key(options: Base64KeyOptions): z.ZodString {
  const { minBytes, exactBytes } = options;
  if (exactBytes !== undefined && minBytes === undefined) {
    return z
      .string()
      .refine((value) => BASE64.test(value) && decodedByteLength(value) === exactBytes, {
        message: `must be base64 encoding exactly ${String(exactBytes)} bytes`,
      });
  }
  if (minBytes !== undefined && exactBytes === undefined) {
    return z
      .string()
      .refine((value) => BASE64.test(value) && decodedByteLength(value) >= minBytes, {
        message: `must be base64 encoding at least ${String(minBytes)} bytes`,
      });
  }
  throw new Error('base64Key: pass exactly one of minBytes or exactBytes.');
}

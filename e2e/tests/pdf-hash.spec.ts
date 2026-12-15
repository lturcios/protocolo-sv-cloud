// E04-T05 (FR-PWA-02 CA1, ADR-0002): the same input gives the same PDF bytes in Node and in the
// browser. Run: pnpm --filter @psv/e2e e2e --grep pdf-hash
//
// Node side: fixtures/pdf-hash-node.mjs, run with plain `node` (Playwright's loader breaks the
// CommonJS interop of fontkit's dependencies). Browser side: fixtures/pdf-hash-entry.ts bundled
// by Vite and run in Chromium, hashing with crypto.subtle.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';
import { build } from 'vite';

import type { Mode, Payload } from '../fixtures/pdf-hash-entry.js';

const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));

interface NodeSide {
  readonly payload: Payload;
  readonly hashes: Readonly<Record<Mode, string>>;
}

function nodeSide(): NodeSide {
  const out = execFileSync(process.execPath, [fixture('pdf-hash-node.mjs')], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(out) as NodeSide;
}

/** The browser entry bundled as one script (IIFE exposing globalThis.psvPdfHash). */
async function browserBundle(): Promise<string> {
  const output = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      minify: false,
      lib: {
        entry: fixture('pdf-hash-entry.ts'),
        formats: ['iife'],
        name: 'psvPdfHash',
        fileName: 'pdf-hash',
      },
    },
  });
  const [result] = Array.isArray(output) ? output : [output];
  if (result === undefined || !('output' in result)) throw new Error('Vite produced no bundle');
  const chunk = result.output.find((item) => item.type === 'chunk');
  if (chunk?.type !== 'chunk') throw new Error('Vite produced no chunk');
  return chunk.code;
}

interface PdfHashApi {
  render: (mode: Mode, payload: Payload) => Promise<string>;
}

test.describe('pdf-hash', () => {
  // Built once; the check does not depend on the viewport (desktop project only).
  let bundle = '';
  let node: NodeSide | undefined;
  test.beforeAll(async ({ browserName }, info) => {
    void browserName;
    if (info.project.name !== 'desktop-1280') return;
    node = nodeSide();
    bundle = await browserBundle();
  });

  for (const mode of ['protocol', 'test', 'calibration'] as const) {
    test(`pdf-hash: ${mode} PDF has the same sha256 in the browser and in Node`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== 'desktop-1280', 'viewport-independent: desktop only');
      if (node === undefined) throw new Error('Node side not computed');
      // crypto.subtle needs a secure context: the local web app (localhost), not about:blank.
      await page.goto('/');
      await page.addScriptTag({ content: bundle });
      const inBrowser = await page.evaluate(
        async ([m, p]) =>
          (globalThis as unknown as { psvPdfHash: PdfHashApi }).psvPdfHash.render(m, p),
        [mode, node.payload] as const,
      );
      expect(inBrowser).toMatch(/^[0-9a-f]{64}$/u);
      expect(node.hashes[mode]).toMatch(/^[0-9a-f]{64}$/u);
      expect(inBrowser).toBe(node.hashes[mode]);
    });
  }
});

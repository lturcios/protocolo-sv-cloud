// Rasterizes a one-page PDF to PNG with `pdftoppm -r 150` (docs/12, skill psv-pdf-print).
// The reference PNGs must come from the same poppler as CI (ubuntu 24.04 poppler-utils): when
// pdftoppm is not installed, golden:update can use a Docker container with that poppler.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DOCKER_IMAGE = 'psv-poppler:noble';
const DOCKERFILE =
  'FROM ubuntu:24.04\nRUN apt-get update && apt-get install -y --no-install-recommends poppler-utils && rm -rf /var/lib/apt/lists/*\n';

/** pdftoppm exists on this machine (only "not found" counts as absent). */
export function hasPdftoppm(): boolean {
  return spawnSync('pdftoppm', ['-v'], { stdio: 'ignore' }).error === undefined;
}

export function hasDocker(): boolean {
  const result = spawnSync('docker', ['version', '--format', '{{.Server.Version}}'], {
    stdio: 'ignore',
  });
  return result.error === undefined && result.status === 0;
}

function ensureDockerImage(): void {
  const inspect = spawnSync('docker', ['image', 'inspect', DOCKER_IMAGE], { stdio: 'ignore' });
  if (inspect.status === 0) return;
  const build = spawnSync('docker', ['build', '-t', DOCKER_IMAGE, '-'], {
    input: DOCKERFILE,
    stdio: ['pipe', 'ignore', 'inherit'],
  });
  if (build.status !== 0) throw new Error(`docker build of ${DOCKER_IMAGE} failed`);
}

/** poppler version used to rasterize (for the record next to the goldens). */
export function popplerVersion(useDocker: boolean): string {
  const result = useDocker
    ? spawnSync('docker', ['run', '--rm', DOCKER_IMAGE, 'pdftoppm', '-v'], { encoding: 'utf8' })
    : spawnSync('pdftoppm', ['-v'], { encoding: 'utf8' });
  return `${result.stdout}${result.stderr}`.split('\n')[0]?.trim() ?? 'unknown';
}

/** PNG bytes of the first page of `pdf` at 150 dpi. */
export function rasterize(pdf: Uint8Array, useDocker: boolean): Buffer {
  const dir = mkdtempSync(join(tmpdir(), 'psv-golden-'));
  try {
    writeFileSync(join(dir, 'in.pdf'), pdf);
    const args = ['-r', '150', '-png', '-singlefile'];
    const result = useDocker
      ? (ensureDockerImage(),
        spawnSync(
          'docker',
          [
            'run',
            '--rm',
            '-v',
            `${dir}:/w`,
            DOCKER_IMAGE,
            'pdftoppm',
            ...args,
            '/w/in.pdf',
            '/w/out',
          ],
          { encoding: 'utf8' },
        ))
      : spawnSync('pdftoppm', [...args, join(dir, 'in.pdf'), join(dir, 'out')], {
          encoding: 'utf8',
        });
    if (result.status !== 0) throw new Error(`pdftoppm failed: ${result.stderr}`);
    return readFileSync(join(dir, 'out.png'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

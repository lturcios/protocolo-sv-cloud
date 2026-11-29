// Browser entry for the pdf-hash test (E04-T05): bundled by Vite and injected into the page.
// It renders with @psv/pdf-renderer inside the browser and fingerprints the bytes with the
// browser's own SHA-256 (crypto.subtle), independent of the Node side.
import type { FontId } from '@psv/fonts';
import type { LayoutResult, SheetGeometry } from '@psv/layout-engine';
import { renderCalibration, renderProtocol, renderTest } from '@psv/pdf-renderer';

export type Mode = 'protocol' | 'test' | 'calibration';

export interface Payload {
  readonly layout: LayoutResult;
  readonly sheet: SheetGeometry;
  /** Font bytes in base64, by font id. */
  readonly fonts: Readonly<Record<string, string>>;
  /** Background PNG of the FRENTE side in base64 (test mode). */
  readonly background: string;
}

const fromBase64 = (value: string): Uint8Array =>
  Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function render(mode: Mode, payload: Payload): Promise<string> {
  const fonts = new Map(
    Object.entries(payload.fonts).map(([id, bytes]) => [id, fromBase64(bytes)]),
  );
  const fontBytes = (id: FontId): Uint8Array => {
    const bytes = fonts.get(id);
    if (bytes === undefined) throw new Error(`Font not sent to the page: ${id}`);
    return bytes;
  };
  const base = {
    layout: payload.layout,
    sheet: payload.sheet,
    fonts: fontBytes,
    typography: { family: 'SERIF', sizePt: 12 },
  } as const;
  const bytes =
    mode === 'protocol'
      ? await renderProtocol(base)
      : mode === 'test'
        ? await renderTest({ ...base, background: { FRENTE: fromBase64(payload.background) } })
        : await renderCalibration({ sheet: payload.sheet, fonts: fontBytes });
  return sha256Hex(bytes);
}

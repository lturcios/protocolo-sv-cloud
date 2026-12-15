# @psv/pdf-renderer

Genera los PDF vectoriales de Protocolo SV a partir del `LayoutResult` de `@psv/layout-engine`
(ADR-0002). El renderer no decide cortes de renglón ni posiciones de palabras: dibuja exactamente
lo que dice el motor, en milímetros convertidos a puntos, para que la pantalla coincida con el
papel (ADR-0001).

Corre en Node (worker) y en el navegador (impresión sin conexión): no usa APIs de Node. La misma
entrada da los mismos bytes en los dos entornos (S12, S13): sin fechas reales, sin azar y con las
fuentes incrustadas como subconjunto con nombre fijo. Solo incrusta fuentes Liberation
(ADR-0005), que llegan desde `@psv/fonts`.

## Modos

| Función | Modo | Papel |
| --- | --- | --- |
| `renderProtocol(input)` | Texto y relleno de blancos, sin fondo. | Papel protocolo |
| `renderTest(input)` | Las mismas páginas, con la imagen de la hoja debajo y la marca diagonal `PRUEBA – NO ES PROTOCOLO` encima. | Bond |
| `renderCalibration(input)` | Cuadrícula, cruces de referencia a 15 mm de cada borde, renglones del perfil, regla e instrucciones; una página por cara. | Papel protocolo o bond |
| `renderDocument(input)` | Documentos libres (presupuestos, índice, razones) con encabezado, tablas paginadas y pie "Página n de N". | Carta |
| `renderPatch(input)` | Enmiendas sobre renglones congelados. Por ahora solo el parche vacío; el contenido llega en E09. | Papel protocolo |

Cada modo tiene su función `plan*` (`planProtocol`, `planTest`, `planCalibration`,
`planDocument`), que devuelve las operaciones de dibujo en milímetros sin crear el PDF. Las pruebas
y la vista de hoja pueden usar el plan directamente.

## Ejemplo

```ts
import { FONT_IDS } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node'; // en el navegador: bytes descargados de fontUrl(id)
import { createFontRegistry, createLayoutEngine } from '@psv/layout-engine';
import { renderProtocol, renderTest, solveCalibration, calibrationPoints } from '@psv/pdf-renderer';

const registry = createFontRegistry();
for (const id of FONT_IDS) registry.register(id, loadFontBytes(id));
const layout = createLayoutEngine(registry).layout(layoutInput); // LayoutInput del instrumento

// Protocolo, con la corrección de la impresora de cada cara (FR-PRN-01).
const pdf: Uint8Array = await renderProtocol({
  layout,
  sheet: { widthMm: 216, heightMm: 330 }, // del perfil de hoja
  fonts: loadFontBytes,
  typography: { family: 'SERIF', sizePt: 12 },
  printer: {
    FRENTE: { dxMm: 0.4, dyMm: -0.2, scaleX: 1, scaleY: 0.998 },
    VUELTO: { dxMm: -0.3, dyMm: 0.1, scaleX: 1, scaleY: 1 },
  },
});

// Prueba en bond con la imagen escaneada de la hoja (PNG o JPEG) como fondo.
const prueba = await renderTest({ layout, sheet, fonts: loadFontBytes, typography, background: { FRENTE: png } });

// Calibración: con lo que midió el usuario en las dos cruces, calcula la corrección.
const { p1, p2 } = calibrationPoints(sheet);
const { offsets, stepped, warnings } = solveCalibration(p1, p2, { dxMm: 0.6, dyMm: -0.4 }, { dxMm: 0.9, dyMm: -0.1 });
// `stepped` va redondeado a los pasos de FR-PRN-01 (0.1 mm, 0.001) para guardarlo en el perfil;
// `warnings` avisa cuando un valor se limitó a los rangos (±10 mm, 0.950–1.050).
```

## API pública

| Export | Qué es |
| --- | --- |
| `renderProtocol`, `renderTest`, `renderCalibration`, `renderDocument`, `renderPatch` | Generan el PDF (`Promise<Uint8Array>`) de cada modo. |
| `planProtocol`, `planTest`, `planCalibration`, `planDocument` | El plan de dibujo en mm (`ProtocolPlan`: páginas con `DrawOp` de texto, línea o imagen). |
| `drawPlan` | Dibuja un plan en un `PDFDocument` de pdf-lib, con la corrección de impresora por cara. |
| `solveCalibration`, `calibrationPoints`, `applyOffsets`, `pageMatrix`, `IDENTITY_OFFSETS` | Calibración de impresora: corrección a partir de dos cruces, posición de las cruces y matriz que se aplica a cada página. |
| `mmToPt`, `ptToMm`, `pdfPoint`, `PT_PER_MM` | Unidades: el motor mide en mm desde la esquina superior izquierda; el PDF, en puntos desde la inferior izquierda. |
| `LETTER`, `DOCUMENT_MARGIN_MM`, `TEST_MARK`, `CALIBRATION_INSTRUCTIONS` | Constantes de los modos. |
| `createFontKit`, `embedPdfFont`, `wordOps`, `assertImage` | Piezas internas expuestas para las pruebas y para E09. |
| `RENDERER_VERSION` | Versión del renderer escrita en el campo `Creator` del PDF. |

Tipos principales: `ProtocolInput`, `TestInput`, `CalibrationInput`, `DocumentInput`,
`PatchInput`, `PrinterProfile`, `PrinterOffsets`, `CalibrationResult`, `PageSize`, `DrawOp`.

## Reglas que el código respeta

- La hoja (`sheet`) debe ser la misma que usó el motor para el `LayoutResult`; las coordenadas Y
  se invierten con su altura.
- Una imagen se incrusta una sola vez, identificada por el sha256 de su contenido: el mismo fondo
  en dos caras da los mismos bytes aunque llegue en dos copias.
- Los valores del perfil de hoja provisional (`fixtures/sheet-profiles/protocolo-sv-default.json`,
  `verified: false`) no están escritos en el código: siempre llegan por `sheet`.

## Cómo probar

```bash
pnpm --filter @psv/pdf-renderer test         # unitarias, propiedades y pdftotext (cobertura ≥ 85 %)
pnpm --filter @psv/pdf-renderer test:golden  # golden PDF: rasteriza a 150 dpi y compara con test/golden/png
```

- Las pruebas con `pdftotext` se omiten si no está instalado. Comparan sin depender de los
  espacios, porque Xpdf y poppler extraen el texto girado de forma distinta.
- El golden necesita `pdftoppm` (poppler). Sin él, los casos se omiten con un mensaje en local y
  **fallan en la CI** (`CI=true`). Para comparar en local sin poppler, con Docker:
  `PSV_GOLDEN_DOCKER=1 pnpm --filter @psv/pdf-renderer test:golden`.
- Para regenerar las imágenes de referencia después de un cambio intencional:
  `CONFIRM_GOLDEN=1 pnpm --filter @psv/pdf-renderer golden:update` (usa Docker si falta
  `pdftoppm`). Revisa el diff de los PNG y explica el cambio en el Log de la tarea.
- La igualdad entre Node y el navegador se prueba con Playwright: `pnpm -w e2e -- --grep pdf-hash`.

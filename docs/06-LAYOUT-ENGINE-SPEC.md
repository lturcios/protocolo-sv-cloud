# 06 — Especificación del motor de maquetación (`@psv/layout-engine`)

Versión de la spec: 1.0 · Versión inicial del motor: `ENGINE_VERSION = "1.0.0"`

Este es el componente más crítico. Cualquier cambio de comportamiento observable incrementa `ENGINE_VERSION` (semver: patch = corrección sin cambio de salida en golden; minor = cambio de salida compatible con nuevos parámetros opcionales; major = cambia salida con parámetros existentes) y regenera golden files con aprobación explícita.

## 1. Responsabilidad

Dado un documento resuelto, la geometría de la hoja, la tipografía, la posición de inicio y el estado de las hojas del libro, devolver la lista exacta de renglones (texto, estilos, coordenadas en mm) y la posición final. Sin DOM, sin Node, sin E/S.

## 2. API pública

```ts
export const ENGINE_VERSION: string;

export function createLayoutEngine(fonts: FontRegistry): LayoutEngine;

export interface LayoutEngine {
  layout(input: LayoutInput): LayoutResult;
  layoutPatch(input: PatchInput): PatchResult;   // enmiendas (E09)
  measure(text: string, style: TextStyle): number; // ancho en mm (útil para pruebas y UI)
}

export interface FontRegistry {
  // Bytes de las fuentes de @psv/fonts; el motor crea instancias fontkit internamente.
  register(fontId: FontId, bytes: Uint8Array): void;
}

export type FontId =
  | 'liberation-mono' | 'liberation-mono-bold' | 'liberation-mono-italic' | 'liberation-mono-bolditalic'
  | 'liberation-serif' | 'liberation-serif-bold' | 'liberation-serif-italic' | 'liberation-serif-bolditalic'
  | 'liberation-sans' | 'liberation-sans-bold' | 'liberation-sans-italic' | 'liberation-sans-bolditalic';

export interface LayoutInput {
  doc: ResolvedDoc;                 // ver §3
  sheet: SheetGeometry;             // ver §4
  typography: Typography;           // ver §5
  start: Position;                  // folio, side, line (1-based)
  book: { firstFolio: number; lastFolio: number; voidFolios: number[] };
  reservedTail?: number;            // renglones a reservar al final para firmas (solo para advertencia)
}

export interface Position { folio: number; side: 'FRENTE' | 'VUELTO'; line: number; }

export interface LayoutResult {
  engineVersion: string;
  inputHash: string;                // sha256 del JSON canónico de LayoutInput
  lines: LaidOutLine[];
  end: Position | null;             // último renglón usado (null si el documento está vacío, E03-T09)
  next: Position;                   // siguiente renglón libre
  sidesUsed: Array<{ folio: number; side: 'FRENTE' | 'VUELTO' }>;
  warnings: LayoutWarning[];
  outputHash: string;               // sha256 del JSON canónico de lines+end+next
}

export interface LaidOutLine {
  seq: number;                      // 0..n-1 dentro del resultado
  folio: number; side: 'FRENTE' | 'VUELTO'; lineNo: number;
  yMm: number;                      // línea base, desde el borde superior de la hoja
  xStartMm: number; xEndMm: number; // área útil
  words: LaidOutWord[];             // palabras con x absoluta
  filler?: { fromMm: number; toMm: number; kind: 'DASHES' | 'LINE' };
  leadingFiller?: { fromMm: number; toMm: number; kind: 'DASHES' | 'LINE' }; // solo CENTER: relleno simétrico a la izquierda (§6.7, E03-T07)
  justified: boolean;
  paragraphIndex: number;
  isParagraphEnd: boolean;
  src: { from: number; to: number }; // offsets en el texto plano normalizado del ResolvedDoc
  plainText: string;                // texto del renglón (palabras unidas por un espacio)
  virtual?: true;                   // solo en renglones más allá del final del libro (§6.5)
}

export interface LaidOutWord {
  text: string;
  xMm: number;
  widthMm: number;
  style: TextStyle;                 // fontId, sizePt, underline
  segments?: Array<{ text: string; xMm: number; style: TextStyle }>; // palabra con estilos mixtos
  hyphenated?: boolean;             // corte forzado
}

export type LayoutWarning =
  | { code: 'WORD_TOO_LONG'; word: string; at: Position }
  | { code: 'BOOK_OUT_OF_SHEETS'; neededLines: number }
  | { code: 'INVADES_RESERVED_TAIL'; at: Position }
  | { code: 'UNKNOWN_GLYPH'; char: string; at: Position }
  | { code: 'EMPTY_DOCUMENT' };
```

Huellas (E03-T01, exportadas también para la API y ADR-0006): `canonicalJson(value)` y `sha256Hex(texto | bytes)`, síncronas y puras.
- `canonicalJson`: claves ordenadas por unidades UTF-16 (sin depender del idioma), arrays en su orden, sin espacios; las cadenas se escriben como en `JSON.stringify`; las propiedades con valor `undefined` se omiten.
- Números: redondeados con `round4` (la misma regla de §5, no `toFixed`, para que una coordenada ya redondeada no cambie), sin ceros finales, `-0` → `0`. Los enteros se conservan exactos.
- Solo acepta datos JSON. `NaN`/`Infinity` → `RangeError`. Fechas, `Map`, arrays tipados, funciones, `bigint`, `undefined` dentro de arrays o ciclos → `TypeError`: descartarlos en silencio cambiaría la huella sin que nadie lo note. Los mensajes nombran el tipo, nunca el valor (datos personales, docs/11).
- `sha256Hex` codifica las cadenas en UTF-8 por sí misma (un sustituto suelto → U+FFFD, igual que `TextEncoder`), así que la huella no depende de Node ni del navegador.

Aclaraciones (E03-T09, `createLayoutEngine`):
- `layoutPatch` llega en E09; hasta entonces `LayoutEngine` expone `layout` y `measure`.
- Cada renglón se corta con el ancho útil de su propia cara (FRENTE y VUELTO tienen márgenes distintos): el flujo de §6.5 se calcula bajo demanda mientras se corta.
- La alineación de un párrafo es `paragraph.align ?? typography.align`; `CENTER` solo viene del párrafo.
- `sizePt` fuera de 8–16 o que no sea múltiplo de 0.5 → `RangeError` (FR-LAY-07). `paragraphMode: 'NEW_LINE'` → error hasta resolver OQ-027.
- Documento vacío = texto plano normalizado vacío (sin párrafos o un solo párrafo sin texto): `EMPTY_DOCUMENT` como única advertencia, `lines: []`, `end: null`, `next = start`.
- `reservedTail` (DR-020): son los últimos N renglones utilizables del libro; si un renglón del texto cae ahí (o en un folio virtual), no quedan N renglones para las firmas y se emite `INVADES_RESERVED_TAIL` en el primero.
- Orden fijo de advertencias: por renglón, `WORD_TOO_LONG` y `UNKNOWN_GLYPH` (una vez por carácter, en su primer renglón); luego `INVADES_RESERVED_TAIL`; luego `BOOK_OUT_OF_SHEETS`.
- `inputHash` = sha256 de `canonicalJson(input)`; `outputHash` = sha256 de `canonicalJson({ lines, end, next })`.
- Como `canonicalJson` redondea a 4 decimales, el motor usa la geometría (`SheetGeometry`) y los números de `Typography` redondeados igual: el mismo `inputHash` siempre da la misma salida (E03-T13, layout-qa A4).
- `reservedTail` llega de `ProtocolBook.reservedSignatureLines` (DR-020); el motor solo avisa y no cuenta hojas que se puedan agregar a un libro en formación (DR-004).

## 3. Documento de entrada (`ResolvedDoc`)

Subconjunto de ProseMirror ya sin variables ni condicionales (los resuelve `@psv/domain`):

```ts
interface ResolvedDoc { paragraphs: Paragraph[] }
interface Paragraph { align?: 'JUSTIFY' | 'LEFT' | 'CENTER'; runs: Run[] }
type Run =
  | { kind: 'text'; text: string; bold?: boolean; italic?: boolean; underline?: boolean; upper?: boolean }
  | { kind: 'break' };               // salto de renglón forzado (Shift+Enter)
```

Normalización previa (determinista, en este orden):
1. Unicode NFC.
2. Tabuladores y espacios no separables ` ` → espacio simple (se conserva ` ` solo si `typography.keepNbsp=true`).
3. Secuencias de espacios → un espacio. Espacios al inicio y final del párrafo se eliminan.
4. `upper: true` → `toLocaleUpperCase('es-SV')`.
5. Comillas tipográficas y guiones se conservan tal cual (no se sustituyen).

El texto plano normalizado del documento = párrafos unidos por `\n`. Los offsets `src` se refieren a ese texto.

Aclaraciones (E01-T06, implementadas en `@psv/domain`: `pmToResolvedDoc`, `normalizeDoc`, `toPlainText`, `mapPlainToPm`, `mapPmToPlain`):
- Un salto forzado (`{ kind: 'break' }`) se representa en el texto plano con U+2028 (LINE SEPARATOR, `LINE_BREAK_CHAR`): ocupa un carácter, nunca se colapsa y no se confunde con el separador de párrafos `\n`. Los espacios junto a un salto se eliminan, igual que en los bordes del párrafo.
- Paso 2: además de tabuladores, `\n`, `\r`, `\v`, `\f`, U+2028 y U+2029 dentro de un texto se tratan como espacio. Los espacios no separables son U+00A0, U+202F y U+2007; con `keepNbsp=true` se conservan tal cual y no se colapsan ni recortan.
- Paso 3: de una secuencia de espacios sobrevive el primero, con el estilo de su run (la palabra anterior). Los runs que quedan vacíos se eliminan.
- Paso 1: NFC se aplica por grupo (carácter base + marcas combinantes) para conservar la posición de origen de cada carácter.
- Si el paso 4 expande un carácter (ß → SS), un offset dentro de la expansión se redondea a la posición del carácter de origen.

## 4. Geometría de la hoja (`SheetGeometry`)

```ts
interface SheetGeometry {
  widthMm: number; heightMm: number;
  sides: { FRENTE: SideGeometry; VUELTO: SideGeometry };
}
interface SideGeometry {
  lineCount: number;          // renglones utilizables
  firstBaselineMm: number;    // Y de la línea base del renglón 1, desde el borde superior
  linePitchMm: number;        // distancia entre líneas base
  marginLeftMm: number;       // X donde empieza el texto
  marginRightMm: number;      // distancia desde el borde derecho donde termina el texto
  // Opcional: pitch variable si el papel no es uniforme
  baselinesMm?: number[];     // si existe, sustituye firstBaseline + pitch (longitud = lineCount)
}
```

`yMm(line) = baselinesMm?.[line-1] ?? firstBaselineMm + (line-1) * linePitchMm`
`usableWidthMm = widthMm - marginLeftMm - marginRightMm`

Los valores del perfil por defecto son provisionales hasta la medición HUMANO E00-T10 y su incorporación en E06-T01 (ver `fixtures/sheet-profiles/`).

## 5. Tipografía

```ts
interface Typography {
  family: 'MONO' | 'SERIF' | 'SANS';
  sizePt: number;              // 8..16, paso 0.5
  align: 'JUSTIFY' | 'LEFT';   // por defecto JUSTIFY
  blankFill: 'DASHES' | 'LINE' | 'NONE'; // por defecto DASHES (DR-040)
  fillerMinMm: number;         // espacio mínimo para dibujar relleno (por defecto 3 mm)
  dashChar: '-';               // carácter de relleno
  minWordGapRatio: number;     // fracción mínima del ancho del espacio (por defecto 1.0: no se comprime)
  maxWordGapRatio: number;     // si el espacio por hueco supera esto × espacio normal, el renglón se alinea a la izquierda y se rellena (por defecto 3.0)
  hyphenation: 'NONE' | 'FORCED_ONLY'; // por defecto FORCED_ONLY (solo palabras más largas que el renglón)
  paragraphMode: 'CONTINUOUS' | 'NEW_LINE'; // CONTINUOUS: un párrafo nuevo empieza en renglón nuevo sin renglón en blanco (por defecto)
  keepNbsp?: boolean;
}
```

Conversión: `1 pt = 25.4/72 mm = 0.352777… mm`. Anchos de glifo: `advanceWidth / unitsPerEm * sizePt * 0.3527777778`. **Sin kerning ni ligaduras** (features fontkit desactivadas: `liga`, `kern`, `calt` = false) para garantizar igualdad entre medición, SVG y PDF.

Aclaraciones de medición (E03-T03, `createFontRegistry`, `createMeasurer`):
- El ancho de una palabra es la suma de `glyphForCodePoint(cp).advanceWidth` de cada punto de código, sin pasar por `font.layout()`: al no haber *shaping* no hay kerning ni ligaduras, lo mismo que pedir `liga`/`kern`/`calt` = false. El PDF y la vista de hoja deben ubicar cada glifo con estos mismos anchos.
- `PT_TO_MM = 25.4 / 72` (el valor exacto que redondea 0.3527777778).
- Las Liberation 2.1.5 tienen `unitsPerEm = 2048`. Liberation Mono avanza 1229 unidades por glifo (1229/2048 em, no 600/1000): a 12 pt son 2.540413 mm.
- Un carácter sin glifo en la fuente se mide con el ancho de `?` y se informa en `unknownChars` (para la advertencia `UNKNOWN_GLYPH`); fontkit devolvería el ancho de `.notdef`, que no coincide con nada visible.

Redondeo: todas las coordenadas de salida se redondean a 4 decimales con `Math.round(x * 1e4) / 1e4`. La medición interna usa unidades de fuente enteras sumadas y se convierte al final para evitar acumulación de error.

## 6. Algoritmo

### 6.1 Tokenización
Cada párrafo se convierte en una secuencia de *palabras* separadas por espacios. Una palabra puede tener varios segmentos de estilo (p. ej. `**Juan**ito`). Los `break` cierran el renglón actual sin justificarlo.

Aclaraciones (E03-T04, `tokenizeDoc`):
- Primero aplica `normalizeDoc` de `@psv/domain` (idempotente), así que `TokenizedDoc.text` es igual a `toPlainText(doc).text` y los offsets `[from, to)` de palabras, segmentos y `break`s apuntan a ese texto.
- Tras normalizar, el separador es el espacio `U+0020`, salvo un espacio seguido de una marca combinante: `@psv/domain` lo conserva como carácter (grupo base + marca, nunca colapsado ni recortado), así que pertenece a la palabra (corrección layout-qa B1, E03-T13). Un espacio no separable conservado con `keepNbsp` queda dentro de la palabra.
- Los runs contiguos con el mismo estilo (negrita, cursiva, subrayado) forman un solo segmento; `upper` ya viene aplicado al texto.
- El espacio entre dos palabras toma el estilo del último segmento de la palabra anterior (`spaceStyleAfter`), aunque en el documento el carácter de espacio pertenezca al run siguiente.

### 6.2 Cortes de renglón (first-fit / greedy)
Para cada palabra: si `anchoActual + espacio + anchoPalabra ≤ usableWidth` se agrega; si no, se cierra el renglón y la palabra pasa al siguiente. Si la palabra sola excede `usableWidth`: con `FORCED_ONLY` se corta por caracteres dejando un guion `-` al final del fragmento (el guion cuenta en el ancho) y se emite `WORD_TOO_LONG`; con `NONE` se coloca igualmente y se emite la advertencia (desborda).

Aclaraciones (E03-T05, `breakParagraph`):
- Se compara en unidades de fuente enteras: palabras y espacios son sumas de avances enteros, y el ancho útil se convierte a unidades una sola vez (`usableWidthMm × unitsPerEm / (sizePt × PT_TO_MM)`, tolerancia 1e-6 unidades). Por eso todas las fuentes de una familia deben tener el mismo `unitsPerEm` (las Liberation: 2048); si no, error.
- El límite es inclusivo: un renglón exactamente lleno se acepta.
- Corte forzado: el fragmento lleva tantos caracteres como quepan junto con su `-` (medido con el estilo del último carácter), y al menos uno, para avanzar siempre. Si queda un solo carácter (grupo) que no cabe, se coloca sin guion y desborda; solo pasa con un ancho útil menor que un carácter (E03-T13). Nunca separa un par sustituto ni un carácter de sus marcas combinantes. El resto sigue en el renglón siguiente y, si cabe, las palabras siguientes continúan detrás. La advertencia `WORD_TOO_LONG` lleva la palabra completa y el índice del renglón donde empieza; `layout()` lo convierte en posición.
- Cada `break` cierra el renglón actual aunque esté vacío, así que dos `break` seguidos dejan un renglón vacío, y un `break` al final del párrafo deja un último renglón vacío. Un párrafo vacío produce un renglón.

> Decisión: greedy y no Knuth-Plass, porque los notarios esperan el comportamiento de Word/máquina de escribir y porque es más fácil de predecir y depurar. Revisable por ADR.

### 6.3 Justificación
Para renglones que no son el último del párrafo ni terminan en `break` y con `align = JUSTIFY`:
`extra = usableWidth - (sumaAnchosPalabras + huecos * anchoEspacio)`; `gap = anchoEspacio + extra / huecos`.
Si `gap > maxWordGapRatio * anchoEspacio` (renglón con muy pocas palabras), el renglón se alinea a la izquierda y se aplica relleno. Renglón de una sola palabra: izquierda + relleno.
Las posiciones `xMm` de cada palabra se calculan acumulando; la última palabra justificada termina exactamente en `xEnd` (se ajusta el error de redondeo en el último hueco).

Aclaraciones (E03-T06, `positionLine`):
- Cada hueco tiene su propio espacio natural (el estilo de la palabra anterior); el sobrante se reparte por igual: `gap_i = espacio_i + extra / huecos`. El umbral se aplica hueco por hueco: si alguno supera `maxWordGapRatio × espacio_i`, el renglón va a la izquierda.
- Se justifica solo un renglón cerrado por ajuste (`WRAP`) con al menos dos palabras y `extra ≥ 0`. El último del párrafo, el que termina en `break`, el de una sola palabra (incluido un fragmento de corte forzado) y el que desborda con `NONE` van a la izquierda, marcados `fillable` para §6.4.
- `xMm_i = xStart + ancho natural previo (unidades → mm una vez) + i × extra / huecos`, calculado desde el inicio sin acumular redondeo. La última palabra justificada usa `round4(xEnd) − round4(ancho)`, así que su fin coincide con `xEnd` en los valores redondeados.
- `minWordGapRatio` no interviene: el corte greedy nunca deja un renglón más ancho que el útil, así que nunca hace falta comprimir.
- `LaidOutWord.style` es el del primer segmento; `segments` aparece solo en palabras con estilos mixtos (cada uno con su `xMm`); `hyphenated` solo en fragmentos de corte forzado; `underline` solo cuando es verdadero.

### 6.4 Relleno de blancos (DR-040)
Para renglones no justificados (último del párrafo, `break`, alineación izquierda) con espacio restante ≥ `fillerMinMm`:
- `DASHES`: `filler = {fromMm: finUltimaPalabra + anchoEspacio, toMm: xEnd}`; el renderer dibuja tantos `-` como quepan completos, alineados a la derecha.
- `LINE`: una línea recta a la altura de la línea base − 0.25 × tamaño.
- `NONE`: sin relleno.

Aclaraciones (E03-T07, `positionLine` con `blankFill` y `fillerMinMm`):
- El espacio que separa el texto del relleno se mide en el estilo de la última palabra (el mismo criterio de §6.1). Un renglón vacío se rellena desde `xStart` hasta `xEnd`.
- "Espacio restante" es la longitud del relleno (`toMm − fromMm`), ya descontado ese espacio; si es menor que `fillerMinMm`, no hay relleno. Exactamente igual al mínimo sí se rellena (con tolerancia de 1e-9 mm por la coma flotante, E03-T13). El valor por defecto de 3 mm es provisional (OQ-002).
- Los renglones justificados nunca llevan relleno; todos los demás (`fillable`) pueden llevarlo.

### 6.5 Avance de posición
`nextPosition(pos)`: si `line < lineCount(side)` → `line+1`; si `side = FRENTE` → `VUELTO` renglón 1 del mismo folio; si `VUELTO` → siguiente folio no inutilizado, `FRENTE` renglón 1. Si se supera `lastFolio`: advertencia `BOOK_OUT_OF_SHEETS` con los renglones faltantes; los renglones restantes se devuelven con `folio = lastFolio + k` marcados como virtuales (`virtual: true`) para que la UI muestre hojas faltantes.

Aclaraciones (E03-T08, `placeLines`):
- Las posiciones reales salen de `nextPosition` de `@psv/domain` (salta folios inutilizados). Cuando devuelve `null`, el flujo sigue en folios virtuales desde `lastFolio + 1` FRENTE renglón 1, con los mismos renglones por cara y sin inutilizados, aunque los últimos folios reales estén inutilizados.
- `BOOK_OUT_OF_SHEETS.neededLines` = renglones colocados en folios virtuales. Si el texto termina justo en el último renglón del libro, no hay advertencia, pero `next` ya es virtual (`nextIsVirtual`).
- `sidesUsed` lista solo caras reales (las virtuales no se pueden imprimir). La numeración `lastFolio + k` es interna: ningún documento define cómo se numeran las hojas agregadas (DR-004), así que la interfaz (E04, E06) debe mostrarlas como "hojas faltantes: N renglones", no como un folio.
- `start` debe ser un renglón utilizable del libro (fuera del libro o en un folio inutilizado → `RangeError`).
- `yMm` y los límites X se redondean a 4 decimales como toda coordenada (§5); con `baselinesMm` se usa el valor dado, cuya longitud debe ser `lineCount`.

### 6.6 Párrafos
`CONTINUOUS`: cada párrafo inicia en el renglón siguiente al último del párrafo anterior. No se dejan renglones en blanco salvo `break` vacío explícito (un párrafo vacío produce un renglón con relleno).

### 6.7 Alineación CENTER
Solo para títulos: el renglón se centra; con `blankFill` se rellena a ambos lados de forma simétrica (DR-041, OQ-002).

Aclaraciones (E03-T07): las palabras empiezan en `xStart + (ancho útil − ancho natural) / 2` con espacios naturales (si el renglón no cabe, empieza en `xStart`). Con relleno, `leadingFiller` va de `xStart` hasta un espacio antes del texto, y `filler` es su espejo: empieza en `xStart + xEnd − leadingFiller.toMm`, así que las dos longitudes coinciden (diferencia ≤ 1e-4 mm por redondeo). Ambos usan el espacio de la última palabra, y si alguno queda por debajo de `fillerMinMm` no se dibuja ninguno. Un renglón vacío centrado se rellena como cualquier renglón vacío.

## 7. Invariantes (se prueban con fast-check)

1. **Conservación de texto**: la concatenación de `plainText` de todos los renglones, uniendo renglones del mismo párrafo con un espacio, o con U+2028 cuando el renglón termina en un salto forzado (y quitando guiones de corte forzado), es igual al texto normalizado del párrafo. Un renglón que termina en un fragmento de corte forzado se une al siguiente sin espacio, porque la palabra continúa (aclaración E03-T05).
2. **Ancho**: para todo renglón, `max(word.xMm + word.widthMm) ≤ xEndMm + 1e-3` (salvo `WORD_TOO_LONG` con `NONE`).
3. **Orden**: las palabras de un renglón tienen `xMm` estrictamente creciente sin solaparse.
4. **Continuidad**: posiciones consecutivas de `lines` cumplen `nextPosition(prev) == current`.
5. **Determinismo**: `layout(x)` serializado canónicamente es idéntico en dos ejecuciones y entre Node y navegador.
6. **Monotonía**: agregar texto al final nunca cambia los renglones anteriores (salvo el último renglón del último párrafo).
7. **Justificación**: en renglones justificados, la última palabra termina en `xEndMm ± 1e-4`.
8. **Sin hojas inutilizadas**: ningún renglón cae en un folio de `voidFolios`.

## 8. Modo parche (`layoutPatch`, E09)

```ts
interface PatchInput {
  frozenLines: LaidOutLine[];       // renglones congelados de la cara
  typography: Typography;
  amendments: Array<
    | { type: 'ENTRELINEADO'; afterLine: number; anchorXMm: number; text: string }
    | { type: 'TESTADO'; lineNo: number; srcFrom: number; srcTo: number }
    | { type: 'ENMENDADO'; lineNo: number; srcFrom: number; srcTo: number; newText: string }
  >;
  interlineScale: number;           // por defecto 0.8
}
interface PatchResult { items: PatchItem[]; warnings: LayoutWarning[] }
type PatchItem =
  | { kind: 'TEXT'; text: string; xMm: number; yMm: number; style: TextStyle }
  | { kind: 'STRIKE'; x1Mm: number; x2Mm: number; yMm: number; thicknessMm: number };
```
- ENTRELINEADO: `yMm = (y(afterLine) + y(afterLine+1)) / 2 - (tamañoReducido en mm)/3`; texto con tamaño `sizePt * interlineScale`; si no cabe en el ancho a partir de `anchorXMm`, se desplaza a la izquierda; si no cabe en el renglón completo → advertencia.
- TESTADO: raya a la altura `y - 0.3 × sizeMm`, desde el inicio de la primera palabra afectada hasta el final de la última.
- ENMENDADO: comportamiento según DR-050 (pendiente OQ-003). Implementación inicial: igual que ENTRELINEADO con el texto corregido + TESTADO del original, configurable.

## 9. Rendimiento

- Caché de anchos por (fontId, sizePt, palabra) con LRU de 20k entradas. Implementado (E03-T03) por (fontId, palabra) en unidades de fuente: el tamaño solo multiplica al convertir a mm, así que la misma entrada sirve para todos los tamaños con el mismo resultado.
- Objetivo NFR-PERF-01: 720 renglones ≤ 150 ms. Benchmark en `packages/layout-engine/bench/`.

Aclaraciones (E03-T12):
- `pnpm --filter @psv/layout-engine bench`: 720 renglones exactos (30 caras de 24 del perfil por defecto, SERIF 12, justificado, una palabra en negrita cada 17), 30 corridas en caliente tras una en frío; reporta mediana, mínimo y p90, y falla si la mediana pasa de 150 ms. No forma parte de `verify` (depende de la máquina).
- La caché de anchos es una LRU aproximada de dos generaciones (recientes y anteriores): un acierto en recientes no reordena nada. No puede cambiar la salida, porque solo evita volver a medir.
- `inputHash` y `outputHash` se calculan con `canonicalSha256Hex`: el mismo serializador que `canonicalJson`, alimentando un SHA-256 incremental, sin construir el texto completo.

## 10. Golden files

- `packages/layout-engine/test/golden/cases/*.input.json` → `*.output.json`.
- Casos mínimos: párrafo corto, párrafo largo justificado, cambio de cara, cambio de folio, folio inutilizado intermedio, negritas mixtas dentro de palabra, palabra larguísima, `break`, párrafo vacío, centro, tres familias × tres tamaños, inicio en renglón 18 del vuelto, libro sin hojas suficientes, texto con tildes/ñ/¿¡«», mayúsculas forzadas.
- Script `pnpm --filter @psv/layout-engine golden:update` solo con aprobación (registra en el ODD por qué cambió).

Aclaraciones (E03-T11):
- Cada `*.input.json` trae solo lo que difiere de los valores por defecto (tipografía de §5, inicio en el folio 1 FRENTE renglón 1, libro de los folios 1 a 25 sin inutilizados); la geometría sale de `fixtures/sheet-profiles/protocolo-sv-default.json`. Cuando ese perfil se reemplace con la medición real (E00-T10, E06-T01), todos los golden cambian y se regeneran con aprobación.
- `*.output.json` es el JSON canónico del `LayoutResult` completo con sangría, para leer el diff; la prueba compara `canonicalJson`. Prettier no los toca (`.prettierignore`).
- `test:golden` solo compara y forma parte de `pnpm -w verify` y de la CI; en CI una salida que falta es un error. `golden:update` exige `CONFIRM_GOLDEN=1` (`scripts/confirm-golden.mjs`) y reescribe con Vitest `-u`.
- Los 15 casos mínimos están; "tres familias × tres tamaños" son 9 archivos (`11-<familia>-<tamaño>`), 23 casos en total.

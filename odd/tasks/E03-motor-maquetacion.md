# E03 · Motor de maquetación (`@psv/layout-engine`, `@psv/fonts`)

Documento ODD (Gentle-AI). Ruta: `odd/tasks/E03-motor-maquetacion.md` · Espejo Engram: `odd/E03-motor-maquetacion/tasks`
Rama: `feat/E03-layout-engine` (desde `main` e04f129) · Ficha: `backlog/epics/E03-motor-maquetacion.md` · Runner de pruebas: Vitest + fast-check vía `pnpm --filter @psv/layout-engine test`

## Specs

- S1 [E03-T01] `sha256Hex('abc')` = `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`.
- S2 [E03-T01] `canonicalJson({b:1,a:[2,1]})` = `{"a":[2,1],"b":1}`.
- S3 [E03-T01] `canonicalJson({x: 1.23456})` = `{"x":1.2346}`.
- S4 [E03-T01] El paquete no importa nada de Node ni DOM (lint pasa).
- S5 [E03-T01] DoD específica: cobertura ≥ 95%.
- S6 [E03-T02] Existen 12 archivos `.ttf` con licencia OFL incluida.
- S7 [E03-T02] La prueba de manifiesto pasa (sha256 coincide).
- S8 [E03-T02] `loadFontBytes('liberation-mono')` devuelve `Uint8Array` no vacío en Node.
- S9 [E03-T02] DoD específica: registrar versión de las fuentes en el manifiesto y en Engram (`architecture/fonts`).
- S10 [E03-T03] En Liberation Mono 12 pt, `measure('A')` = `measure('i')` = 600/1000 em → 2.54 mm (±1e-4) (verificar unitsPerEm real del archivo y ajustar el esperado en la prueba según el archivo; documentar).
- S11 [E03-T03] `measure('ab') = measure('a') + measure('b')` para las tres familias (sin kerning).
- S12 [E03-T03] Caché: segunda medición de la misma palabra no llama a fontkit (espía).
- S13 [E03-T04] `[{text:'Juan', bold}, {text:'ito '}, {text:'Pérez'}]` → palabras `Juanito` (2 segmentos) y `Pérez`.
- S14 [E03-T04] Offsets: concatenar las palabras con espacios reproduce el texto plano normalizado y cada palabra conoce su `[from,to)`.
- S15 [E03-T04] Un `break` produce un marcador que obliga a terminar renglón.
- S16 [E03-T05] Con ancho útil de exactamente N caracteres monoespaciados, un texto de 2N+1 caracteres sin espacios en palabras de 5 letras produce el número esperado de renglones (caso calculado en la prueba).
- S17 [E03-T05] Una palabra más larga que el renglón se divide con `-` y emite `WORD_TOO_LONG`.
- S18 [E03-T05] Invariante de ancho (§7.2) en propiedad con 500 casos.
- S19 [E03-T06] En renglones justificados la última palabra termina en `xEndMm ± 1e-4` (§7.7).
- S20 [E03-T06] Último renglón de párrafo y renglones con `break` no se justifican.
- S21 [E03-T06] Renglón cuyo hueco excede `maxWordGapRatio` queda alineado a la izquierda y marcado para relleno.
- S22 [E03-T06] `align: LEFT` desactiva la justificación.

## Tasks

- [x] E03-T01 · S1–S5 · ruta: packages/layout-engine · inline · commit: a53d67a
- [x] E03-T02 · S6–S9 · ruta: packages/fonts · inline · commit: c7cd050
- [x] E03-T03 · S10–S12 · ruta: packages/layout-engine · inline · commit: 4980f74
- [x] E03-T04 · S13–S15 · ruta: packages/layout-engine · inline · commit: 01f00a5
- [x] E03-T05 · S16–S18 · ruta: packages/layout-engine · inline · commit: f5d10bf
- [x] E03-T06 · S19–S22 · ruta: packages/layout-engine · inline · commit: 165b477

## Log

- L1 Objetivo de la épica: implementar el motor determinista que convierte un documento en renglones exactos de papel protocolo, según `docs/06-LAYOUT-ENGINE-SPEC.md`. Es el corazón del producto: calidad por encima de velocidad. Requisitos: FR-LAY-01..08, NFR-PERF-01, NFR-FID-02, ADR-0001, ADR-0005 · Revisión obligatoria: subagente `layout-qa` al cerrar.
- L2 2026-11-28 E03-T01 tarea original: "Andamiaje del paquete, JSON canónico y sha256 puro. Objetivo: paquete con estructura de la skill, `ENGINE_VERSION = "1.0.0"`, `canonicalJson()` y `sha256Hex()` síncrono puro. Pasos sugeridos: 1. `canonicalJson`: claves ordenadas, sin espacios, números con `toFixed(4)` normalizado (sin ceros finales; `-0` → `0`), arrays en orden. 2. sha256 puro con vectores de prueba NIST ("", "abc", mensaje de 1 MB)."
- L3 2026-11-28 E03-T01 decisiones: números con `round4` (`Math.round(x * 1e4) / 1e4`, spec §5) en lugar del `toFixed(4)` de los pasos sugeridos, para que una coordenada ya redondeada por el motor no cambie al serializarla; ambos dan `1.2346` en S3. `canonicalJson` rechaza lo que no es JSON (TypeError/RangeError) en vez de descartarlo en silencio, y sus errores no repiten valores. UTF-8 propio porque `TextEncoder` no existe en el `lib` ES2022 del paquete (sin DOM ni tipos de Node). Semilla de fast-check por `inject('fcSeed')`: el preset de Vitest la provee desde `FC_SEED`, porque `process` está prohibido en el paquete. Los literales 15 y 25 del estándar SHA-256 llevan `// not-legal:`; `0x0f` se cambió por `% 16`.
- L4 2026-11-28 E03-T01 RED: `pnpm --filter @psv/layout-engine test` con `index.ts` vacío → 43 failed (canonicalJson/sha256Hex no existen, ENGINE_VERSION undefined).
- L5 2026-11-28 E03-T01 GREEN: 52 passed (vectores NIST "", "abc", 448 y 896 bits, un millón de "a"; bordes de relleno 55/56/63/64/65/119/120 bytes; UTF-8 de 1–4 bytes y sustituto suelto; propiedades con 500 casos). Cobertura de líneas 100 %. `FC_SEED=7` → 52 passed; `FC_SEED=abc` → error claro del preset.
- L6 2026-11-28 E03-T01 VERIFY: `pnpm -w verify` → 23/23 tasks. S1 CUMPLE (sha256.test "S1"). S2 CUMPLE y S3 CUMPLE (canonical.test "S2", "S3"). S4 CUMPLE: lint pasa, y una prueba negativa temporal (`node:fs`, `node:crypto`, `document`, `TextEncoder`) fue rechazada por ESLint, dependency-cruiser y tsc; archivo borrado. S5 CUMPLE (100 % ≥ 95 %).
- L7 2026-11-28 E03-T01 DONE: commit a53d67a. Siguiente elegible: E03-T02 (HUMANO solo si no se pueden descargar las fuentes Liberation).
- L8 2026-11-28 E03-T02 tarea original: "Paquete `@psv/fonts` con fuentes OFL. Objetivo: archivos Liberation Mono/Serif/Sans (4 estilos cada una) + `OFL.txt` + `fonts.manifest.json` (id, familia, estilo, archivo, sha256, versión) + función `loadFontBytes(id)` para Node y URL para web. HUMANO: sí, solo si el agente no puede descargar las fuentes desde el repositorio oficial de Liberation Fonts (entonces Luis las coloca en `packages/fonts/files/`)."
- L9 2026-11-28 E03-T02 descarga: `gh release view` en liberationfonts/liberation-fonts → release 2.1.5 (2021-09-30), adjunto oficial liberation-fonts-ttf-2.1.5.tar.gz (sha256 7191c669bf38899f73a2094ed00f7b800553364f90e2637010a69c0e268f25d0). 12 TTF con firma 00 01 00 00 y LICENSE = SIL OFL 1.1 (copyright Google 2010 y Red Hat 2012, nombre reservado "Liberation"; se distribuyen sin modificar). No hace falta la parte HUMANO.
- L10 2026-11-28 E03-T02 decisiones: dos entradas. `@psv/fonts` no lee archivos (catálogo `FONTS`, `FONT_IDS` de spec §2, `fontUrl(id)` para `@font-face`), así que la pueden importar la web y el motor puro. `@psv/fonts/node` tiene `loadFontBytes(id)`, que devuelve una copia en un `Uint8Array` simple (no `Buffer`). El manifiesto se genera con `scripts/write-manifest.mjs` y vive en `files/` junto a `OFL.txt` (ADR-0005). Se omitió AUTHORS: la OFL solo exige la licencia y el copyright, que están en `OFL.txt`.
- L11 2026-11-28 E03-T02 RED: `pnpm --filter @psv/fonts test` sin manifiesto ni funciones → suite fallida (ENOENT fonts.manifest.json).
- L12 2026-11-28 E03-T02 GREEN: 13 passed, líneas 100 %. Prueba en contra: alterar un sha256 del manifiesto → fallan S7 y S8; restaurado → 13 passed. El build `dist/node.js` carga `liberation-serif` (393576 bytes). Los `.ttf` son binarios para git (`diff`/`text` sin definir).
- L13 2026-11-28 E03-T02 VERIFY: `pnpm -w verify` → 25/25 tasks. S6 CUMPLE (12 TTF con firma TrueType + OFL.txt con avisos). S7 CUMPLE (sha256 de los 12). S8 CUMPLE (Uint8Array no vacío, prototipo Uint8Array). S9 CUMPLE (versión 2.1.5 en el manifiesto y en `FONTS_VERSION`; Engram `architecture/fonts`).
- L14 2026-11-28 E03-T02 DONE: commit c7cd050. Siguiente elegible: E03-T03 (registro de fuentes y medición; requiere fontkit).
- L15 2026-11-28 E03-T03 tarea original: "Registro de fuentes y medición. Objetivo: `FontRegistry` y `measure(text, style)` en mm con caché LRU, sin kerning ni ligaduras. Pasos sugeridos: fontkit desde bytes; sumar `advanceWidth` por glifo; mapear estilo (family + bold + italic) → FontId; glifos inexistentes → advertencia `UNKNOWN_GLYPH` y ancho de `?`."
- L16 2026-11-28 E03-T03 dependencia: fontkit 2.0.4 exacto (aprobado en docs/04 §5; la 3.0.0 es mayor y salió el 2026-11-11, se prefiere la estable de 2024). Sin @types/fontkit (no está en la lista): declaración local mínima de lo que se usa. Probado: Liberation unitsPerEm = 2048; Mono avanza 1229 unidades en todo glifo → 1229/2048 em, no 600/1000: a 12 pt son 2.540413 mm, no 2.54 exactos; la prueba usa el valor del archivo, como pide la ficha. Un glifo inexistente devuelve .notdef (gid 0, ancho 1593 en Serif), por eso se reemplaza por el ancho de "?".
- L17 2026-11-28 E03-T03 decisiones: medición sin `font.layout()`: suma de `glyphForCodePoint(cp).advanceWidth` por punto de código (sin shaping ⇒ sin kerning ni ligaduras). Caché LRU de 20 000 entradas por (fontId, texto) en unidades de fuente: otro tamaño reutiliza la entrada. `PT_TO_MM = 25.4/72`. `measure` devuelve mm sin redondear; `measureWord` devuelve unidades, mm y `unknownChars` (glifos ausentes medidos como "?"). El registro rechaza ids desconocidos, bytes vacíos o que no son una fuente, y registros repetidos (así la caché nunca queda vieja). `fontIdFor(familia, negrita, cursiva)` usa el catálogo de `@psv/fonts`. fontkit trae 9 dependencias transitivas (base64-js, brotli, clone, dfa, pako, restructure, tiny-inflate, unicode-properties, unicode-trie); `pnpm audit --prod` sin vulnerabilidades.
- L18 2026-11-28 E03-T03 RED: `pnpm --filter @psv/layout-engine test` → measure.test.ts fallida (`createFontRegistry is not a function`); las 52 previas pasan.
- L19 2026-11-28 E03-T03 GREEN: 73 passed, líneas 100 %. Incluye "AV", "To", "fi", "ffl" en Serif y Sans Bold = suma de sus letras (sin kerning ni ligaduras), propiedad de aditividad con 500 casos en las 12 fuentes, y espía de llamadas a fontkit. Las versiones de navegador y de Node de fontkit dan el mismo ancho ("Notario" en Serif = 6256 unidades).
- L20 2026-11-28 E03-T03 VERIFY: `pnpm -w verify` → 26/26 tasks. S10 CUMPLE con el valor del archivo: unitsPerEm 2048, 1229 unidades → 2.540413 mm (la ficha suponía 600/1000 em = 2.54; diferencia 4e-4 mm, documentada en spec §5). S11 CUMPLE (3 familias, unidades exactas). S12 CUMPLE (segunda medición y otro tamaño sin llamadas a fontkit; LRU desaloja la menos reciente).
- L21 2026-11-28 E03-T03 DONE: commit 4980f74.
- L22 2026-11-28 E03-T04 tarea original: "Tokenización con segmentos de estilo. Objetivo: convertir `ResolvedDoc` en párrafos de palabras con segmentos de estilo y `break`s, conservando offsets del texto plano. Pasos sugeridos: el espacio adopta el estilo de la palabra anterior; palabras con estilos mixtos producen `segments`."
- L23 2026-11-28 E03-T04 decisiones: `tokenizeDoc(doc, {keepNbsp})` reutiliza `normalizeDoc` de `@psv/domain` (nueva dependencia interna, permitida por docs/04 §2) en vez de normalizar por su cuenta: así su texto es `toPlainText(doc).text` por construcción. Recorrido por unidades de código para que cada offset avance de a uno (pares sustitutos incluidos). Segmentos contiguos del mismo estilo se fusionan. `spaceStyleAfter(word)` da el estilo del espacio (último segmento de la palabra anterior). Cada `break` es un marcador `{kind:'break', from, to}`; T05 lo usa para cerrar el renglón.
- L24 2026-11-28 E03-T04 RED: `pnpm --filter @psv/layout-engine test` → 11 failed (`tokenizeDoc is not a function`).
- L25 2026-11-28 E03-T04 GREEN: 84 passed, líneas 100 %. Propiedad con 500 documentos aleatorios (tildes, ß, emoji, tabuladores, NBSP, breaks, estilos, `upper`, con y sin `keepNbsp`): reconstrucción = `toPlainText`, cada palabra y segmento coincide con su `[from, to)`, ningún párrafo cruza un salto de párrafo.
- L26 2026-11-28 E03-T04 VERIFY: `pnpm -w verify` → 26/26. S13 CUMPLE (`Juanito` con segmentos Juan negrita [0,4) e ito [4,7), `Pérez` [8,13)). S14 CUMPLE (ejemplo + propiedad). S15 CUMPLE (marcadores en offsets 3, 7, 8, incluso dos seguidos).
- L27 2026-11-28 E03-T04 DONE: commit 01f00a5.
- L28 2026-11-28 E03-T05 tarea original: "Cortes de renglón greedy. Objetivo: algoritmo de spec §6.2 incluido corte forzado de palabras largas con guion. Pasos sugeridos: trabajar en unidades de fuente enteras escaladas por tamaño para comparar anchos sin error flotante."
- L29 2026-11-28 E03-T05 interpretación de S16: el texto literal es contradictorio ("sin espacios" y "en palabras de 5 letras"). Se prueban ambas lecturas con el número de renglones calculado en la prueba: (a) palabras de 5 letras separadas por un espacio que suman 2N+1 caracteres, con N elegido para que los renglones queden exactamente llenos (prueba del límite ≤); (b) una sola palabra de 2N+1 letras sin espacios (corte forzado). No es regla notarial: no requiere consulta.
- L30 2026-11-28 E03-T05 decisiones: `breakParagraph(paragraph, {measurer, family, sizePt, usableWidthMm, hyphenation})` → `{lines, warnings, unitsPerEm}`. Comparación en unidades enteras contra el ancho útil convertido una vez (tolerancia 1e-6 unidades); límite inclusivo. Fuentes de una familia con distinto `unitsPerEm` → error. Corte forzado por grupos (punto de código + marcas combinantes), con el guion medido en el estilo del último carácter y al menos un grupo por fragmento. Cada pieza trae segmentos con su `fontId` y ancho, y `spaceAfterUnits` en el estilo del último segmento (base de T06). `WORD_TOO_LONG` lleva `lineIndex`; T09 lo convierte en `Position`. Spec §7.1 aclarada: un fragmento con guion se une al siguiente renglón sin espacio.
- L31 2026-11-28 E03-T05 RED: `pnpm --filter @psv/layout-engine test` → 14 failed (`breakParagraph is not a function`).
- L32 2026-11-28 E03-T05 GREEN: 98 passed, líneas 100 %. La propiedad (500 casos: 3 familias, 8–16 pt, 15–180 mm, negrita/cursiva, breaks) también pasa con FC_SEED 1, 2 y 3.
- L33 2026-11-28 E03-T05 VERIFY: `pnpm -w verify` → 26/26. S16 CUMPLE: (a) N = 17, 6 palabras de 5 letras = 35 = 2N+1 caracteres → 2 renglones exactamente llenos (esperado ⌈6/⌊18/6⌋⌉ = 2), y con N = 16 → 3; (b) palabra de 35 letras → "16+-", "16+-", "3". S17 CUMPLE ("otorrin-", "olaring-", "ólogo"; dos WORD_TOO_LONG con su renglón; con NONE, palabra entera y advertencia). S18 CUMPLE (ancho ≤ útil + 1e-3 mm y conservación del texto, 500 casos).
- L34 2026-11-28 E03-T05 DONE: commit f5d10bf.
- L35 2026-11-28 E03-T06 tarea original: "Justificación. Objetivo: spec §6.3 con ajuste del último hueco y umbral `maxWordGapRatio`."
- L36 2026-11-28 E03-T06 decisiones: `positionLine(line, {unitsPerEm, sizePt, xStartMm, xEndMm, align 'JUSTIFY'|'LEFT', maxWordGapRatio})` → `{xStartMm, xEndMm, words: LaidOutWord[], justified, fillable, contentEndMm}`. Umbral por hueco con su propio espacio natural. Justifica solo `WRAP` con ≥ 2 palabras y sobrante ≥ 0. Posiciones calculadas desde el inicio; la última palabra justificada termina en `round4(xEnd)` exacto. `minWordGapRatio` no aplica (greedy nunca obliga a comprimir). CENTER queda para T07 (la ficha lo asigna allí). Una pieza sin segmentos lanza error en vez de inventar una fuente.
- L37 2026-11-28 E03-T06 RED: `pnpm --filter @psv/layout-engine test` → 12 failed (`positionLine is not a function`). Durante GREEN falló una prueba mal armada (70 letras + " y" cabían en 75 caracteres); se corrigió el caso a 71 + " y" en 72, con el ancho medido.
- L38 2026-11-28 E03-T06 GREEN: 110 passed, líneas 100 %. Propiedad de 500 casos (3 familias, 40–170 mm, JUSTIFY y LEFT, negrita y subrayado): fin justificado a ≤ 1e-4 de xEnd, orden estricto sin solapes (§7.3) y dentro del área (§7.2); pasa también con FC_SEED 1, 2 y 3.
- L39 2026-11-28 E03-T06 VERIFY: `pnpm -w verify` → 26/26. S19 CUMPLE (ejemplo notarial de 3 renglones + propiedad; huecos iguales). S20 CUMPLE (renglón con break y último renglón: sin justificar, primera palabra en xStart). S21 CUMPLE ("aa bb" con hueco enorme → izquierda y `fillable`; con ratio 1000 se justifica). S22 CUMPLE (LEFT: ningún renglón justificado).
- L40 2026-11-28 E03-T06 DONE: commit 165b477.

# E03 · Motor de maquetación (`@psv/layout-engine`, `@psv/fonts`)

**Objetivo de la épica:** implementar el motor determinista que convierte un documento en renglones exactos de papel protocolo, según `docs/06-LAYOUT-ENGINE-SPEC.md`. Es el corazón del producto: calidad por encima de velocidad.
**Rama:** `feat/E03-layout-engine` · **Requisitos:** FR-LAY-01..08, NFR-PERF-01, NFR-FID-02, ADR-0001, ADR-0005 · **Revisión obligatoria:** subagente `layout-qa` al cerrar.

---

### E03-T01 — Andamiaje del paquete, JSON canónico y sha256 puro
- **Objetivo:** paquete con estructura de la skill, `ENGINE_VERSION = "1.0.0"`, `canonicalJson()` y `sha256Hex()` síncrono puro.
- **Por qué:** determinismo y huellas (FR-LAY-02, ADR-0006).
- **Refs:** spec 06 §2, §5 (redondeo), skill psv-layout-engine
- **Depende de:** E00-T07, E01-T06
- **Skills:** psv-layout-engine, psv-testing
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:**
  1. `canonicalJson`: claves ordenadas, sin espacios, números con `toFixed(4)` normalizado (sin ceros finales; `-0` → `0`), arrays en orden.
  2. sha256 puro con vectores de prueba NIST ("", "abc", mensaje de 1 MB).
- **Criterios de aceptación:**
  1. `sha256Hex('abc')` = `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`.
  2. `canonicalJson({b:1,a:[2,1]})` = `{"a":[2,1],"b":1}`.
  3. `canonicalJson({x: 1.23456})` = `{"x":1.2346}`.
  4. El paquete no importa nada de Node ni DOM (lint pasa).
- **DoD específica:** cobertura ≥ 95%.
- **Verificación:** `pnpm --filter @psv/layout-engine test`

### E03-T02 — Paquete `@psv/fonts` con fuentes OFL
- **Objetivo:** archivos Liberation Mono/Serif/Sans (4 estilos cada una) + `OFL.txt` + `fonts.manifest.json` (id, familia, estilo, archivo, sha256, versión) + función `loadFontBytes(id)` para Node y URL para web.
- **Por qué:** ADR-0005; mismas métricas en todo el sistema.
- **Refs:** ADR-0005
- **Depende de:** E03-T01
- **Skills:** psv-layout-engine
- **Tamaño:** S · **HUMANO:** sí, solo si el agente no puede descargar las fuentes desde el repositorio oficial de Liberation Fonts (entonces Luis las coloca en `packages/fonts/files/`)
- **Pasos sugeridos:**
  1. Intentar descarga del release oficial (GitHub liberationfonts). Si la red lo impide → BLOCKED-HUMAN con instrucciones exactas de nombres de archivo.
  2. Generar manifiesto con sha256; prueba que lo verifica.
- **Criterios de aceptación:**
  1. Existen 12 archivos `.ttf` con licencia OFL incluida.
  2. La prueba de manifiesto pasa (sha256 coincide).
  3. `loadFontBytes('liberation-mono')` devuelve `Uint8Array` no vacío en Node.
- **DoD específica:** registrar versión de las fuentes en el manifiesto y en Engram (`architecture/fonts`).
- **Verificación:** `pnpm --filter @psv/fonts test`

### E03-T03 — Registro de fuentes y medición
- **Objetivo:** `FontRegistry` y `measure(text, style)` en mm con caché LRU, sin kerning ni ligaduras.
- **Por qué:** toda decisión de corte depende de mediciones exactas (spec §5).
- **Refs:** spec 06 §5, §9
- **Depende de:** E03-T02
- **Skills:** psv-layout-engine
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:** fontkit desde bytes; sumar `advanceWidth` por glifo; mapear estilo (family + bold + italic) → FontId; glifos inexistentes → advertencia `UNKNOWN_GLYPH` y ancho de `?`.
- **Criterios de aceptación:**
  1. En Liberation Mono 12 pt, `measure('A')` = `measure('i')` = 600/1000 em → 2.54 mm (±1e-4) (verificar unitsPerEm real del archivo y ajustar el esperado en la prueba según el archivo; documentar).
  2. `measure('ab') = measure('a') + measure('b')` para las tres familias (sin kerning).
  3. Caché: segunda medición de la misma palabra no llama a fontkit (espía).
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/layout-engine test`

### E03-T04 — Tokenización con segmentos de estilo
- **Objetivo:** convertir `ResolvedDoc` en párrafos de palabras con segmentos de estilo y `break`s, conservando offsets del texto plano.
- **Por qué:** base de cortes y del mapeo `src` (FR-LAY-08).
- **Refs:** spec 06 §3, §6.1
- **Depende de:** E03-T01
- **Skills:** psv-layout-engine
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:** el espacio adopta el estilo de la palabra anterior; palabras con estilos mixtos producen `segments`.
- **Criterios de aceptación:**
  1. `[{text:'Juan', bold}, {text:'ito '}, {text:'Pérez'}]` → palabras `Juanito` (2 segmentos) y `Pérez`.
  2. Offsets: concatenar las palabras con espacios reproduce el texto plano normalizado y cada palabra conoce su `[from,to)`.
  3. Un `break` produce un marcador que obliga a terminar renglón.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/layout-engine test`

### E03-T05 — Cortes de renglón greedy
- **Objetivo:** algoritmo de spec §6.2 incluido corte forzado de palabras largas con guion.
- **Por qué:** FR-LAY-01, FR-LAY-06.
- **Refs:** spec 06 §6.2
- **Depende de:** E03-T03, E03-T04
- **Skills:** psv-layout-engine, psv-testing
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:** trabajar en unidades de fuente enteras escaladas por tamaño para comparar anchos sin error flotante.
- **Criterios de aceptación:**
  1. Con ancho útil de exactamente N caracteres monoespaciados, un texto de 2N+1 caracteres sin espacios en palabras de 5 letras produce el número esperado de renglones (caso calculado en la prueba).
  2. Una palabra más larga que el renglón se divide con `-` y emite `WORD_TOO_LONG`.
  3. Invariante de ancho (§7.2) en propiedad con 500 casos.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/layout-engine test`

### E03-T06 — Justificación
- **Objetivo:** spec §6.3 con ajuste del último hueco y umbral `maxWordGapRatio`.
- **Por qué:** FR-LAY-03; aspecto profesional idéntico en pantalla y papel.
- **Refs:** spec 06 §6.3
- **Depende de:** E03-T05
- **Skills:** psv-layout-engine
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. En renglones justificados la última palabra termina en `xEndMm ± 1e-4` (§7.7).
  2. Último renglón de párrafo y renglones con `break` no se justifican.
  3. Renglón cuyo hueco excede `maxWordGapRatio` queda alineado a la izquierda y marcado para relleno.
  4. `align: LEFT` desactiva la justificación.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/layout-engine test`

### E03-T07 — Relleno de blancos
- **Objetivo:** spec §6.4 (`DASHES`, `LINE`, `NONE`, `fillerMinMm`) y centrado con relleno simétrico (§6.7).
- **Por qué:** FR-LAY-04, DR-040, DR-041.
- **Refs:** spec 06 §6.4, §6.7, OQ-002
- **Depende de:** E03-T06
- **Skills:** psv-layout-engine, psv-notarial-domain
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Renglón final con 40 mm libres y `DASHES` → `filler {fromMm: finPalabra + espacio, toMm: xEnd, kind:'DASHES'}`.
  2. Espacio libre menor que `fillerMinMm` → sin filler.
  3. `CENTER` con relleno → dos fillers simétricos (diferencia ≤ 1e-4 mm).
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/layout-engine test`

### E03-T08 — Flujo de caras y folios
- **Objetivo:** colocación de renglones en (folio, cara, renglón) con coordenadas Y, salto de folios inutilizados, hojas virtuales cuando falta papel.
- **Por qué:** FR-LAY-05, DR-003, DR-006.
- **Refs:** spec 06 §4, §6.5; E01-T01
- **Depende de:** E03-T05, E01-T01
- **Skills:** psv-layout-engine, psv-notarial-domain
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:** reutilizar `nextPosition` de `@psv/domain`; `baselinesMm` opcional.
- **Criterios de aceptación:**
  1. Empezar en `{folio:2, side:'VUELTO', line:lineCount-1}` con 3 renglones de texto → renglones en VUELTO (2) y FRENTE del folio 3 (1).
  2. Folio inutilizado nunca aparece en la salida (§7.8).
  3. Falta de hojas → `BOOK_OUT_OF_SHEETS` con la cantidad de renglones faltantes y renglones `virtual:true`.
  4. Con `baselinesMm` presente, `yMm` usa esos valores exactos.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/layout-engine test`

### E03-T09 — Orquestación `layout()` y resultado completo
- **Objetivo:** `createLayoutEngine(fonts).layout(input)` → `LayoutResult` completo (inputHash, outputHash, end, next, sidesUsed, warnings, src por renglón, plainText).
- **Por qué:** API pública que consumen web, API y worker.
- **Refs:** spec 06 §2, FR-LAY-01, FR-LAY-02, FR-LAY-06, FR-LAY-08
- **Depende de:** E03-T07, E03-T08
- **Skills:** psv-layout-engine
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Documento vacío → `EMPTY_DOCUMENT`, `lines: []`, `next = start`.
  2. `reservedTail` → `INVADES_RESERVED_TAIL` cuando corresponde.
  3. Conservación de texto (§7.1) en propiedad.
  4. `outputHash` idéntico en dos ejecuciones con la misma entrada.
- **DoD específica:** README del paquete con ejemplo completo.
- **Verificación:** `pnpm --filter @psv/layout-engine test`

### E03-T10 — Suite de propiedades
- **Objetivo:** las 8 invariantes de spec §7 como pruebas fast-check (numRuns ≥ 500, semilla reportada).
- **Por qué:** confianza en casos que nadie escribiría a mano.
- **Refs:** spec 06 §7
- **Depende de:** E03-T09
- **Skills:** psv-layout-engine, psv-testing
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:** generadores: texto español con tildes/ñ/puntuación, estilos aleatorios, geometrías válidas, inicio aleatorio, folios inutilizados aleatorios.
- **Criterios de aceptación:**
  1. Las 8 propiedades existen y pasan con 500 casos.
  2. Una mutación deliberada (p. ej. quitar el ajuste del último hueco) hace fallar al menos una propiedad (documentado en el Log y revertido).
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/layout-engine test`

### E03-T11 — Golden files
- **Objetivo:** los casos de spec §10 como `*.input.json` / `*.output.json` + script `golden:update` con confirmación.
- **Por qué:** detectar cualquier cambio de salida (ADR-0001).
- **Refs:** spec 06 §10
- **Depende de:** E03-T09
- **Skills:** psv-layout-engine, psv-testing
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:** geometría desde `fixtures/sheet-profiles/protocolo-sv-default.json`; `test:golden` compara `canonicalJson(result)`.
- **Criterios de aceptación:**
  1. Existen al menos los 15 casos listados en spec §10.
  2. `pnpm --filter @psv/layout-engine test:golden` pasa dos veces seguidas sin cambios.
  3. `golden:update` exige variable `CONFIRM_GOLDEN=1`.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/layout-engine test:golden`

### E03-T12 — Rendimiento
- **Objetivo:** benchmark de 720 renglones ≤ 150 ms y optimizaciones necesarias.
- **Por qué:** NFR-PERF-01; vista de hoja fluida.
- **Refs:** NFR-PERF-01, spec §9
- **Depende de:** E03-T09
- **Skills:** psv-layout-engine
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. `pnpm --filter @psv/layout-engine bench` reporta mediana ≤ 150 ms para el caso de 30 caras en la máquina de desarrollo (registrar especificaciones de la máquina en el Log).
  2. Ningún golden cambia por las optimizaciones.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/layout-engine bench && pnpm --filter @psv/layout-engine test:golden`

### E03-T13 — Revisión `layout-qa` y cierre de la épica
- **Objetivo:** ejecutar el subagente `layout-qa` y `dod-verifier`, corregir hallazgos, CHANGELOG `1.0.0`.
- **Por qué:** DoD de épica.
- **Refs:** docs/13 Nivel 2
- **Depende de:** E03-T10, E03-T11, E03-T12
- **Skills:** psv-workflow, psv-layout-engine
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. `layout-qa` APROBADO.
  2. `dod-verifier` APROBADO.
  3. CHANGELOG con la versión 1.0.0 y resumen.
- **DoD específica:** resumen de épica en Engram `status/epics/E03`.
- **Verificación:** informes adjuntos en el Log

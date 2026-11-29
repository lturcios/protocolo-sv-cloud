# E03 · Motor de maquetación (`@psv/layout-engine`, `@psv/fonts`)

Documento ODD (Gentle-AI). Ruta: `odd/tasks/E03-motor-maquetacion.md` · Espejo Engram: `odd/E03-motor-maquetacion/tasks`
Rama: `feat/E03-layout-engine` (desde `main` e04f129) · Ficha: `backlog/epics/E03-motor-maquetacion.md` · Runner de pruebas: Vitest + fast-check vía `pnpm --filter @psv/layout-engine test`

## Specs

- S1 [E03-T01] `sha256Hex('abc')` = `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`.
- S2 [E03-T01] `canonicalJson({b:1,a:[2,1]})` = `{"a":[2,1],"b":1}`.
- S3 [E03-T01] `canonicalJson({x: 1.23456})` = `{"x":1.2346}`.
- S4 [E03-T01] El paquete no importa nada de Node ni DOM (lint pasa).
- S5 [E03-T01] DoD específica: cobertura ≥ 95%.

## Tasks

- [x] E03-T01 · S1–S5 · ruta: packages/layout-engine · inline · commit: a53d67a

## Log

- L1 Objetivo de la épica: implementar el motor determinista que convierte un documento en renglones exactos de papel protocolo, según `docs/06-LAYOUT-ENGINE-SPEC.md`. Es el corazón del producto: calidad por encima de velocidad. Requisitos: FR-LAY-01..08, NFR-PERF-01, NFR-FID-02, ADR-0001, ADR-0005 · Revisión obligatoria: subagente `layout-qa` al cerrar.
- L2 2026-11-28 E03-T01 tarea original: "Andamiaje del paquete, JSON canónico y sha256 puro. Objetivo: paquete con estructura de la skill, `ENGINE_VERSION = "1.0.0"`, `canonicalJson()` y `sha256Hex()` síncrono puro. Pasos sugeridos: 1. `canonicalJson`: claves ordenadas, sin espacios, números con `toFixed(4)` normalizado (sin ceros finales; `-0` → `0`), arrays en orden. 2. sha256 puro con vectores de prueba NIST ("", "abc", mensaje de 1 MB)."
- L3 2026-11-28 E03-T01 decisiones: números con `round4` (`Math.round(x * 1e4) / 1e4`, spec §5) en lugar del `toFixed(4)` de los pasos sugeridos, para que una coordenada ya redondeada por el motor no cambie al serializarla; ambos dan `1.2346` en S3. `canonicalJson` rechaza lo que no es JSON (TypeError/RangeError) en vez de descartarlo en silencio, y sus errores no repiten valores. UTF-8 propio porque `TextEncoder` no existe en el `lib` ES2022 del paquete (sin DOM ni tipos de Node). Semilla de fast-check por `inject('fcSeed')`: el preset de Vitest la provee desde `FC_SEED`, porque `process` está prohibido en el paquete. Los literales 15 y 25 del estándar SHA-256 llevan `// not-legal:`; `0x0f` se cambió por `% 16`.
- L4 2026-11-28 E03-T01 RED: `pnpm --filter @psv/layout-engine test` con `index.ts` vacío → 43 failed (canonicalJson/sha256Hex no existen, ENGINE_VERSION undefined).
- L5 2026-11-28 E03-T01 GREEN: 52 passed (vectores NIST "", "abc", 448 y 896 bits, un millón de "a"; bordes de relleno 55/56/63/64/65/119/120 bytes; UTF-8 de 1–4 bytes y sustituto suelto; propiedades con 500 casos). Cobertura de líneas 100 %. `FC_SEED=7` → 52 passed; `FC_SEED=abc` → error claro del preset.
- L6 2026-11-28 E03-T01 VERIFY: `pnpm -w verify` → 23/23 tasks. S1 CUMPLE (sha256.test "S1"). S2 CUMPLE y S3 CUMPLE (canonical.test "S2", "S3"). S4 CUMPLE: lint pasa, y una prueba negativa temporal (`node:fs`, `node:crypto`, `document`, `TextEncoder`) fue rechazada por ESLint, dependency-cruiser y tsc; archivo borrado. S5 CUMPLE (100 % ≥ 95 %).
- L7 2026-11-28 E03-T01 DONE: commit a53d67a. Siguiente elegible: E03-T02 (HUMANO solo si no se pueden descargar las fuentes Liberation).

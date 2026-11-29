# E04 · Render PDF y calibración (`@psv/pdf-renderer`)

Documento ODD (Gentle-AI). Ruta: `odd/tasks/E04-pdf-renderer.md` · Espejo Engram: `odd/E04-pdf-renderer/tasks`
Rama: `feat/E04-pdf-renderer` (desde `main` 21462f2) · Ficha: `backlog/epics/E04-pdf-renderer.md` · Runner de pruebas: Vitest vía `pnpm --filter @psv/pdf-renderer test`

## Specs

- S1 [E04-T01] `mmToPt(25.4) = 72`.
- S2 [E04-T01] Un PDF vacío de 216 × 330 mm tiene `MediaBox` = [0 0 612.28 935.43] (±0.01).
- S3 [E04-T01] DoD específica: cobertura ≥ 85%.

## Tasks

- [x] E04-T01 · S1–S3 · ruta: packages/pdf-renderer · inline · commit: 1d84586

## Log

- L1 Objetivo de la épica: generar PDF vectoriales reproducibles a partir del `LayoutResult` (protocolo, prueba, calibración, documento) y validar en papel real la promesa "pantalla = papel" con una prueba de concepto (puerta G1). Requisitos: FR-PRN-01..03, FR-PRT-01..02, NFR-PERF-02, NFR-FID-01, ADR-0002 · Revisión: `layout-qa`.
- L2 2026-11-29 E04-T01 tarea original: "Andamiaje y página en milímetros. Objetivo: paquete con `renderProtocol`, `renderTest`, `renderCalibration`, `renderPatch` (stub), `renderDocument`; utilidades mm↔pt y sistema de coordenadas superior-izquierda."
- L3 2026-11-29 E04-T01 decisiones: pdf-lib 1.17.1 exacto (aprobado en docs/04 §5; `@pdf-lib/fontkit` llega en E04-T02 con las fuentes). `mmToPt`/`ptToMm` (72/25.4) y `pdfPoint(xMm, yMm, alturaMm)` convierten de la esquina superior izquierda del motor a la inferior izquierda del PDF. Metadatos fijos desde ya: Producer "Protocolo SV Cloud", Creator "psv-pdf-renderer <versión>", fechas `new Date(0)`, `PDFDocument.create({updateMetadata:false})` y `save({useObjectStreams:false})`; dos renders dan los mismos bytes (la comparación Node = navegador es E04-T05). Modos: `renderProtocol`/`renderTest` (una página del tamaño de la hoja por cara usada; una en blanco si no hay ninguna), `renderCalibration` (una página), `renderDocument` (carta 215.9 × 279.4 mm), `renderPatch` (stub que rechaza hasta E09). El contenido llega en T02, T04 y T07. Sin APIs de Node en `src` (debe correr también en el navegador).
- L4 2026-11-29 E04-T01 RED: `pnpm --filter @psv/pdf-renderer test` → 10 failed (`mmToPt is not a function`).
- L5 2026-11-29 E04-T01 GREEN: 10 passed, líneas 100 %.
- L6 2026-11-29 E04-T01 VERIFY: `pnpm -w verify` → 30/30. S1 CUMPLE (`mmToPt(25.4) = 72` exacto). S2 CUMPLE (MediaBox de 216 × 330 mm: x 0, y 0, 612.28 × 935.43 ± 0.01, leído con `PDFDocument.load`). S3 CUMPLE (100 % ≥ 85 %).
- L7 2026-11-29 E04-T01 DONE: commit 1d84586.

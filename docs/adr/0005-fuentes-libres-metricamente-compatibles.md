# ADR-0005 — Fuentes libres métricamente compatibles

Estado: Aceptado · Fecha: 2026-11-27

## Contexto
Los notarios usan Courier New, Times New Roman y Arial. Esas fuentes son propiedad de terceros (Monotype/Microsoft); distribuir sus archivos dentro de nuestra app o servidor no está permitido por su licencia habitual. El motor necesita los archivos de fuente para medir y para incrustar en el PDF.

## Decisión
Usar fuentes bajo SIL Open Font License con métricas compatibles:

| Nombre en la interfaz | Archivo real | Compatible con |
| --- | --- | --- |
| "Courier (monoespaciada)" | Liberation Mono (Regular, Bold, Italic, BoldItalic) | Courier New |
| "Times (con remates)" | Liberation Serif | Times New Roman |
| "Arial (sin remates)" | Liberation Sans | Arial |
| "Courier Prime" (opcional) | Courier Prime | estética de máquina de escribir |

- Los archivos viven en `packages/fonts/files/` con su licencia `OFL.txt` y un `fonts.manifest.json` (id, familia, estilo, archivo, sha256, versión).
- La interfaz **no** usa los nombres comerciales propietarios como si fueran la misma fuente; se muestran como "Courier (equivalente a Courier New)".
- La web carga las mismas fuentes con `@font-face` desde el bundle (mismos bytes que mide el motor).

## Consecuencias
- + Legalidad, mismas métricas en todo el sistema.
- − Pequeñas diferencias de diseño de glifos frente a las originales (aceptable).

## Verificación
Prueba que compara el sha256 del manifiesto con los archivos; prueba de anchos de avance de 20 caracteres de referencia.

## Pendiente
Descargar los archivos desde la fuente oficial (repositorio de Liberation Fonts) en la tarea E03-T02; si la red del agente no lo permite, Luis los coloca manualmente (HUMANO).

Resuelto en E03-T02 (2026-11-28): el agente descargó el release oficial 2.1.5 (`liberation-fonts-ttf-2.1.5.tar.gz`); versión, origen y sha256 de cada archivo en `packages/fonts/files/fonts.manifest.json`. No hizo falta la parte HUMANO.

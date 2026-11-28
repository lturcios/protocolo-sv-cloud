# ADR-0002 — Imprimir solo PDF vectorial generado con pdf-lib

Estado: Aceptado · Fecha: 2026-11-27

## Contexto
Imprimir desde el navegador aplica márgenes, escalado "ajustar a página" y encabezados según el navegador. Necesitamos coordenadas absolutas en milímetros y control del desplazamiento por impresora.

## Opciones
1. `window.print()` con CSS `@page`. Variable por navegador.
2. Chromium headless HTML→PDF. Pesado y depende de CSS.
3. **pdf-lib + fontkit** colocando texto en coordenadas absolutas a partir del `LayoutResult`.

## Decisión
Opción 3, en `@psv/pdf-renderer`, ejecutable en Node (worker) y en navegador (modo sin conexión). Tamaño de página = tamaño de la hoja del perfil. Fuentes incrustadas como subconjunto. El perfil de impresora se aplica como transformación (traslación + escala) al colocar el contenido.

## Consecuencias
- + PDF pequeño, vectorial, reproducible; huella SHA-256 estable si se fijan metadatos (`CreationDate`, `ModDate`, `Producer`, `ID`) a valores derivados de la entrada.
- − El usuario debe imprimir "al 100% / tamaño real"; la interfaz lo recuerda siempre.

## Verificación
Misma entrada ⇒ misma huella en Node y navegador; rasterizado golden con `pdftoppm`.

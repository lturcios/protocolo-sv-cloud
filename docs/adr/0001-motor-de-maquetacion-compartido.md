# ADR-0001 — Motor de maquetación propio, compartido por vista y PDF

Estado: Aceptado · Fecha: 2026-11-27

## Contexto
La promesa central es "pantalla = papel". El flujo de texto del navegador (CSS) depende del motor de renderizado, la versión, el sistema operativo y el zoom; los cortes de renglón cambian entre Chrome y Firefox y entre pantalla e impresión. El producto de escritorio previo (Electron + TipTap) dependía de un solo motor (Chromium), lo que en web ya no se cumple.

## Opciones
1. Flujo CSS del navegador + `window.print()`. Simple; no determinista entre navegadores e impresoras.
2. Generar PDF desde HTML con Chromium headless en el servidor. Determinista en servidor, pero la vista del usuario sigue siendo CSS y puede diferir.
3. **Motor propio en TypeScript** que mide con las métricas reales de la fuente y decide cortes; la vista y el PDF consumen el mismo resultado.

## Decisión
Opción 3. Paquete `@psv/layout-engine`, puro, sin DOM ni Node, con entrada de fuentes como bytes. La vista web pinta SVG con coordenadas calculadas; el PDF coloca cada palabra en coordenadas absolutas.

## Consecuencias
- + Determinismo, pruebas golden, mapeo exacto renglón ↔ texto (base para enmiendas y registro por renglón).
- + Funciona sin conexión (el mismo paquete corre en el navegador).
- − Hay que implementar justificado, cortes y estilos; no hay edición WYSIWYG directa sobre la hoja en el MVP (vista dividida editor | hoja).
- − Cambios en el algoritmo exigen versionar (`ENGINE_VERSION`) y regenerar golden files.

## Verificación
Golden JSON idénticos en dos ejecuciones; prueba de paridad SVG vs PDF rasterizado (NFR-FID-02); cero usos de `measureText`/`getBoundingClientRect` para posicionar renglones (regla eslint `no-restricted-properties` en `apps/web/src/features/sheet-view`).

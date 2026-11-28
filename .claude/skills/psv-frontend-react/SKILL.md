---
name: psv-frontend-react
description: Convenciones de apps/web (React + Vite + Tailwind + shadcn/ui + TipTap + React Query + PWA), vista de hoja en SVG, responsive, accesibilidad y textos en español. Úsala en cualquier tarea de interfaz.
---

# Frontend

## Estructura
`src/features/<feature>/{api.ts, components/, hooks/, routes.tsx, schemas.ts}`; textos en `src/i18n/es-SV.ts` (objeto anidado por feature; función `t('books.create.title')`).

## Reglas
- React Query para datos del servidor (claves `['books', tenantId, ...]`); invalidar tras mutaciones; estados de carga con esqueletos.
- Formularios: react-hook-form + zod (esquemas de `@psv/api-contract`).
- shadcn/ui para todo control; no CSS ad hoc salvo la vista de hoja.
- Responsive: probar 360, 768, 1280. Editor completo ≥ 1024 px; en menos, pestañas Texto/Hoja de solo lectura + imprimir.
- Accesibilidad: labels en todos los campos, foco visible, `aria-live` para "Guardado"/"Sin conexión", contraste AA.
- Sin literales de texto visibles en JSX dentro de `features/` (usar `t()`).

## Vista de hoja (`features/sheet-view`)
- Recibe `LayoutResult` (no calcula nada). Calcula en un Web Worker `layout.worker.ts` que importa `@psv/layout-engine` y las fuentes de `@psv/fonts`.
- `<svg viewBox="0 0 {widthMm} {heightMm}">` con `<image>` de fondo (opacidad 0.35) y un `<text>` por palabra/segmento en `x=xMm`, `y=yMm`, `font-size` en mm (`sizePt*0.3527777778`), `font-family` = familia `@font-face` cargada con los mismos bytes.
- Prohibido usar `measureText`, `getBBox`, `getBoundingClientRect` para ubicar texto (regla eslint).
- Clic en renglón → `line.src.from` → `editor.commands.setTextSelection(mapPlainOffsetToPM(from))`.
- Caras congeladas: candado, fondo gris 4%, selección habilitada solo para enmiendas.

## Editor (TipTap)
- Extensiones: StarterKit (sin headings, listas, código, citas), Underline, extensión propia `UpperCase` (marca), `HardBreak`, nodos `variable` (inline atom con `name`) y `conditional` (bloque con `expr`).
- Pegado: `transformPastedHTML` que conserva `b/strong/i/em/u` y descarta el resto; avisar con toast si se descartaron tablas/imágenes.
- Autoguardado: debounce 5 s → `PUT /instruments/:id/doc` con `docVersion` (control optimista; conflicto 409 → diálogo).

## PWA
- `vite-plugin-pwa` con `injectManifest`. Caché: shell + fuentes + último 7 días de instrumentos visitados (IndexedDB vía `idb-keyval` si se aprueba, o Cache API con JSON).
- Impresión sin conexión: generar PDF en el navegador con `@psv/pdf-renderer` a partir de los renglones congelados guardados.

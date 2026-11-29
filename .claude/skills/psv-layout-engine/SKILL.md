---
name: psv-layout-engine
description: Cómo implementar, modificar y probar el motor de maquetación @psv/layout-engine (cortes de renglón, justificado, relleno de blancos, avance folio/cara/renglón, modo parche, determinismo, golden files). Úsala en cualquier tarea de packages/layout-engine o que consuma LayoutResult.
---

# Motor de maquetación

Lee `docs/06-LAYOUT-ENGINE-SPEC.md` completo antes de tocar el paquete. Esa spec manda; si encuentras una contradicción, detente y pregunta.

## Reglas duras
- Sin DOM ni Node: nada de `document`, `window`, `fs`, `path`, `Buffer`. Usa `Uint8Array` y `TextEncoder`.
- Sin `Date`, `Math.random`, ni iteración sobre objetos sin ordenar claves en la serialización.
- Fuentes por bytes vía `FontRegistry`; anchos con `glyphForCodePoint(cp).advanceWidth` por punto de código, sin `font.layout()` (sin kerning ni ligaduras; ver spec §5, aclaraciones E03-T03).
- Mide sumando `advanceWidth` en unidades de fuente (enteros) y convierte a mm una sola vez por palabra.
- Redondeo de salida: 4 decimales. Hash: sha256 sobre JSON canónico (claves ordenadas). Implementa `canonicalJson()` en el propio paquete (sin dependencias).
- Exporta `ENGINE_VERSION`; cualquier cambio en la salida de golden ⇒ subir versión + CHANGELOG + explicación en el ODD.

## Estructura sugerida
```
packages/layout-engine/src/
  index.ts            # API pública
  version.ts          # ENGINE_VERSION
  fonts/registry.ts   # FontRegistry + caché de métricas
  normalize.ts        # normalización de texto (§3)
  tokenize.ts         # palabras con segmentos de estilo
  measure.ts          # anchos en mm con caché LRU
  break-lines.ts      # greedy (§6.2)
  justify.ts          # §6.3
  filler.ts           # §6.4
  positions.ts        # nextPosition, saltar folios inutilizados (puede reexportar de @psv/domain)
  layout.ts           # orquestación
  patch.ts            # layoutPatch (§8)
  canonical.ts        # canonicalJson + sha256 (usa crypto.subtle si existe; si no, implementación pura incluida)
test/
  unit/*.test.ts
  properties/*.prop.test.ts   # fast-check, numRuns ≥ 500
  golden/cases/*.input.json
  golden/cases/*.output.json
  golden/golden.test.ts
bench/layout.bench.ts
```

> Nota sha256: `crypto.subtle.digest` es asíncrono. El motor debe ser síncrono: incluye una implementación sha256 pura y pequeña en `canonical.ts` (probada contra vectores NIST) y úsala en Node y navegador por igual.

## Pruebas mínimas por tarea
- Unitarias de la función tocada.
- Propiedades de §7 que apliquen.
- Golden: si agregas comportamiento, agrega un caso; nunca regeneres todos sin revisar el diff.

## Errores comunes
- Medir el espacio con un ancho distinto al que usa el renderer → usa `measure(' ')` de la misma fuente y tamaño del estilo dominante del renglón (el estilo de la palabra anterior al hueco).
- Olvidar que la negrita cambia el ancho del espacio cuando el espacio está en negrita: el espacio toma el estilo de la palabra **anterior**.
- Acumular error de redondeo en justificado: calcula posiciones desde el inicio con aritmética exacta en unidades y redondea al final; fuerza el fin de la última palabra a `xEnd`.

# 12 — Estrategia de pruebas

## Pirámide

| Nivel | Herramienta | Dónde | Qué cubre |
| --- | --- | --- | --- |
| Unitarias | Vitest | todos los paquetes y apps | Funciones puras, servicios con dependencias simuladas |
| Propiedades | fast-check (≥ 500 casos por propiedad) | layout-engine, num-letras, calc, domain | Invariantes del motor (spec §7), conversión a letras ida/vuelta en rangos, sumas de cálculos |
| Golden JSON | Vitest + archivos | layout-engine | Salida exacta del motor para casos de §10 |
| Golden PDF | pdftoppm (150 dpi) + pixelmatch | pdf-renderer | Paridad visual; umbral: 0 píxeles distintos con `threshold 0.1` en PDF de protocolo; ≤ 0.1% en documentos con imágenes |
| Paridad SVG/PDF | Playwright (captura de la vista de hoja a 150 dpi equivalentes) vs PDF rasterizado | web + pdf-renderer | NFR-FID-02: ≤ 1 px por glifo (comparación por cajas de palabra) |
| Integración API | Vitest + supertest + testcontainers (PostgreSQL real) | api | Endpoints, RLS, triggers, transacciones |
| RLS | Suite dedicada | api | Para cada modelo con `tenantId`: CRUD cruzado prohibido |
| E2E | Playwright | web + api + worker | Flujos críticos del PRD |
| Accesibilidad | @axe-core/playwright | web | Sin violaciones serious/critical |
| Rendimiento | Bench de Vitest | layout-engine, pdf-renderer | NFR-PERF-01/02 |
| Física (HUMANO) | Protocolo manual | impresoras reales | NFR-FID-01 |

## Flujos E2E obligatorios
1. Registro → asistente → crear libro → nuevo instrumento desde plantilla → vista de hoja → imprimir prueba → imprimir protocolo → confirmar → cara congelada.
2. Enmienda sobre cara congelada → imprimir parche → razón aparece antes de firmas.
3. Cliente nuevo con DUI → insertar generales con letras → edad correcta a la fecha de otorgamiento.
4. Calculadora → presupuesto PDF.
5. Libro que vence en 7 días → alerta visible y correo en Mailpit.
6. Sin conexión: reimprimir cara congelada con la misma huella de PDF.
7. Dos inquilinos: el segundo no ve nada del primero (UI y API).

## Datos de prueba
- `fixtures/` versionado; nunca datos reales de personas. DUI de prueba generados con dígito verificador válido por `@psv/domain/testing`.
- Semillas de desarrollo: `pnpm --filter api seed` crea 2 inquilinos, 2 libros, 10 clientes ficticios, 5 instrumentos.

## Reglas
- Test-first cuando haya prueba determinista posible (ver CLAUDE.md §5).
- Cada bug corregido trae su prueba de regresión.
- Cambios en golden requieren explicación en el `## Log` del ODD y aumento de `ENGINE_VERSION` si cambia la salida del motor.
- Las pruebas no dependen de la red externa ni de la hora real (reloj inyectado `Clock`, zona America/El_Salvador).

## Protocolo de prueba física (HUMANO, para G2 y release)
1. Imprimir hoja de calibración en bond en 3 impresoras (incluida una HP Smart Tank o similar de tinta continua y una láser).
2. Calibrar cada perfil.
3. Imprimir el instrumento de prueba `fixtures/physical-test/instrumento-prueba.json` en hojas reales (o fotocopias de hoja en el mismo gramaje si no hay suficientes).
4. Medir con regla milimétrica la desviación de 5 puntos por cara; registrar en `fixtures/physical-test/resultados-<fecha>.md`.
5. Criterio: todas las desviaciones ≤ 0.5 mm.

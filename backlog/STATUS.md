# STATUS — tablero de avance

Estados: `TODO` · `IN_PROGRESS` · `BLOCKED` · `BLOCKED-HUMAN` · `DONE`. Lo actualiza Claude al iniciar y cerrar cada tarea.
Regenerar conservando estados: `node scripts/backlog-check.mjs --write`. Fechas en America/El_Salvador.


## E00 · Fundaciones del repositorio

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E00-T01 | Inicializar monorepo pnpm + Turborepo · S | — | DONE | 2026-11-27 | 70fe49f |   |
| E00-T02 | Lint, formato y ganchos de git · M | E00-T01, E00-T11 | DONE | 2026-11-28 | 8a0e5fe |   |
| E00-T03 | Preset de Vitest y cobertura · S | E00-T01 | DONE | 2026-11-28 | a69d1b0 |   |
| E00-T04 | Servicios de desarrollo con Docker Compose · M | E00-T01 | DONE | 2026-11-28 | 9e17074 | MinIO vía imágenes Chainguard (las oficiales ya no existen en Docker Hub) |
| E00-T05 | Variables de entorno y configuración validada · S | E00-T04 | DONE | 2026-11-28 | b797067, 46257ff | S19 verificado por Luis con scripts/check-env-example.mjs; E00-T06 debe repetir S18 con la API real |
| E00-T06 | Esqueletos de apps (api, worker, web) · M | E00-T02, E00-T03, E00-T05 | DONE | 2026-11-28 | 8b03bc5..a23649d | Prisma 7 + adapter-pg aprobado por Luis; en su máquina 5173 lo usa otro proyecto (PSV_WEB_PORT) |
| E00-T07 | Script verify y CI · S | E00-T06 | DONE | 2026-11-28 | 2c37da3 | CI validada con actionlint; todavía no corrió en GitHub (sin remoto) |
| E00-T08 | Guardia de números legales mágicos · S | E00-T02 | DONE | 2026-11-28 | dd357d8 |   |
| E00-T09 | Andamiaje de Playwright · S | E00-T06 | DONE | 2026-11-28 | c4b933a | e2e aún no corre en la CI (propuesta pendiente) |
| E00-T10 | Medir el papel protocolo real (puede hacerse en paralelo) **(HUMANO)** · S | — | BLOCKED-HUMAN | 2026-11-27 | 597d270 | Falta medición de Luis: llenar MEDICION-PLANTILLA.md (3 hojas) y escaneos en fixtures/sheet-profiles/scans/ |
| E00-T11 | Finales de línea LF estables con `.gitattributes` · S | E00-T01 | DONE | 2026-11-27 | fffa83f |   |

## E01 · Dominio compartido (`@psv/domain`, `@psv/api-contract`)

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E01-T01 | Tipos, enums y aritmética de posiciones · M | E00-T03 | DONE | 2026-11-28 | e46035a |   |
| E01-T02 | Parámetros de reglas legales · S | E01-T01 | DONE | 2026-11-28 | aa559bc |   |
| E01-T03 | Cálculo de plazos del libro · M | E01-T02 | DONE | 2026-11-28 | 3d8d2be, 7d0819a | Ventana de testimonios según Decreto 788 (S26, LR-009) |
| E01-T04 | Validación de DUI y generador de pruebas · S | E01-T01 | DONE | 2026-11-28 | 3e0d8b2, c7b6026 | DR-060 comprobado con 7 DUI reales (7/7) |
| E01-T05 | Catálogo de errores de dominio · S | E01-T01 | DONE | 2026-11-28 | a8f1d2e |   |
| E01-T06 | Documento resuelto: conversión ProseMirror → ResolvedDoc · M | E01-T01 | DONE | 2026-11-28 | a3fc8a3 |   |
| E01-T07 | Paquete `@psv/api-contract` · S | E01-T01 | DONE | 2026-11-28 | 9389cde |   |

## E02 · Números, montos y fechas en letras (`@psv/num-letras`)

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E02-T01 | Enteros a letras · M | E00-T03 | DONE | 2026-11-28 | 0769e7b |   |
| E02-T02 | Apócope y género · S | E02-T01 | DONE | 2026-11-28 | b25b133 |   |
| E02-T03 | Montos en dólares · S | E02-T02 | DONE | 2026-11-28 | 70250fb |   |
| E02-T04 | Fechas, horas y edades · S | E02-T02 | DONE | 2026-11-28 | e4929b2 |   |
| E02-T05 | Documentos y folios · S | E02-T01 | DONE | 2026-11-28 | d78c2f8 |   |
| E02-T06 | Casos de referencia y README · S | E02-T03, E02-T04, E02-T05 | DONE | 2026-11-28 | b5c7cc4 |   |

## E03 · Motor de maquetación (`@psv/layout-engine`, `@psv/fonts`)

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E03-T01 | Andamiaje del paquete, JSON canónico y sha256 puro · M | E00-T07, E01-T06 | DONE | 2026-11-28 | a53d67a |   |
| E03-T02 | Paquete `@psv/fonts` con fuentes OFL **(HUMANO)** · S | E03-T01 | DONE | 2026-11-28 | c7cd050 | descarga oficial; sin HUMANO |
| E03-T03 | Registro de fuentes y medición · M | E03-T02 | DONE | 2026-11-28 | 4980f74 |   |
| E03-T04 | Tokenización con segmentos de estilo · M | E03-T01 | DONE | 2026-11-28 | 01f00a5 |   |
| E03-T05 | Cortes de renglón greedy · M | E03-T03, E03-T04 | DONE | 2026-11-28 | f5d10bf |   |
| E03-T06 | Justificación · M | E03-T05 | DONE | 2026-11-28 | 165b477 |   |
| E03-T07 | Relleno de blancos · S | E03-T06 | DONE | 2026-11-28 | ebf0aed |   |
| E03-T08 | Flujo de caras y folios · M | E03-T05, E01-T01 | DONE | 2026-11-28 | 0b370bf |   |
| E03-T09 | Orquestación `layout()` y resultado completo · M | E03-T07, E03-T08 | DONE | 2026-11-28 | 0095c96 |   |
| E03-T10 | Suite de propiedades · M | E03-T09 | DONE | 2026-11-28 | 513961f |   |
| E03-T11 | Golden files · M | E03-T09 | DONE | 2026-11-28 | 97bd2f7 |   |
| E03-T12 | Rendimiento · S | E03-T09 | DONE | 2026-11-29 | 9512326 |   |
| E03-T13 | Revisión `layout-qa` y cierre de la épica · S | E03-T10, E03-T11, E03-T12 | DONE | 2026-11-29 | 612948a |   |

## E04 · Render PDF y calibración (`@psv/pdf-renderer`)

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E04-T01 | Andamiaje y página en milímetros · S | E03-T09 | DONE | 2026-11-29 | 1d84586 |   |
| E04-T02 | Render de renglones de protocolo · M | E04-T01, E03-T02 | DONE | 2026-11-29 | 964a8f1 |   |
| E04-T03 | Perfil de impresora y calibración por dos puntos · S | E04-T02 | DONE | 2026-11-29 | f870bb0 |   |
| E04-T04 | Modos prueba y calibración · M | E04-T03 | DONE | 2026-11-29 | 87b8371 |   |
| E04-T05 | Huella reproducible Node = navegador · M | E04-T02 | DONE | 2026-11-29 | 8570541 |   |
| E04-T06 | Golden PDF rasterizado · S | E04-T04 | DONE | 2026-11-29 | 5ffee8f |   |
| E04-T07 | Modo documento (carta) · M | E04-T02 | DONE | 2026-11-29 | f476e30 |   |
| E04-T08 | CLI de prueba física · S | E04-T04 | DONE | 2026-11-29 | 8ea9169 |   |
| E04-T09 | Prueba física en impresoras reales (Puerta G1) **(HUMANO)** · S | E04-T08, E00-T10 | TODO |   |   |   |
| E04-T10 | Relleno simétrico del título centrado · S | E04-T02 | TODO |   |   |   |
| E04-T11 | Cobertura del golden: VUELTO, impresora y control negativo · S | E04-T06 | TODO |   |   |   |
| E04-T12 | Trazabilidad del PDF: /ID, engineVersion y versión del renderer · S | E04-T05 | TODO |   |   |   |

## E05 · Backend base: inquilinos, autenticación, RLS, bitácora, archivos

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E05-T01 | Infraestructura transversal de la API · M | E00-T06, E01-T05, E01-T07 | TODO |   |   |   |
| E05-T02 | Prisma, migración inicial y RLS · L | E05-T01, E00-T04 | TODO |   |   |   |
| E05-T03 | Registro y verificación de correo · M | E05-T02 | TODO |   |   |   |
| E05-T04 | Inicio de sesión, tokens y sesiones · L | E05-T03 | TODO |   |   |   |
| E05-T05 | MFA TOTP y códigos de recuperación · M | E05-T04 | TODO |   |   |   |
| E05-T06 | Recuperación de contraseña · S | E05-T04 | TODO |   |   |   |
| E05-T07 | Servicio de bitácora · S | E05-T02 | TODO |   |   |   |
| E05-T08 | Perfil del notario · S | E05-T02 | TODO |   |   |   |
| E05-T09 | Almacenamiento cifrado de archivos · M | E05-T02 | TODO |   |   |   |
| E05-T10 | Parámetros de reglas desde la base de datos · S | E05-T02, E01-T02 | TODO |   |   |   |
| E05-T11 | Cierre de épica con revisión de seguridad · S | E05-T03, E05-T04, E05-T05, E05-T06, E05-T07, E05-T08, E05-T09, E05-T10 | TODO |   |   |   |

## E06 · Perfiles de hoja, libros de protocolo e instrumentos (API)

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E06-T01 | Incorporar las medidas reales al perfil de hoja del sistema · S | E00-T10 | TODO |   |   |   |
| E06-T02 | Perfiles de hoja (modelo, seed y endpoints) · M | E05-T02, E06-T01 | TODO |   |   |   |
| E06-T03 | Crear libro de protocolo con sus hojas · M | E06-T02, E01-T03, E02-T05 | TODO |   |   |   |
| E06-T04 | Panel del libro · M | E06-T03 | TODO |   |   |   |
| E06-T05 | Agregar hojas e inutilizar hojas · S | E06-T03 | TODO |   |   |   |
| E06-T06 | Estados del libro y job de vencimiento · S | E06-T04 | TODO |   |   |   |
| E06-T07 | Instrumentos: crear, listar, editar metadatos, eliminar borrador · M | E06-T06 | TODO |   |   |   |
| E06-T08 | Documento, versiones, maquetación en servidor y renglones DRAFT · L | E06-T07, E03-T09 | TODO |   |   |   |
| E06-T09 | Instrumento suspendido · S | E06-T08, E08-T05 | TODO |   |   |   |

## E07 · Aplicación web: estructura, libros y editor con vista de hoja

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E07-T01 | Estructura de la app, autenticación e i18n · L | E05-T06, E00-T09 | TODO |   |   |   |
| E07-T02 | Asistente inicial · M | E07-T01, E06-T03 | TODO |   |   |   |
| E07-T03 | Panel · M | E07-T02, E06-T04 | TODO |   |   |   |
| E07-T04 | Libros: lista y detalle con cuadrícula de hojas · M | E07-T03, E06-T05 | TODO |   |   |   |
| E07-T05 | Ajustes: notario, tipografía, perfiles de hoja · M | E07-T01, E06-T02 | TODO |   |   |   |
| E07-T06 | Editor TipTap · L | E07-T01, E06-T08 | TODO |   |   |   |
| E07-T07 | Web Worker de maquetación y fuentes · M | E07-T06, E03-T09 | TODO |   |   |   |
| E07-T08 | Vista de hoja (SVG) · L | E07-T07, E04-T10 | TODO |   |   |   |
| E07-T09 | Vínculo vista de hoja ↔ editor · M | E07-T08 | TODO |   |   |   |
| E07-T10 | Barra de tipografía, posición de inicio y advertencias · M | E07-T08 | TODO |   |   |   |
| E07-T11 | Responsive y móvil · M | E07-T10 | TODO |   |   |   |
| E07-T12 | Paridad visual SVG vs PDF · M | E07-T08, E04-T06 | TODO |   |   |   |

## E08 · Impresión, confirmación y congelamiento

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E08-T01 | Perfiles de impresora (API + UI) · M | E07-T05 | TODO |   |   |   |
| E08-T02 | Flujo de calibración · M | E08-T01, E08-T03 | TODO |   |   |   |
| E08-T03 | Trabajos de impresión y worker de render · L | E06-T08, E04-T05, E05-T09 | TODO |   |   |   |
| E08-T04 | Diálogo de impresión · M | E08-T03, E07-T10 | TODO |   |   |   |
| E08-T05 | Confirmación por cara y congelamiento transaccional · L | E08-T03 | TODO |   |   |   |
| E08-T06 | Impresión fallida · M | E08-T05, E08-T04 | TODO |   |   |   |
| E08-T07 | Verificación de la cadena del libro · S | E08-T05 | TODO |   |   |   |
| E08-T08 | Bloqueo de edición en caras congeladas · M | E08-T05, E07-T09 | TODO |   |   |   |
| E08-T09 | E2E del flujo de impresión · M | E08-T06, E08-T07, E08-T08, E08-T02 | TODO |   |   |   |

## E09 · Enmiendas, entrelíneas y testados

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E09-T01 | `layoutPatch` en el motor · M | E03-T13 | TODO |   |   |   |
| E09-T02 | Modelo y endpoints de enmiendas · M | E08-T05, E09-T01 | TODO |   |   |   |
| E09-T03 | Razón de salvado · M | E09-T02 | TODO |   |   |   |
| E09-T04 | Impresión del parche · S | E09-T02, E08-T03 | TODO |   |   |   |
| E09-T05 | Interfaz de enmiendas · M | E09-T03, E09-T04 | TODO |   |   |   |
| E09-T06 | Validar con notario el modo ENMENDADO y la razón **(HUMANO)** · S | E09-T05 | TODO |   |   |   |
| E09-T07 | E2E y cierre · S | E09-T05 | TODO |   |   |   |

## E10 · Clientes, representaciones y comparecientes

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E10-T01 | Modelo de clientes y búsqueda · M | E05-T02 | TODO |   |   |   |
| E10-T02 | Endpoints de clientes · M | E10-T01, E01-T04 | TODO |   |   |   |
| E10-T03 | Representaciones y personerías · S | E10-T02 | TODO |   |   |   |
| E10-T04 | Comparecientes en el instrumento con snapshot · M | E10-T03, E06-T07 | TODO |   |   |   |
| E10-T05 | Renderizador de generales · M | E10-T04, E02-T06 | TODO |   |   |   |
| E10-T06 | Interfaz de clientes · M | E10-T03, E07-T01 | TODO |   |   |   |
| E10-T07 | Supresión y anonimización · S | E10-T04 | TODO |   |   |   |
| E10-T08 | Insertar generales en el editor · S | E10-T05, E10-T06, E07-T06 | TODO |   |   |   |

## E11 · Plantillas inteligentes

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E11-T01 | Motor de plantillas en `@psv/domain` · L | E01-T06, E02-T06 | TODO |   |   |   |
| E11-T02 | Nodos de variable y condicional en TipTap · M | E07-T06, E11-T01 | TODO |   |   |   |
| E11-T03 | Modelo y endpoints de plantillas · M | E05-T02 | TODO |   |   |   |
| E11-T04 | Cargar plantillas semilla · S | E11-T03, E11-T01 | TODO |   |   |   |
| E11-T05 | Editor de plantillas · M | E11-T02, E11-T03 | TODO |   |   |   |
| E11-T06 | Crear instrumento desde plantilla · M | E11-T05, E10-T08 | TODO |   |   |   |
| E11-T07 | Guardar instrumento como plantilla · M | E11-T06 | TODO |   |   |   |

## E12 · Calculadora de costos e impuestos (`@psv/calc`)

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E12-T01 | Esquema y carga de tarifas versionadas · S | E00-T03 | TODO |   |   |   |
| E12-T02 | Fórmulas: ITBR, honorarios, IVA, retención, totales · M | E12-T01 | TODO |   |   |   |
| E12-T03 | Reglas de derechos CNR · M | E12-T01 | TODO |   |   |   |
| E12-T04 | API de cálculo y presupuestos · S | E12-T02, E12-T03, E05-T02 | TODO |   |   |   |
| E12-T05 | Pantalla Calculadora · M | E12-T04, E07-T01 | TODO |   |   |   |
| E12-T06 | Presupuesto en PDF · S | E12-T05, E04-T07 | TODO |   |   |   |

## E13 · Plazos, alertas, cierre e índice

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E13-T01 | Servicio de plazos · S | E06-T06, E05-T10 | TODO |   |   |   |
| E13-T02 | Alertas programadas por correo · M | E13-T01 | TODO |   |   |   |
| E13-T03 | Alertas en la interfaz · S | E13-T02, E07-T03 | TODO |   |   |   |
| E13-T04 | Índice del libro y borrador de razón de cierre · M | E08-T05, E04-T07 | TODO |   |   |   |
| E13-T05 | Datos para el índice electrónico de la CSJ · S | E13-T04 | TODO |   |   |   |
| E13-T06 | Lista de cierre y marcar entregado · S | E13-T04 | TODO |   |   |   |

## E14 · PWA, exportación, respaldo, observabilidad y despliegue

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E14-T01 | PWA instalable · S | E07-T11 | TODO |   |   |   |
| E14-T02 | Modo sin conexión y reimpresión · M | E14-T01, E08-T05 | TODO |   |   |   |
| E14-T03 | Exportación total del inquilino · M | E13-T04, E10-T07 | TODO |   |   |   |
| E14-T04 | Respaldo y restauración **(HUMANO)** · M | E06-T08 | TODO |   |   |   |
| E14-T05 | Observabilidad · M | E08-T03 | TODO |   |   |   |
| E14-T06 | Imágenes de producción y despliegue **(HUMANO)** · M | E14-T05 | TODO |   |   |   |
| E14-T07 | Runbook de incidentes y documentos legales base **(HUMANO)** · M | — | TODO |   |   |   |
| E14-T08 | Ejecución de la DoD de release · S | E14-T02, E14-T03, E14-T04, E14-T06, E14-T07, E09-T07, E11-T07, E12-T06, E13-T06 | TODO |   |   |   |

## E15 · Piloto con notarios

| ID | Tarea | Depende de | Estado | Fecha | Commit | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| E15-T01 | Materiales de incorporación · S | E14-T08 | TODO |   |   |   |
| E15-T02 | Eventos de producto y comentarios · M | E14-T08 | TODO |   |   |   |
| E15-T03 | Panel de métricas del piloto · M | E15-T02 | TODO |   |   |   |
| E15-T04 | Ejecución del piloto y encuesta (Puerta G3) **(HUMANO)** · S | E15-T01, E15-T03 | TODO |   |   |   |

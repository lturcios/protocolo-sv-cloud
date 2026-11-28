# ADR-0006 — Renglones congelados inmutables con huella encadenada

Estado: Aceptado · Fecha: 2026-11-27

## Decisión
- Tabla `instrument_lines` con estado `DRAFT | FROZEN`.
- Al confirmar la impresión de una cara: todos sus renglones pasan a `FROZEN` en una transacción, y se calcula `hash = sha256(canonicalJson(lineCore) + prevHash)` donde `prevHash` es el hash del renglón congelado anterior del **mismo libro** en orden (folio, cara FRENTE<VUELTO, renglón). El primero usa `prevHash = sha256("PSV-BOOK:" + bookId)`.
- `lineCore` = {bookId, folio, side, lineNo, text, styleRuns, engineVersion, instrumentId}. JSON canónico: claves ordenadas, sin espacios, números con 4 decimales.
- Un trigger de PostgreSQL impide `UPDATE` o `DELETE` sobre filas `FROZEN` (excepto columnas de metadatos no críticos listadas en el trigger: ninguna en MVP).
- Huella de cara (`sheet_side_prints.hash`) = sha256 de la concatenación de los hashes de sus renglones.

## Por qué
Trazabilidad del protocolo, reimpresión exacta de parches, base del "gemelo digital" (V3) y detección de manipulación.

## Verificación
Prueba de integración: intentar update/delete sobre renglón FROZEN falla; servicio `verifyBookChain(bookId)` detecta una alteración inyectada directamente en la base (con rol owner en la prueba).

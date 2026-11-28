# ADR-0007 — Código en inglés, términos notariales sin traducción forzada, interfaz en español

Estado: Aceptado · Fecha: 2026-11-27

## Decisión
- Identificadores, nombres de archivos, commits y comentarios técnicos: inglés.
- Conceptos notariales sin equivalente exacto se mantienen en español dentro de enums y valores: `Side.FRENTE`, `Side.VUELTO`, `AmendmentType.ENTRELINEADO | ENMENDADO | TESTADO`, `BookStatus.ABIERTO…`.
- Nombres de entidades en inglés según el glosario (`ProtocolBook`, `Sheet`, `Instrument`, `InstrumentLine`, `Party`, `Client`).
- Toda cadena visible al usuario: español de El Salvador, centralizada en `apps/web/src/i18n/es-SV.ts` (aunque no haya multi-idioma, facilita revisión).
- Documentación del proyecto: español.

## Verificación
Revisión en DoD de épica; regla de lint que prohíbe literales de texto JSX fuera de `i18n` en `features/` (permitido en pruebas).

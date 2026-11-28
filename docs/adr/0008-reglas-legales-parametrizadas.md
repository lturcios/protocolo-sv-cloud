# ADR-0008 — Reglas legales, plazos y tarifas como datos versionados

Estado: Aceptado · Fecha: 2026-11-27

## Contexto
La normativa salvadoreña relevante cambia (dos prórrogas del protocolo digital, ley antilavado nueva con reglamento pendiente, reforma de datos personales). Varias reglas no están confirmadas.

## Decisión
- Las reglas parametrizables viven en `packages/domain/src/rules/rule-params.ts` (valores por defecto) y pueden sobreescribirse por configuración del sistema en base de datos (`system_rule_params`, sin `tenant_id`, solo lectura para inquilinos).
- Cada parámetro: `key`, `value`, `unit`, `effectiveFrom`, `effectiveTo?`, `sourceRef` (LR-/DR-), `verified: boolean`, `notes`.
- Las tarifas (CNR, ITBR, IVA, retención) viven en `packages/calc/src/tariffs/*.json` con el mismo esquema + tablas, y se cargan a `system_tariffs`.
- La interfaz muestra "pendiente de verificación" cuando `verified=false`.

## Verificación
Prueba que falla si un número mágico legal (15, 25, 0.03, 28571.43, 0.13, 0.10) aparece en código de `apps/` fuera de pruebas (regla eslint personalizada o grep en CI).

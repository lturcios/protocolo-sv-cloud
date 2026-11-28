# Índice de documentación

| # | Documento | Propósito | Dueño de cambios |
| --- | --- | --- | --- |
| 01 | [GOALS](01-GOALS.md) | Visión, metas, no-metas, métricas, principios | Luis |
| 02 | [PRD](02-PRD.md) | Personas, problemas, alcance del MVP, historias de usuario | Luis |
| 03 | [SRS](03-SRS.md) | Requisitos funcionales (FR-) y no funcionales (NFR-) verificables | Luis + Claude |
| 04 | [ARCHITECTURE](04-ARCHITECTURE.md) | Monorepo, módulos, flujos, despliegue, dependencias aprobadas | Claude (con ADR) |
| 05 | [DATA-MODEL](05-DATA-MODEL.md) | Entidades, campos, índices, RLS, huellas | Claude (con ADR) |
| 06 | [LAYOUT-ENGINE-SPEC](06-LAYOUT-ENGINE-SPEC.md) | Algoritmo e invariantes del motor de maquetación | Claude (con ADR) |
| 07 | [DOMAIN-RULES](07-DOMAIN-RULES.md) | Reglas notariales DR-xxx | Luis (validar con notarios) |
| 08 | [LEGAL-REGISTER](08-LEGAL-REGISTER.md) | Normas LR-xxx con certeza y fuente | Luis |
| 09 | [CALCULATIONS-SPEC](09-CALCULATIONS-SPEC.md) | Fórmulas de costos, impuestos y honorarios | Claude + Luis |
| 10 | [UX-SPEC](10-UX-SPEC.md) | Pantallas, navegación, estados, textos | Claude + Luis |
| 11 | [SECURITY-PRIVACY](11-SECURITY-PRIVACY.md) | Amenazas, controles, datos personales | Claude |
| 12 | [TEST-STRATEGY](12-TEST-STRATEGY.md) | Tipos de prueba, golden files, cobertura | Claude |
| 13 | [DOD](13-DOD.md) | Definition of Done por tarea, épica y release | Luis |
| 14 | [ROADMAP](14-ROADMAP.md) | Fases, puertas de decisión, V2 y V3 | Luis |
| 15 | [OPEN-QUESTIONS](15-OPEN-QUESTIONS.md) | Lo que no sabemos y cómo resolverlo | Luis + Claude |
| 16 | [GLOSSARY](16-GLOSSARY.md) | Vocabulario notarial ↔ nombres en código | Claude |
| 17 | [CONVENTIONS](17-CONVENTIONS.md) | Estilo, nombres, ramas, commits, errores | Claude |
| — | [adr/](adr/README.md) | Decisiones de arquitectura | Claude (Luis aprueba) |
| — | [references/](references/) | Análisis de viabilidad y benchmark | Luis |

Reglas de mantenimiento:
- Si una tarea cambia un comportamiento descrito aquí, la misma tarea actualiza el documento (parte de la DoD).
- IDs (FR-, NFR-, DR-, LR-, OQ-, ADR-) nunca se reutilizan; si algo se elimina se marca `Retirado`.
- Fecha de última revisión del registro legal: ver encabezado de `08-LEGAL-REGISTER.md`. Debe revisarse cada 90 días.

---
name: psv-notarial-domain
description: Reglas del dominio notarial salvadoreño para Protocolo SV Cloud (libro de protocolo, folios, frente/vuelto, renglones, plazos, enmiendas, razones, generales, letras). Úsala en cualquier tarea que toque packages/domain, libros, instrumentos, plazos, enmiendas, plantillas, clientes o textos legales de la interfaz.
---

# Dominio notarial

## Fuentes de verdad (no inventes)
1. `docs/07-DOMAIN-RULES.md` — reglas DR-xxx con certeza.
2. `docs/08-LEGAL-REGISTER.md` — normas LR-xxx con fuente.
3. `docs/15-OPEN-QUESTIONS.md` — lo que no sabemos y su valor por defecto.
4. `docs/16-GLOSSARY.md` — nombres en código.

Si necesitas una regla que no está: NO la supongas. Crea una OQ nueva (siguiente número), usa un valor parametrizado conservador, márcalo `verified:false`, y avisa a Luis al cerrar la tarea.

## Modelo mental
- Un **libro** tiene N **hojas** (folio 1..N). Cada hoja tiene **FRENTE** y **VUELTO**. Cada cara tiene `lineCount` renglones.
- Orden total de posiciones: (folio asc, FRENTE antes que VUELTO, renglón asc). Implementa `comparePositions` y `nextPosition` en `@psv/domain` y úsalos en todas partes.
- Un **instrumento** ocupa un rango continuo de posiciones, empieza donde terminó el anterior (dejando los renglones reservados para firmas dentro del propio instrumento).
- Imprimir una cara y confirmarla la **congela**: inmutable, con hash encadenado.
- Correcciones posteriores = **enmiendas** (ENTRELINEADO, ENMENDADO, TESTADO) + razón de salvado antes de firmas.

## Reglas que más se olvidan
- Mínimo 25 hojas por libro (DR-001) → mensaje con cita del Art. 17.
- Hojas inutilizadas nunca vuelven a LIBRE y el motor las salta (DR-006).
- Edad a la fecha de otorgamiento, no a hoy (DR-062).
- Generales y razones son **plantillas editables**, nunca texto fijo en código (DR-051, DR-061).
- Plazos: siempre mostrar fuente y certeza (DR-010/011/012).

## Parámetros (ADR-0008)
`packages/domain/src/rules/rule-params.ts`:
```ts
export const RULE_PARAMS = {
  'book.minSheets':            { value: 25, sourceRef: 'DR-001/LR-001', verified: true },
  'book.validity':             { value: { years: 1, lastDayRule: 'DAY_BEFORE_ANNIVERSARY' }, sourceRef: 'DR-010', verified: false },
  'digitalDelivery':           { value: { days: 15, dayType: 'CALENDAR' }, sourceRef: 'DR-011/LR-004', verified: false },
  'testimonyWindow':           { value: { extraDays: 15 }, sourceRef: 'DR-012', verified: false },
  'signature.reservedLines':   { value: 8, sourceRef: 'DR-020', verified: false },
  'digitalDelivery.scanDpi':   { value: 200, sourceRef: 'DR-013/LR-005', verified: true },
} as const;
```

## Textos en la interfaz
- Prohibido: "cumple con la Corte", "aprobado por la CSJ", "garantizado".
- Correcto: "Según el Art. 17 de la Ley de Notariado…", "Plazo calculado según el Art. 23 (pendiente de verificación del cómputo de días)".

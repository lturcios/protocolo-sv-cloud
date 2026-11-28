---
description: Revisa que un cambio no codifique reglas legales sin respaldo
argument-hint: "[ruta o ID de tarea]"
---

Carga la skill `psv-notarial-domain` y lanza el subagente `notarial-reviewer` sobre `$ARGUMENTS` (o sobre el diff actual si no hay argumento).

Debe comprobar:
1. Cada plazo, tarifa, porcentaje, texto de razón notarial o requisito legal del código o la UI tiene referencia a `docs/07-DOMAIN-RULES.md` (regla `DR-xxx`) o `docs/08-LEGAL-REGISTER.md` (norma `LR-xxx`).
2. Los valores inciertos están parametrizados y marcados `verified: false`, y existen en `docs/15-OPEN-QUESTIONS.md`.
3. Ningún texto de la interfaz promete cumplimiento legal ("cumple con la Corte", "aprobado por la CSJ").
4. Los textos legales visibles muestran la fuente y la fecha de vigencia cuando son cálculos.

Entrega una lista de hallazgos con archivo:línea y la corrección propuesta.

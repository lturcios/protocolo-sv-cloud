# E11 · Plantillas inteligentes

**Objetivo de la épica:** biblioteca de plantillas con variables y cláusulas condicionales, versionadas, con semillas marcadas como borrador técnico, y creación de instrumentos desde plantilla.
**Rama:** `feat/E11-plantillas` · **Requisitos:** FR-TPL-01..05 · **Revisión:** `notarial-reviewer`.

---

### E11-T01 — Motor de plantillas en `@psv/domain`
- **Objetivo:** `resolveTemplate(pmDoc, variablesSchema, context)` → ProseMirror resuelto; sintaxis `{{ruta.campo}}`, `{{ruta.campo|letras}}`, `{{ruta.campo|dinero}}`, `{{ruta.campo|fecha}}`, bloques `{{#si expr}}…{{/si}}` con operadores `existe`, `==`, `!=`, `>`, `<`.
- **Por qué:** FR-TPL-01/02; sin `eval` ni código arbitrario.
- **Refs:** FR-TPL-01, FR-TPL-02
- **Depende de:** E01-T06, E02-T06
- **Skills:** psv-notarial-domain, psv-num-letras, psv-testing
- **Tamaño:** L · **HUMANO:** no
- **Pasos sugeridos:** parser propio con gramática mínima y errores con posición; filtros mapeados a `@psv/num-letras`.
- **Criterios de aceptación:**
  1. Variable obligatoria faltante → error `PSV-TPL-001` con el nombre de la variable.
  2. `{{#si inmueble.hipoteca existe}}` incluye/excluye el bloque correctamente.
  3. `{{precio|dinero}}` con "25000.50" produce el texto de E02-T03 CA1.
  4. Expresiones no reconocidas producen error con posición; nunca se ejecuta código.
  5. Propiedad: resolver una plantilla sin variables devuelve el mismo documento.
- **DoD específica:** `dod-verifier` (tamaño L).
- **Verificación:** `pnpm --filter @psv/domain test -- template`

### E11-T02 — Nodos de variable y condicional en TipTap
- **Objetivo:** extensiones `variable` (átomo inline con chip) y `conditional` (bloque con expresión) + paleta para insertarlos.
- **Por qué:** edición visual de plantillas.
- **Refs:** skill psv-frontend-react §Editor
- **Depende de:** E07-T06, E11-T01
- **Skills:** psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Serializar y volver a cargar conserva variables y condicionales.
  2. En la vista de hoja de una plantilla se muestran con datos de ejemplo.
- **DoD específica:** —
- **Verificación:** `pnpm --filter web test -- template-nodes`

### E11-T03 — Modelo y endpoints de plantillas
- **Objetivo:** modelo `Template` + migración + RLS (semillas con `tenant_id NULL`) + CRUD + versionado.
- **Por qué:** FR-TPL-02, FR-TPL-05.
- **Refs:** docs/05
- **Depende de:** E05-T02
- **Skills:** psv-backend-nestjs, psv-prisma-rls
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Editar una plantilla crea `version+1`; instrumentos guardan `templateVersion`.
  2. Semillas visibles para todos y no editables; "Duplicar" crea copia propia.
- **DoD específica:** prueba RLS.
- **Verificación:** `pnpm --filter api test -- templates`

### E11-T04 — Cargar plantillas semilla
- **Objetivo:** seed desde `fixtures/templates-seed/*.json` (validadas con zod) con `isDraftTechnical: true`.
- **Por qué:** FR-TPL-03.
- **Refs:** FR-TPL-03
- **Depende de:** E11-T03, E11-T01
- **Skills:** psv-notarial-domain
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Todas las semillas resuelven sin errores con `fixtures/templates-seed/_context-ejemplo.json`.
  2. Cada semilla muestra la etiqueta "Borrador técnico – requiere revisión notarial".
- **DoD específica:** `notarial-reviewer`.
- **Verificación:** `pnpm --filter api test -- seed.templates`

### E11-T05 — Editor de plantillas
- **Objetivo:** P-10: biblioteca, editor con declaración de variables (nombre, tipo, obligatorio, origen) y vista previa con datos de ejemplo.
- **Por qué:** US-08.
- **Refs:** docs/10 P-10
- **Depende de:** E11-T02, E11-T03
- **Skills:** psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Una variable usada pero no declarada se marca en rojo.
  2. La vista previa usa la maquetación real.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep template-editor`

### E11-T06 — Crear instrumento desde plantilla
- **Objetivo:** al crear un instrumento con plantilla, formulario generado desde `variablesSchema` (comparecientes desde clientes, campos libres), resolución y apertura del editor con el texto resuelto.
- **Por qué:** G-03 (velocidad).
- **Refs:** FR-EDIT-01, FR-TPL-02
- **Depende de:** E11-T05, E10-T08
- **Skills:** psv-frontend-react, psv-notarial-domain
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Crear una compraventa de inmueble desde la semilla con 2 comparecientes tarda < 3 min en la prueba guiada (registrar tiempo).
  2. Campos obligatorios vacíos bloquean la generación con mensajes claros.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep from-template`

### E11-T07 — Guardar instrumento como plantilla
- **Objetivo:** FR-TPL-04: detectar valores de comparecientes y montos y proponer reemplazo por variables.
- **Por qué:** los notarios ya tienen sus "machotes".
- **Refs:** FR-TPL-04
- **Depende de:** E11-T06
- **Skills:** psv-frontend-react, psv-notarial-domain
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Los nombres y documentos de los comparecientes se proponen como variables.
  2. El usuario puede aceptar o rechazar cada sugerencia.
- **DoD específica:** Engram `status/epics/E11`.
- **Verificación:** `pnpm -w e2e --grep save-as-template`

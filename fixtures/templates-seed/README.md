# Plantillas semilla — BORRADOR TÉCNICO

> **Requieren revisión notarial antes de usarse con clientes reales.** Son estructuras de ejemplo para probar el motor de plantillas, no modelos jurídicos validados.

Formato de cada archivo JSON:
- `name`, `category`, `isDraftTechnical: true`
- `variablesSchema`: lista de `{ name, type: 'text'|'money'|'date'|'time'|'party'|'parties'|'number'|'boolean', required, source: 'party'|'free'|'notary'|'instrument' , label }`
- `source`: texto con marcado mínimo que el seed (E11-T04) convierte a ProseMirror:
  - párrafos separados por una línea en blanco;
  - `**texto**` = negrita; `__texto__` = subrayado;
  - variables `{{ruta}}` y filtros `{{ruta|letras}}`, `{{ruta|dinero}}`, `{{ruta|fecha}}`, `{{ruta|hora}}`, `{{ruta|generales}}`;
  - condicionales `{{#si expr}} … {{/si}}`;
  - repetición para listas de comparecientes: `{{#cada comparecientes.vendedores}} … {{/cada}}` (el motor E11-T01 debe soportar `cada` además de `si`; si se decide no soportarlo, sustituir por `generales_lista`).
- `_context-ejemplo.json`: datos ficticios para resolver todas las semillas en pruebas. `{"$ref": "<ruta>"}` significa "usar el objeto `client` de ese archivo". Todos los DUI de ejemplo tienen dígito verificador válido (DR-060).

# Casos de referencia de `@psv/num-letras`

Formato: CSV separado por **punto y coma** (`;`), primera fila de encabezado.
- `funcion`: `toWords` | `money` | `date` | `time` | `age` | `digits` | `folio`.
- `entrada`: número, monto decimal, fecha ISO, hora `HH:MM`, `nacimiento@fecha` para edad, documento.
- `opciones`: lista `clave=valor` separada por comas (vacío = opciones por defecto).
- `esperado`: texto exacto.

Valores por defecto: minúsculas; centavos `FRACTION`; sin centavos no se agrega nada; `firstDay=uno`; guion se lee "guion".
Si un caso parece incorrecto, no se modifica sin aprobación de Luis (se anota en el ODD).

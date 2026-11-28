# Medición del papel protocolo — plantilla (E00-T10)

Resuelve **OQ-017** (medidas reales) y **OQ-019** (serie impresa). Copia este archivo como
`fixtures/sheet-profiles/MEDICION-AAAA-MM-DD.md` (fecha de la medición), llénalo y guarda los escaneos.
Claude calculará después los promedios y la tolerancia entre hojas.

## Qué necesitas

- 3 hojas de papel protocolo **vigentes, sin usar y de distinto paquete o pliego** si es posible.
- Regla metálica milimétrica o, mejor, un calibrador (pie de rey). Anota con **un decimal** (p. ej. `40.5`).
- Buena luz y una superficie plana. Mide siempre desde el **borde físico de la hoja**, no desde marcas impresas.

## Convenciones (léelas antes de medir)

- **Frente** = la cara que se escribe primero (la que lleva el número de folio arriba). **Vuelto** = la cara de atrás.
- "Borde superior" = canto de arriba de la hoja, con la hoja en posición de lectura.
- **Renglón** = cada línea horizontal impresa sobre la que se escribe. Mide hasta la **línea impresa** (ahí se apoya el texto).
- **Margen izquierdo**: distancia del borde izquierdo de la hoja al punto donde empieza el área de escritura
  (línea vertical impresa o, si no hay, el inicio de las líneas horizontales).
- **Margen derecho**: distancia del borde derecho de la hoja al punto donde termina el área de escritura.
- Si una medida no aplica o no se puede tomar, escribe `N/A` y explica en Observaciones.

## Paso a paso (por cada hoja)

1. Mide el **ancho** y el **alto** de la hoja.
2. Con el **frente** hacia arriba:
   1. Cuenta los renglones.
   2. Mide del borde superior a la **línea 1**.
   3. Mide del borde superior a la **última línea**.
   4. Mide el margen izquierdo y el margen derecho del área de escritura.
3. Da vuelta a la hoja (**vuelto**) y repite el paso 2.
4. Anota si hay **serie o numeración impresa**, dónde está (esquina, arriba al centro…) y su formato (p. ej. `A 0123456`).
5. Si notas que la distancia entre líneas **no es pareja**, mide del borde superior a **cada** línea en la tabla opcional.

## Tabla 1 — Medidas por hoja (mm)

| Medida | Hoja 1 | Hoja 2 | Hoja 3 |
| --- | --- | --- | --- |
| Ancho de la hoja |  |  |  |
| Alto de la hoja |  |  |  |
| **Frente** · número de renglones |  |  |  |
| Frente · borde superior → línea 1 |  |  |  |
| Frente · borde superior → última línea |  |  |  |
| Frente · margen izquierdo |  |  |  |
| Frente · margen derecho |  |  |  |
| **Vuelto** · número de renglones |  |  |  |
| Vuelto · borde superior → línea 1 |  |  |  |
| Vuelto · borde superior → última línea |  |  |  |
| Vuelto · margen izquierdo |  |  |  |
| Vuelto · margen derecho |  |  |  |

## Tabla 2 — Serie / numeración impresa (OQ-019)

| Pregunta | Hoja 1 | Hoja 2 | Hoja 3 |
| --- | --- | --- | --- |
| ¿Tiene serie o numeración impresa? (sí/no) |  |  |  |
| ¿En qué cara y en qué posición? |  |  |  |
| Texto exacto de la serie |  |  |  |

## Tabla 3 — Diferencias entre frente y vuelto

| Pregunta | Respuesta |
| --- | --- |
| ¿Los márgenes del vuelto son el espejo del frente (izquierdo ↔ derecho)? |  |
| ¿Tienen el mismo número de renglones? |  |
| ¿Hay algo impreso en una cara que no esté en la otra (escudo, folio, leyenda)? |  |

## Tabla 4 (opcional) — Posición de cada línea, solo si el interlineado no es parejo

Distancia en mm desde el borde superior hasta cada línea, en la **Hoja 1**.

| Línea | Frente | Vuelto |
| --- | --- | --- |
| 1 |  |  |
| 2 |  |  |
| 3 |  |  |
| … (agrega filas hasta la última línea) |  |  |

## Escaneos

- **Resolución 300 dpi, a color**, **sin recorte automático** ni "mejora de documento".
- Pon una **regla visible** junto a la hoja dentro del área escaneada (sirve para comprobar la escala).
- Escanea la hoja completa, con los cuatro bordes visibles.
- Guarda los archivos así:
  - `fixtures/sheet-profiles/scans/frente.png`
  - `fixtures/sheet-profiles/scans/vuelto.png`

## Observaciones

<!-- Cualquier cosa rara: hojas cortadas distinto, líneas torcidas, tinta corrida, etc. -->

## Resultado (lo completa Claude)

<!-- Promedios, tolerancia máxima entre hojas y comparación con protocolo-sv-default.json.
     Si la tolerancia entre hojas supera 0.5 mm se registra como riesgo en Engram (domain/papel-protocolo). -->

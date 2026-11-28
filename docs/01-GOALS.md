# 01 — Metas del producto

## Visión

Ser el sistema operativo del despacho notarial salvadoreño: desde la redacción exacta sobre papel protocolo hasta el control del libro, los plazos, los costos y (en fases siguientes) la entrega digital a la Corte y la facturación.

## Promesa del MVP

> **"Nunca más repites una hoja de protocolo y siempre sabes dónde va tu libro."**

Todo lo que no sirve a esta promesa queda para V2.

## Metas (MVP)

| ID | Meta | Medida de éxito | Cómo se mide |
| --- | --- | --- | --- |
| G-01 | Fidelidad de impresión | 0 hojas repetidas por error de posición en ≥ 95% de las impresiones del piloto | Encuesta de cierre + registro de "impresión fallida" en la app |
| G-02 | Control del libro | El notario conoce siempre folio, cara y renglón de inicio del siguiente instrumento | Panel del libro; 0 discrepancias reportadas en piloto |
| G-03 | Velocidad de redacción | Escritura desde plantilla en menos de la mitad del tiempo que en Word | Cronometraje con 5 notarios piloto |
| G-04 | Cálculo confiable | Presupuesto CNR + ITBR + honorarios + IVA en < 1 minuto | Prueba guiada |
| G-05 | Plazos sin sorpresas | Alertas de vencimiento del libro y entrega digital recibidas a tiempo | Registro de notificaciones |
| G-06 | Disposición a pagar | ≥ 60% de pilotos pagaría el precio de lista | Encuesta al final del piloto (puerta G3) |
| G-07 | Base técnica sólida | Aislamiento por inquilino probado, respaldo restaurado con éxito, motor determinista | Pruebas automáticas + simulacro |

## No-metas (MVP)

- No es un sistema de gestión documental general ni un procesador de textos libre.
- No integra firma electrónica, DTE, IA generativa, multiusuario, portal del cliente ni antilavado (V2+).
- No envía nada a la Corte Suprema ni al CNR automáticamente.
- No da asesoría legal; es una herramienta de apoyo al notario.

## Principios de producto

1. **El notario manda.** El sistema propone; el notario confirma todo lo que va al protocolo.
2. **Cero sorpresas en papel.** Antes de imprimir en protocolo se puede imprimir una prueba en papel bond.
3. **No cambiar hábitos de golpe.** Pegar desde Word debe funcionar desde el día uno.
4. **Transparencia legal.** Cada cálculo y plazo muestra su fuente y fecha de vigencia.
5. **Funciona en el despacho real.** Conexiones inestables, impresoras de inyección de tinta, computadoras modestas, celular para consultar.

## Personas objetivo (resumen; detalle en PRD)

- **Notaria con volumen** (prioridad 1): inmuebles, vehículos, poderes; 10–40 instrumentos/mes.
- **Notario nuevo** (prioridad 1): recién autorizado, inseguro con formalidades.
- **Asistente del despacho** (prioridad 2, en V2 con multiusuario).

# 14 — Hoja de ruta

Fechas tentativas; las puertas deciden, no el calendario.

| Fase | Periodo | Contenido | Puerta de salida |
| --- | --- | --- | --- |
| 0 · Validación | dic 2026 – ene 2027 | Medir hojas reales (de notarios conocidos de Luis), PoC del motor en 3 impresoras, nómina de notarios, consultas puntuales a notarios solo si bloquean | **G1**: perfil de hoja medido y PoC con desviación ≤ 0.5 mm |
| 1 · MVP | feb – abr 2027 | Épicas E00–E14 | **G2**: 0 hojas corridas en pruebas internas + DoD release |
| 2 · Piloto | may – jun 2027 | 10–15 notarios, Zona Oriental primero, épica E15 | **G3**: ≥ 60% pagaría el precio de lista |
| 3 · V2 comercial | jul – dic 2027 | Testimonios, Paquete Corte, DTE (Facturación SV), validador Art. 32, multiusuario, antilavado, portal y agenda | Métricas de retención |
| 4 · V3 | 2028 | IA asistida, calibración por foto, gemelo digital, notario en el exterior, analítica | — |

## Orden de épicas del MVP

E00 → E01 → E02 → E03 → E04 → E05 → E06 → E07 → E08 → E09 → E10 → E11 → E12 → E13 → E14 → (piloto) E15.
E02 (letras) y E12 (cálculo, parte de paquete) pueden adelantarse en paralelo porque no tienen dependencias fuertes.

## Notas de Luis incorporadas (2026-11-27)
- Cuenta con notarios de los tres perfiles para consultas puntuales; se consultan solo si no hay forma de decidir con fuentes confiables.
- Puede conseguir hojas de protocolo reales para medición y prueba física.
- La consulta escrita a la Sección del Notariado sobre PDF ensamblados por software se hará cuando llegue la V2 si no hay fuente confiable antes.
- Firma electrónica: hoy los notarios firman con software PDF y la "Plataforma UKC"; los enlaces a API del BCR no funcionan. Integración de firma queda en V2+ sujeta a OQ-005.

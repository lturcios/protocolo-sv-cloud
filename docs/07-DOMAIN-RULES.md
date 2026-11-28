# 07 — Reglas de dominio notarial (DR)

Cada regla tiene: enunciado, fuente (LR- o "práctica"), certeza (Alta / Media / Baja), cómo se implementa y pregunta abierta si aplica.
**Regla de oro**: lo que tenga certeza Media o Baja se implementa parametrizado y con texto configurable.

> No somos notarios. Estas reglas resumen la ley y la práctica observada (incluido el producto TestimonIA). Las de certeza Media/Baja se validan con los notarios de confianza de Luis **solo cuando una tarea lo requiera** (ver OQ correspondiente).

## A. Libro de protocolo y hojas

| ID | Regla | Fuente | Certeza | Implementación |
| --- | --- | --- | --- | --- |
| DR-001 | El libro se forma con hojas de papel sellado de numeración correlativa, **mínimo 25**, foliadas con letras en la esquina superior derecha | LR-001 | Alta | Validación al crear libro (FR-BOOK-01); `Sheet.folioWords` = folio en letras mayúsculas ("UNO") |
| DR-002 | Autoriza el libro la Sección del Notariado (si el notario reside en la capital) o el juez de primera instancia competente de su domicilio (fuera de ella) | LR-002 | Alta | Campo `authority` texto libre con dos sugerencias |
| DR-003 | Cada hoja tiene frente y vuelto, y ambos se usan; el texto continúa del frente al vuelto y del vuelto al frente del folio siguiente | Práctica | Alta | Motor §6.5 |
| DR-004 | Pueden agregarse hojas legalizadas a un libro en formación cuando sean necesarias para terminar un instrumento | LR-001 (Arts. 17 y 20, según doctrina) | Media | FR-BOOK-03; sin restricción de cantidad en MVP |
| DR-005 | Las hojas agotadas o vencidas se presentan encuadernadas y empastadas formando libro | LR-003 | Alta | Solo informativo (checklist de cierre) |
| DR-006 | Una hoja de protocolo no puede sustituirse por otra; si se daña o se imprime mal, queda inutilizada | Práctica | Media | `Sheet.status = INUTILIZADA` + motivo; tratamiento en cierre: OQ-010 |

## B. Plazos

| ID | Regla | Fuente | Certeza | Implementación |
| --- | --- | --- | --- | --- |
| DR-010 | El libro tiene **un año de vigencia** desde su autorización; después no se autorizan instrumentos en él | LR-003 | Alta (plazo) / Baja (cómputo del último día) | Parámetro `book.validity` = `{years:1, lastDayRule:'DAY_BEFORE_ANNIVERSARY'}` con alternativa `'ANNIVERSARY'`; `verified:false` (OQ-001) |
| DR-011 | Dentro de los **15 días** siguientes al agotamiento o al vencimiento, entregar a la Sección del Notariado documento electrónico con firma electrónica certificada del libro y sus anexos | LR-004, LR-005 | Alta (plazo) / Baja (días calendario o hábiles) | Parámetro `digitalDelivery.days=15`, `dayType:'CALENDAR'` con alternativa `'BUSINESS'`; `verified:false` (OQ-007) |
| DR-012 | El notario extiende testimonios durante la vigencia del libro y dentro de los **15 días hábiles** siguientes a la fecha en que caduca; la facultad termina al entregar el documento electrónico del libro. Después los extiende la Sección del Notariado | LR-003, LR-006, LR-009 | Alta (plazo, Decreto 788) / Media (cierre por entrega) | Parámetro `testimonyWindow` = `{extraDays:15, dayType:'BUSINESS'}`, `verified:true`; `computeBookDeadlines` recibe `deliveredAt` y toma la fecha más temprana |
| DR-013 | Entrega digital: PDF a **200 dpi exactos**; anexos en un segundo PDF; firma electrónica después de la firma autógrafa de cierre; índice electrónico en el EEUA o app Notariado Móvil | LR-005 | Alta (texto del acuerdo) | V2 (Paquete Corte). En MVP solo se informa en el checklist de cierre |

Notas de cómputo de plazos (`computeBookDeadlines`, E01-T03):

- **Fin de vigencia** = último día para autorizar instrumentos (DR-010). La entrega digital (DR-011) cuenta desde el agotamiento o desde el fin de vigencia, lo que ocurra primero; el plazo vence el día N después (calendario) o el N-ésimo día hábil después (`BUSINESS`: sin sábados, domingos ni feriados configurados). El fin de testimonios (DR-012, LR-009) es el `extraDays`-ésimo día hábil después del fin de vigencia (sin sábados, domingos ni feriados configurados), o la fecha de entrega del documento electrónico si es anterior. Agotar el libro no termina la facultad; entregarlo sí.
- **29 de febrero:** un libro autorizado el 29 de febrero tiene su aniversario el 28 de febrero del año siguiente (no bisiesto). Con `DAY_BEFORE_ANNIVERSARY`, el último día es el 27 de febrero (p. ej. 2028-02-29 → 2029-02-27); con `ANNIVERSARY`, el 28.
- Un plazo calendario que cae en fin de semana o feriado no se corre (OQ-022). Los parámetros se resuelven con la fecha actual (OQ-021).
- La lista de feriados empieza vacía y es configurable; cargar el calendario oficial es una mejora pendiente.
- Un `exhaustedAt` posterior al último día para autorizar no cambia el resultado: la entrega digital cuenta desde el fin de vigencia (lo que ocurra primero). No se rechaza porque el dato puede venir de un registro histórico; la validación de coherencia corresponde a quien registra el agotamiento (E06).
- Pendientes registrados (E01, revisión notarial): vigencia de la entrega digital y de los 200 dpi para libros antiguos (OQ-023), testimonios tras el agotamiento (OQ-024), si el plazo de 15 días excluye el día del agotamiento (OQ-025) y la alternativa del 1 de marzo para un aniversario de 29 de febrero (OQ-001).

## C. Instrumentos

| ID | Regla | Fuente | Certeza | Implementación |
| --- | --- | --- | --- | --- |
| DR-015 | Los instrumentos se numeran correlativamente dentro del libro | Práctica | Alta | Número asignado al crear; solo se libera si es el último y está en borrador |
| DR-016 | La escritura matriz debe reunir los requisitos del Art. 32 de la Ley de Notariado (incluidas las firmas de otorgantes, testigos cuando corresponda y del notario) | LR-007 | Alta | V2: validador. MVP: plantillas incluyen los bloques; checklist manual antes de imprimir la última cara |
| DR-017 | Un instrumento puede quedar sin concluir ("suspendido"); el siguiente instrumento empieza después de él | Práctica | Media | Estado `SUSPENDIDO`; razón de suspensión con plantilla configurable (OQ-012) |

## C2. Cierre del libro

| ID | Regla | Fuente | Certeza | Implementación |
| --- | --- | --- | --- | --- |
| DR-030 | Las hojas inutilizadas se registran con su motivo y se mencionan en la razón de cierre | Práctica | Baja | `Sheet.voidReason`; variable `{{hojas_inutilizadas}}` en la plantilla de cierre (OQ-010) |
| DR-031 | El libro se cierra con una razón del notario (Art. 21) que relaciona, al menos, número de libro, folios utilizados, número de instrumentos, lugar y fecha | LR-003 (Art. 21) | Media (contenido exacto por confirmar) | Plantilla editable en Ajustes > Razones, `verified:false` (OQ-011) |

## D. Formato del texto

| ID | Regla | Fuente | Certeza | Implementación |
| --- | --- | --- | --- | --- |
| DR-020 | Se reservan renglones al final del instrumento para las firmas; TestimonIA deja 8 renglones para 3 firmas | Práctica | Media | `ProtocolBook.reservedSignatureLines` (por defecto 8) editable por instrumento |
| DR-040 | Los espacios en blanco al final de renglón se cubren (guiones o línea) para impedir agregados | Práctica generalizada | Media | `blankFill` por defecto `DASHES`, configurable (OQ-002) |
| DR-041 | Los títulos centrados, si se usan, se rellenan de forma simétrica | Práctica | Baja | `CENTER` + relleno simétrico, configurable |
| DR-042 | Las cantidades, fechas, horas y números de documento se expresan en letras | Práctica generalizada | Alta | `@psv/num-letras` + variables `*_letras` |

## E. Correcciones

| ID | Regla | Fuente | Certeza | Implementación |
| --- | --- | --- | --- | --- |
| DR-050 | Las correcciones (entrelíneas, enmiendas, testados) deben salvarse al final del instrumento antes de las firmas | Práctica (TestimonIA) | Media | FR-AMD-03 |
| DR-051 | Formato de la razón de salvado (por defecto): `Entrelineado: «{texto}» Vale. Enmendado: «{texto}» Vale. Testado: «{texto}» No vale.` Las partes se omiten si no hay correcciones de ese tipo; varias correcciones del mismo tipo se separan con " – " | Práctica | Baja | Plantilla editable por notario en Ajustes; OQ-003 |
| DR-052 | Lo enmendado no se borra: el texto original queda visible | Práctica | Media | ENMENDADO = testado del original + texto corregido (configurable, OQ-003) |

## F. Personas y documentos

| ID | Regla | Fuente | Certeza | Implementación |
| --- | --- | --- | --- | --- |
| DR-060 | DUI: 8 dígitos, guion, 1 dígito verificador. Verificador: suma de cada uno de los 8 dígitos por los pesos 9,8,7,6,5,4,3,2; `v = (10 - (suma mod 10)) mod 10`. El número 00000000 nunca se emitió: el primer DUI fue 00000001-8, así que `00000000-0` se rechaza aunque su verificador cuadre (Luis, dueño del producto, 2026-11-28). `duiIssue` distingue el motivo: `ZERO_NUMBER` **impide** el ingreso ("no debería permitirse el ingreso de un DUI con el número 00000000-0", Luis); `CHECK_DIGIT` solo muestra advertencia, como dice esta regla | Algoritmo de uso público; comprobado con 7 DUI reales (2026-11-28) | Alta | `isValidDui()` en `@psv/domain`; la validación muestra advertencia, no bloquea (permite corregir datos de documentos antiguos) |
| DR-061 | Generales de persona natural (formato por defecto): `{NOMBRE COMPLETO}, de {edad_letras} años de edad, {profesión}, del domicilio de {domicilio}, {nacionalidad}, persona a quien {conozco / no conozco pero identifico} por medio de su Documento Único de Identidad número {dui_letras}` | Práctica | Baja | Plantilla editable por notario; borrador técnico |
| DR-062 | La edad se expresa a la fecha del otorgamiento | Práctica | Alta (regla) / Baja (29 de febrero, OQ-026) | `ageAt(birthDate, grantedAt, { leapBirthday })` en `@psv/num-letras`: años cumplidos. Quien nació un 29 de febrero cumple, en años no bisiestos, el 28 de febrero (por defecto, como el caso acordado en `fixtures/num-letras/casos.csv`) o el 1 de marzo (`leapBirthday: 'MAR_1'`), según se resuelva OQ-026 |
| DR-063 | Una persona jurídica comparece por medio de su representante, cuya personería se relaciona en el instrumento | Práctica | Alta | `Representation.personeriaText` reutilizable |

> **Comprobación (DR-060, E01-T04):** el algoritmo del dígito verificador se comprobó el 2026-11-28 con 7 DUI reales: 7/7 válidos. Luis los revisó en su máquina con `pnpm check:duis <ruta>`, que lee un archivo fuera del repositorio y no muestra los números; ninguno pasó por el chat ni por el repo (docs/11). Para repetir la prueba se usa el mismo comando (en Git Bash, con barras `/` en la ruta). La validación sigue mostrando advertencia, no bloqueo, para permitir corregir datos de documentos antiguos. Con estos pesos, algunos cambios de un dígito no alteran el verificador (peso par con diferencia 5, o peso 5 con diferencia par): no detecta todos los errores de digitación.

## G. Letras (detalle para `@psv/num-letras`)

| ID | Regla | Ejemplo |
| --- | --- | --- |
| DR-070 | Enteros en español con apócope correcto: "un", "veintiún", "ciento", "cien", "quinientos", "setecientos", "novecientos"; "un millón", "dos millones" | 21 000 → "veintiún mil"; 100 → "cien"; 101 → "ciento uno" |
| DR-071 | Montos en USD: `{ENTERO} DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA` y centavos según formato `FRACTION` ("CON 50/100") o `WORDS` ("CON CINCUENTA CENTAVOS DE DÓLAR"); 1 → "UN DÓLAR DE LOS ESTADOS UNIDOS DE AMÉRICA" | 25,000.50 → "VEINTICINCO MIL DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA CON 50/100" |
| DR-072 | Fechas: "{día} de {mes} de {año}" con año en letras; horas: "las {hora} horas" o "las {hora} horas y {min} minutos"; 1 h → "la una hora" (configurable) | 2026-03-15 10:30 → "las diez horas y treinta minutos del día quince de marzo de dos mil veintiséis" |
| DR-073 | Documentos dígito por dígito, el guion se lee "guion" | 01234567-8 → "cero uno dos tres cuatro cinco seis siete guion ocho" |
| DR-074 | Folios en letras para `folioToWords`: mayúsculas, sin apócope ("VEINTIUNO") y sin "y" extra en compuestos 16–29 ("DIECISÉIS", "VEINTIDÓS") | 22 → "VEINTIDÓS"; 21 → "VEINTIUNO" |

Todos los formatos de G son configurables por notario (mayúsculas/minúsculas, formato de centavos, lectura del guion).

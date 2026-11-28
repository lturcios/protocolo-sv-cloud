# 16 — Glosario (dominio ↔ código)

| Término notarial | Significado | Nombre en código |
| --- | --- | --- |
| Notario | Abogado autorizado por la CSJ para dar fe pública | `NotaryProfile` |
| Libro de protocolo | Conjunto de hojas legalizadas donde se asientan las escrituras matrices durante un año | `ProtocolBook` |
| Hoja | Pliego físico de papel protocolo con frente y vuelto | `Sheet` |
| Folio | Número de la hoja dentro del libro (escrito en letras en la esquina superior derecha) | `folio`, `folioWords` |
| Frente / Anverso | Cara delantera de la hoja | `Side.FRENTE` |
| Vuelto / Reverso | Cara trasera de la hoja | `Side.VUELTO` |
| Renglón | Línea preimpresa de la hoja donde va el texto | `line`, `lineNo`, `InstrumentLine` |
| Instrumento / Escritura matriz | Acto asentado en el protocolo | `Instrument` |
| Acta notarial | Instrumento que no se asienta en el protocolo (fuera del MVP) | — |
| Testimonio | Reproducción de la escritura matriz que se entrega al interesado (V2) | `Testimony` (V2) |
| Compareciente / Otorgante | Persona que interviene en el instrumento | `Party` (con `PartyRole`) |
| Generales | Datos de identificación de un compareciente insertos en el instrumento | `party.snapshot`, `renderGenerales()` |
| Personería | Relación de los documentos que acreditan la representación | `Representation.personeriaText` |
| Entrelínea / Entrelineado | Texto agregado entre dos renglones | `AmendmentType.ENTRELINEADO` |
| Enmienda / Enmendado | Corrección de una palabra | `AmendmentType.ENMENDADO` |
| Testado | Palabra anulada con una raya | `AmendmentType.TESTADO` |
| Razón | Nota del notario (de salvado, de cierre, de suspensión) | `ReasonTemplate` |
| Hoja inutilizada | Hoja que no puede usarse (daño o error) | `SheetStatus.INUTILIZADA` |
| Instrumento suspendido | Instrumento que no se concluyó | `InstrumentStatus.SUSPENDIDO` |
| Sección del Notariado | Dependencia de la CSJ que autoriza libros y recibe su entrega | — |
| EEUA | Expediente Electrónico Único de Abogado (plataforma de la CSJ) | — |
| CNR | Centro Nacional de Registros (registro de la propiedad) | `CNR_REGISTRY` |
| ITBR | Impuesto sobre Transferencia de Bienes Raíces | `TRANSFER_TAX` |
| DUI | Documento Único de Identidad | `DocType.DUI` |
| Perfil de hoja | Medidas físicas del papel | `SheetProfile`, `SheetGeometry` |
| Perfil de impresora | Ajustes de desplazamiento/escala por impresora | `PrinterProfile` |
| Trabajo de impresión | Generación de PDF de una o varias caras | `PrintJob` |
| Congelar | Volver inmutables los renglones de una cara impresa | `LineStatus.FROZEN` |
| Parche | PDF que solo contiene una corrección para imprimir sobre una cara ya impresa | `PrintJobKind.PATCH` |
| Relleno de blancos | Guiones o línea que cubren el espacio sobrante del renglón | `blankFill` |

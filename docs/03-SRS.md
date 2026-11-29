# 03 — SRS (Software Requirements Specification) — MVP

Versión 1.0 · 2026-11-27 · Basado en IEEE 830 simplificado.

Convenciones:
- **Debe** = obligatorio en MVP. **Debería** = deseable en MVP si no compromete plazos. **Podrá** = futuro.
- Cada requisito tiene criterios de aceptación (CA) verificables. Los CA se copian literal como `S#` en los documentos ODD.
- Referencias: DR- (reglas de dominio, doc 07), LR- (registro legal, doc 08), OQ- (preguntas abiertas, doc 15).

## 1. Alcance

Sistema web multiinquilino para notarios de El Salvador: redacción de instrumentos con maquetación exacta sobre papel protocolo, control del libro de protocolo y registro por renglón, impresión calibrada, enmiendas, clientes, plantillas, cálculos, plazos y cierre.

## 2. Definiciones

Ver `16-GLOSSARY.md`. Términos clave: libro de protocolo, hoja, folio, cara (frente/vuelto), renglón, instrumento, enmienda, entrelínea, testado, razón, perfil de hoja, perfil de impresora, trabajo de impresión, congelamiento.

## 3. Restricciones generales

- RG-01: Stack fijo de `CLAUDE.md §3`.
- RG-02: Interfaz en español (es-SV); fechas en formato dd/mm/aaaa; moneda USD con separador de miles coma y decimales punto (`$1,234.56`).
- RG-03: Zona horaria America/El_Salvador (UTC-6, sin horario de verano) para plazos y sellos de tiempo mostrados; almacenamiento en UTC.
- RG-04: Navegadores soportados: Chrome/Edge últimas 2 versiones, Firefox última, Safari 17+ (iPad/iPhone para consulta).

---

## 4. Requisitos funcionales

### 4.1 Autenticación y cuenta (FR-AUTH)

**FR-AUTH-01** Debe permitir registro de un notario con correo, contraseña y nombre completo.
- CA1: La contraseña exige mínimo 12 caracteres y se rechaza si está en la lista de contraseñas comunes incluida en el repo (top 10k).
- CA2: Se envía correo de verificación; sin verificar no se puede crear libros.
- CA3: Al registrarse se crea un inquilino (`Tenant`) y el usuario queda como `OWNER`.

**FR-AUTH-02** Debe permitir inicio de sesión con correo y contraseña, con bloqueo progresivo.
- CA1: Tras 5 intentos fallidos en 15 minutos para el mismo correo, se exige esperar 15 minutos; el mensaje no revela si el correo existe.
- CA2: La sesión usa token de acceso de 15 min y token de refresco rotativo de 30 días en cookie `HttpOnly; Secure; SameSite=Lax`.

**FR-AUTH-03** Debe ofrecer MFA TOTP opcional y códigos de recuperación.
- CA1: Activar MFA requiere confirmar un código válido; se generan 10 códigos de recuperación de un solo uso.
- CA2: Con MFA activo, el inicio de sesión pide el código tras la contraseña.

**FR-AUTH-04** Debe permitir recuperar la contraseña por correo con enlace de un solo uso válido 30 minutos.

**FR-AUTH-05** Debe permitir cerrar sesión en todos los dispositivos.

### 4.2 Perfil del notario (FR-NOT)

**FR-NOT-01** Debe guardar: nombre completo como aparece en sus instrumentos, nombre abreviado para razones, domicilio, teléfono, correo, número de carné de abogado (opcional), datos del sello (texto descriptivo opcional).
- CA1: Los campos se usan como variables `{{notario.*}}` en plantillas y razones.

**FR-NOT-02** Debe guardar preferencias tipográficas por defecto (fuente, tamaño, justificado, relleno de blancos) que se aplican a instrumentos nuevos.

### 4.3 Perfiles de hoja (FR-SHEET)

**FR-SHEET-01** Debe existir al menos un perfil de hoja del sistema ("Papel protocolo El Salvador — lote vigente") con medidas en milímetros: ancho y alto de hoja, y por cada cara (frente y vuelto): cantidad de renglones, posición Y de la línea base del renglón 1, interlineado (distancia entre líneas base), margen izquierdo y margen derecho del área útil.
- CA1: Mientras las medidas no estén validadas físicamente (medición HUMANO E00-T10 e incorporación E06-T01), el perfil muestra la etiqueta "Medidas provisionales" en la interfaz.
- CA2: El perfil es de solo lectura para el notario; puede duplicarlo para crear uno propio.

**FR-SHEET-02** Debe permitir al notario crear perfiles propios duplicando uno existente y editando sus medidas, con vista previa sobre la imagen de la hoja.

**FR-SHEET-03** Un perfil usado por un instrumento ya impreso no puede editarse; se crea una nueva versión (`version` incremental).

### 4.4 Libros de protocolo (FR-BOOK)

**FR-BOOK-01** Debe permitir crear un libro con: número de libro (entero), fecha de autorización/legalización, autoridad que lo autoriza (Sección del Notariado o juzgado, texto), cantidad de hojas (mínimo 25, DR-001), numeración del papel desde/hasta (serie impresa en las hojas, opcional), perfil de hoja.
- CA1: Si la cantidad de hojas es menor que 25 se rechaza con el mensaje "El libro debe tener al menos 25 hojas (Ley de Notariado, Art. 17)".
- CA2: Se generan automáticamente las hojas (`Sheet`) con folio 1..N en estado `LIBRE`.
- CA3: Se calcula la fecha de vencimiento según DR-010 (parametrizable, OQ-001).

**FR-BOOK-02** Debe mostrar el panel del libro: hojas usadas/total, folio-cara-renglón donde termina el último instrumento, posición de inicio del siguiente, días para el vencimiento, lista de instrumentos.
- CA1: La posición de inicio del siguiente instrumento respeta la cantidad de renglones reservados para firmas configurada (DR-020).

**FR-BOOK-03** Debe permitir agregar hojas a un libro abierto (DR-004) indicando cantidad y serie.

**FR-BOOK-04** Debe impedir crear instrumentos nuevos en un libro vencido o cerrado, mostrando el motivo.

**FR-BOOK-05** Estados del libro: `ABIERTO`, `AGOTADO` (sin hojas libres), `VENCIDO` (fecha), `CERRADO` (razón de cierre registrada), `ENTREGADO` (marcado por el notario).

**FR-BOOK-06** Debe permitir marcar una hoja como `INUTILIZADA` con motivo; las hojas inutilizadas se excluyen de la maquetación y aparecen en el índice y la razón de cierre según DR-030 (OQ-010).

### 4.5 Instrumentos y editor (FR-EDIT)

**FR-EDIT-01** Debe permitir crear un instrumento en un libro abierto con: tipo (catálogo + "otro"), título, fecha de otorgamiento, comparecientes (de clientes), plantilla opcional.
- CA1: El número de instrumento es correlativo dentro del libro y se asigna al crear; si el instrumento se elimina en borrador, el número se libera solo si es el último (DR-015).

**FR-EDIT-02** Debe ofrecer un editor de texto enriquecido (TipTap) con: párrafos, negrita, cursiva, subrayado, mayúsculas, salto de línea forzado, variables de plantilla y bloques condicionales.

**FR-EDIT-03** Debe mostrar en paralelo la **vista de hoja**: las caras afectadas con los renglones exactamente como se imprimirán, sobre la imagen de fondo del papel protocolo, con numeración de renglón opcional.
- CA1: La vista de hoja se actualiza en ≤ 300 ms tras dejar de escribir (debounce 150 ms) para instrumentos de hasta 30 caras en el equipo de referencia (NFR-PERF-01).
- CA2: Hacer clic en un renglón de la vista de hoja coloca el cursor del editor en la posición de texto correspondiente.

**FR-EDIT-04** Debe aceptar pegado desde Word/Google Docs conservando negrita, cursiva y subrayado y descartando el resto de estilos, tablas e imágenes (se avisa si se descartó contenido).

**FR-EDIT-05** Debe permitir fijar la posición de inicio (folio, cara, renglón) del instrumento; por defecto, la siguiente posición libre del libro.

**FR-EDIT-06** Debe guardar automáticamente cada 5 segundos de inactividad y mostrar "Guardado" / "Sin guardar" / "Sin conexión".

**FR-EDIT-07** Debe mantener historial de versiones del borrador (mínimo últimas 50) con restauración.

**FR-EDIT-08** Un instrumento con al menos una cara confirmada como impresa solo permite editar el texto de las caras no impresas; el texto ya impreso queda bloqueado (ver FR-PRT-05).

### 4.6 Motor de maquetación (FR-LAY)

Especificación completa en `06-LAYOUT-ENGINE-SPEC.md`.

**FR-LAY-01** Debe convertir el documento del editor + perfil de hoja + tipografía + posición de inicio en una lista de renglones con texto, posición y estilo, sin depender del DOM.
**FR-LAY-02** Debe ser determinista: misma entrada y `engineVersion` ⇒ salida idéntica byte a byte (JSON canónico).
**FR-LAY-03** Debe justificar el texto distribuyendo el espacio sobrante entre los espacios entre palabras; la última línea de cada párrafo se alinea a la izquierda.
**FR-LAY-04** Debe rellenar el espacio en blanco al final de renglón según la configuración `blankFill` (`DASHES` por defecto, `LINE`, `NONE`) (DR-040, OQ-002).
**FR-LAY-05** Debe pasar de frente a vuelto del mismo folio y de vuelto al frente del folio siguiente, saltando hojas inutilizadas.
**FR-LAY-06** Debe reportar advertencias: palabra más larga que el renglón (se corta con guion), hojas insuficientes en el libro, texto que invade renglones reservados para firmas.
**FR-LAY-07** Debe soportar las familias tipográficas aprobadas (ADR-0005) en tamaños de 8 a 16 pt en pasos de 0.5 pt.
**FR-LAY-08** Debe devolver para cada renglón el rango de caracteres de origen (mapeo texto ↔ renglón) para edición, enmiendas y búsqueda.

### 4.7 Perfiles de impresora (FR-PRN)

**FR-PRN-01** Debe permitir crear perfiles de impresora con: nombre, desplazamiento X e Y en mm (±10 mm, paso 0.1), factor de escala X e Y (0.950–1.050, paso 0.001), alimentación (bandeja/manual), cara (frente y vuelto pueden tener desplazamientos distintos).
**FR-PRN-02** Debe generar una **hoja de prueba de calibración** (PDF) con retícula en mm, marcas en esquinas y renglones del perfil de hoja, para imprimir en papel bond y superponer contra la luz sobre una hoja de protocolo.
- CA1: La hoja de prueba incluye instrucciones impresas: "Imprimir al 100%, sin ajustar a página, sin márgenes adicionales".
**FR-PRN-03** Debe guiar el ajuste: el notario indica cuántos mm se corre el texto (arriba/abajo, izquierda/derecha) en dos puntos y el sistema calcula desplazamiento y escala.

### 4.8 Impresión (FR-PRT)

**FR-PRT-01** Debe crear un trabajo de impresión para una o varias caras de un instrumento, generando un PDF en el servidor (worker) con el tamaño exacto de la hoja, una cara por página, aplicando el perfil de impresora.
- CA1: El PDF incrusta las fuentes usadas (subconjunto) y no contiene elementos de la imagen de fondo de la hoja.
- CA2: El PDF se descarga o abre en una pestaña nueva con la instrucción visible "Imprimir al 100% / tamaño real".
**FR-PRT-02** Debe ofrecer "Imprimir prueba en papel bond" que genera el mismo PDF con la imagen de fondo de la hoja y la marca "PRUEBA – NO ES PROTOCOLO".
**FR-PRT-03** Después de imprimir, debe pedir confirmación por cara: "Salió bien" / "Salió mal" (motivo: desfase, atasco, tinta, otro).
- CA1: "Salió bien" congela los renglones de esa cara (FR-LINE-03) y marca la hoja como `USADA` si se usaron sus dos caras o la cara final del instrumento.
- CA2: "Salió mal" registra el evento y permite marcar la hoja como `INUTILIZADA` o reintentar si la hoja no se dañó.
**FR-PRT-04** Debe registrar cada trabajo con: caras, perfil de impresora, huella SHA-256 del PDF, usuario, fecha.
**FR-PRT-05** El texto de una cara congelada no puede modificarse por el editor; cualquier cambio se canaliza como enmienda (FR-AMD).

### 4.9 Registro por renglón y bitácora (FR-LINE, FR-AUD)

**FR-LINE-01** Debe almacenar cada renglón maquetado de un instrumento con: libro, hoja, folio, cara (`FRENTE`/`VUELTO`), número de renglón, texto plano, estilo serializado, posición X/Y en mm, versión del motor, rango de origen, estado (`DRAFT`/`FROZEN`).
**FR-LINE-02** Los renglones `DRAFT` se reemplazan en cada guardado; los `FROZEN` nunca se modifican ni borran (restricción en base de datos y en servicio).
**FR-LINE-03** Al congelar, cada renglón obtiene `hash = SHA-256(canonical(renglón) || prevHash)` encadenado por libro en orden (folio, cara, renglón); se guarda también la huella de la cara.
**FR-LINE-04** Debe existir un endpoint/servicio de verificación que recalcula la cadena de un libro y reporta el primer renglón alterado, si lo hay.
**FR-AUD-01** Debe registrar en bitácora inmutable: creación/edición/eliminación de libros, instrumentos, clientes, plantillas; impresiones; confirmaciones; enmiendas; inicios de sesión; exportaciones. Con usuario, fecha, IP, acción, entidad y resumen sin datos personales.

### 4.10 Enmiendas, entrelíneas y testados (FR-AMD)

**FR-AMD-01** Debe permitir seleccionar texto en la vista de hoja de una cara congelada y crear una corrección de tipo `ENTRELINEADO` (texto insertado entre renglones), `ENMENDADO` (palabra corregida) o `TESTADO` (palabra anulada con raya).
**FR-AMD-02** Debe imprimir solo el parche: el texto entrelineado en la posición entre renglones (fuente reducida configurable, por defecto 80% del tamaño), la raya de testado sobre las palabras, y para enmendado según DR-050 (OQ-003).
**FR-AMD-03** Debe generar la razón de salvado de correcciones con la plantilla configurable de DR-051 y colocarla antes de las firmas del instrumento; si el instrumento ya está impreso hasta las firmas, se imprime como parche en los renglones reservados o se advierte que no hay espacio.
**FR-AMD-04** Las correcciones quedan registradas con referencia a los renglones afectados y entran en la bitácora.

### 4.11 Clientes y comparecientes (FR-CLI)

**FR-CLI-01** Debe permitir registrar personas naturales: nombres, apellidos, conocido por (opcional), fecha de nacimiento, profesión u oficio, domicilio, nacionalidad, estado familiar (opcional), tipo y número de documento (DUI, pasaporte, carné de residente), NIT (opcional), teléfono, correo.
- CA1: El DUI se valida con formato `########-#` y dígito verificador (DR-060).
- CA2: La edad se calcula a la fecha de otorgamiento del instrumento, no a la fecha actual.
**FR-CLI-02** Debe permitir registrar personas jurídicas: denominación, naturaleza, domicilio, NIT, datos de constitución e inscripción (texto), y representantes vinculados con su personería (texto reutilizable).
**FR-CLI-03** Debe permitir agregar comparecientes a un instrumento con rol (vendedor, comprador, otorgante, apoderado, testigo, intérprete, otro) y calidad (por sí, en representación de…).
**FR-CLI-04** Debe insertar en el documento las generales de un compareciente según el formato de DR-061, con edad, documento y NIT en letras (FR-LET).
**FR-CLI-05** Búsqueda por nombre, documento o NIT con resultados en < 300 ms para 5,000 clientes por inquilino.

### 4.12 Conversión a letras (FR-LET)

**FR-LET-01** Debe convertir enteros 0–999,999,999,999 a letras en español (es-SV) en mayúsculas o minúsculas.
**FR-LET-02** Debe convertir montos en dólares: "CIEN MIL DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA" y centavos según el formato configurable (`CON 50/100` o `CON CINCUENTA CENTAVOS DE DÓLAR`) (DR-071).
**FR-LET-03** Debe convertir fechas ("quince de marzo de dos mil veintiséis") y horas ("las diez horas y treinta minutos") (DR-072).
**FR-LET-04** Debe convertir documentos dígito por dígito con separadores (DUI 01234567-8: "cero uno dos tres cuatro cinco seis siete guion ocho"; la lectura del guion la configura el notario) (DR-073).
**FR-LET-05** Debe pasar el 100% de los casos de `fixtures/num-letras/casos.csv`.

### 4.13 Plantillas (FR-TPL)

**FR-TPL-01** Debe permitir crear plantillas con texto enriquecido, variables `{{ruta.campo}}` y bloques condicionales `{{#si condicion}}…{{/si}}` con operadores `existe`, `==`, `!=`, `>`, `<` sobre variables.
**FR-TPL-02** Debe declarar en cada plantilla su esquema de variables (nombre, tipo, obligatorio, origen: compareciente/inmueble/libre) y validar antes de generar.
**FR-TPL-03** Debe incluir una biblioteca semilla de plantillas marcadas "Borrador técnico – requiere revisión notarial" (lista en `fixtures/templates-seed/`).
**FR-TPL-04** Debe permitir "Guardar instrumento como plantilla" reemplazando valores por variables sugeridas.
**FR-TPL-05** Las plantillas tienen versión; un instrumento guarda la versión usada.

### 4.14 Calculadora (FR-CALC)

Especificación en `09-CALCULATIONS-SPEC.md`.

**FR-CALC-01** Debe calcular para una operación: derechos de registro CNR según tabla vigente por acto, impuesto de transferencia de bienes raíces (3% sobre el exceso de $28,571.43, LR-020), honorarios (configurables), IVA 13% sobre honorarios, retención de renta 10% cuando aplique (configurable), otros gastos libres.
**FR-CALC-02** Cada línea del resultado muestra la fuente (LR-xxx) y la fecha de vigencia de la tarifa; tarifas `verified: false` muestran "Tarifa pendiente de verificación".
**FR-CALC-03** Debe generar un presupuesto PDF con logo/datos del notario, válido por N días configurable, y compartir por enlace temporal o descarga.
**FR-CALC-04** Las tablas de tarifas son datos versionados por fecha de vigencia, editables solo por el administrador del sistema (Luis).

### 4.15 Plazos y alertas (FR-DL)

**FR-DL-01** Debe calcular para cada libro: último día para autorizar instrumentos (DR-010), fecha límite de entrega digital a la Sección del Notariado (DR-011), fin del periodo en que el notario puede extender testimonios (DR-012). Todos parametrizables y con indicador de certeza.
**FR-DL-02** Debe enviar alertas por correo (MVP) a 30, 15, 7, 3 y 1 días de cada fecha, y mostrarlas en el panel.
**FR-DL-03** Debería enviar alertas por WhatsApp (si Luis configura el proveedor) — opcional en MVP.

### 4.16 Cierre e índice (FR-IDX)

**FR-IDX-01** Debe generar el índice del libro: número de instrumento, fecha, tipo, comparecientes, folios inicio–fin.
**FR-IDX-02** Debe generar un borrador de razón de cierre con la plantilla configurable de DR-031 (folios usados, instrumentos, hojas inutilizadas).
**FR-IDX-03** Debe ofrecer la vista "Datos para el índice electrónico de la CSJ": por instrumento, cada campo con botón "Copiar" (campos según OQ-006).

### 4.17 PWA y sin conexión (FR-PWA)

**FR-PWA-01** Debe ser instalable (manifest, service worker, íconos).
**FR-PWA-02** Debe permitir, sin conexión, abrir los instrumentos visitados en los últimos 7 días en modo lectura y regenerar el PDF de una cara ya congelada o de un parche (render local con el mismo paquete `pdf-renderer` en el navegador).
- CA1: El PDF generado sin conexión es idéntico (misma huella) al generado en el servidor para la misma entrada.
**FR-PWA-03** Las ediciones sin conexión no se permiten en MVP; se muestra "Sin conexión: solo lectura e impresión".

### 4.18 Respaldo y exportación (FR-BAK)

**FR-BAK-01** Respaldo diario cifrado de base de datos y archivos, con retención 7 diarios + 4 semanales + 6 mensuales, almacenado fuera del VPS principal.
**FR-BAK-02** Simulacro de restauración documentado y automatizable (script) — parte de la DoD de release.
**FR-BAK-03** Exportación total del inquilino en ZIP: JSON de todas las entidades + PDF de cada instrumento + índice, generada en worker y descargable 24 h.

---

## 5. Requisitos no funcionales

### Rendimiento (NFR-PERF)
- **NFR-PERF-01** Maquetación de 30 caras (≈ 720 renglones) en ≤ 150 ms en el equipo de referencia (laptop Core i5 8.ª gen, 8 GB RAM, Chrome) medido en benchmark del paquete.
- **NFR-PERF-02** Generación de PDF de 10 caras en ≤ 2 s en el worker (VPS 2 vCPU).
- **NFR-PERF-03** API p95 ≤ 300 ms en lecturas comunes con 50 usuarios concurrentes.
- **NFR-PERF-04** Carga inicial de la web ≤ 3 s en 4G (bundle inicial ≤ 350 KB gzip, editor cargado de forma diferida).

### Fidelidad (NFR-FID)
- **NFR-FID-01** Diferencia máxima entre posición calculada y posición impresa ≤ 0.5 mm tras calibración, medida con hoja de prueba (verificación HUMANO).
- **NFR-FID-02** Diferencia entre render web (SVG) y PDF rasterizados a 150 dpi: ≤ 1 px de desplazamiento por glifo en golden tests.

### Seguridad y privacidad (NFR-SEC)
- **NFR-SEC-01** RLS en todas las tablas de negocio con `FORCE ROW LEVEL SECURITY`; pruebas automáticas de aislamiento.
- **NFR-SEC-02** Cifrado TLS 1.2+ en tránsito; archivos cifrados AES-256-GCM en reposo con clave por inquilino.
- **NFR-SEC-03** Sin datos personales en logs (verificado por prueba que busca patrones DUI/NIT en logs de e2e).
- **NFR-SEC-04** Cumplimiento de controles de `11-SECURITY-PRIVACY.md`.

### Confiabilidad (NFR-REL)
- **NFR-REL-01** Disponibilidad objetivo 99.5% mensual (piloto).
- **NFR-REL-02** RPO ≤ 24 h, RTO ≤ 4 h.
- **NFR-REL-03** Ningún renglón congelado puede perderse: la confirmación de impresión es transaccional (renglones + hashes + estado de hoja en una transacción).

### Usabilidad (NFR-USE)
- **NFR-USE-01** Textos en español revisados; sin anglicismos innecesarios.
- **NFR-USE-02** Responsive en 360, 768 y 1280 px; editor completo solo ≥ 1024 px (en menor tamaño: lectura, búsqueda, reimpresión).
- **NFR-USE-03** Accesibilidad: sin violaciones "serious" o "critical" de axe-core en pantallas principales.

### Mantenibilidad (NFR-MAINT)
- **NFR-MAINT-01** Cobertura mínima: layout-engine 95%, num-letras 95%, domain 90%, calc 95%, pdf-renderer 85%, api 80%, web 60% (líneas).
- **NFR-MAINT-02** Toda decisión de arquitectura relevante tiene ADR.
- **NFR-MAINT-03** Lint y typecheck sin errores; sin `any` explícito salvo justificación con comentario `// reason:`.

### Legal y cumplimiento (NFR-LEGAL)
- **NFR-LEGAL-01** Toda regla legal codificada referencia DR-/LR-; valores inciertos parametrizados (`verified: false`).
- **NFR-LEGAL-02** Política de privacidad y términos conforme a la Ley para la Protección de Datos Personales (LR-030) revisados por asesor externo antes del piloto (HUMANO).

## 6. Interfaces externas (MVP)

| Interfaz | Uso | Notas |
| --- | --- | --- |
| SMTP / proveedor transaccional | Verificación, recuperación, alertas | Configurable por variables de entorno |
| Almacenamiento S3 compatible (MinIO en dev) | PDF, imágenes de hoja, exportaciones | Bucket por entorno, prefijo por inquilino |
| WhatsApp Business (opcional) | Alertas | Detrás de una interfaz `Notifier` |

No hay integración automática con CSJ, CNR, BCR ni Hacienda en el MVP.

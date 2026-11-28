# 10 — Especificación de UX

## Navegación (barra lateral en escritorio, barra inferior en móvil)

1. **Panel** — libro activo, próxima posición, alertas, accesos rápidos.
2. **Libros** — lista y detalle de libros.
3. **Instrumentos** — lista con filtros (libro, estado, tipo, fecha, compareciente).
4. **Clientes**
5. **Plantillas**
6. **Calculadora**
7. **Ajustes** — perfil del notario, tipografía por defecto, perfiles de hoja, impresoras, razones (plantillas de texto), seguridad (MFA, sesiones), exportar datos.

## Pantallas

### P-01 Inicio de sesión / registro / recuperación
Formularios simples; mensajes neutros; enlace a política de privacidad.

### P-02 Asistente inicial (primera vez)
Pasos: 1) datos del notario, 2) tipografía preferida, 3) impresora y calibración (puede omitirse), 4) primer libro. Barra de progreso; se puede retomar.

### P-03 Panel
- Tarjeta "Libro N.º X": hojas usadas/total (barra), "Tu siguiente instrumento empieza en **folio 4 vuelto, renglón 9**", días para vencer (verde > 30, ámbar 8–30, rojo ≤ 7).
- Alertas de plazos con fuente (tooltip) y marca "pendiente de verificación" cuando aplique.
- Botones: "Nuevo instrumento", "Calcular costos", "Ver libro".

### P-04 Detalle del libro
- Cuadrícula de hojas: cada folio con dos mitades (frente/vuelto) coloreadas por estado (libre, borrador, impresa, inutilizada).
- Tabla de instrumentos (N.º, fecha, tipo, comparecientes, folios inicio–fin, estado).
- Acciones: agregar hojas, marcar hoja inutilizada, índice, borrador de razón de cierre, datos para índice CSJ, marcar entregado.

### P-05 Editor de instrumento (≥ 1024 px)
Diseño en tres zonas:
- **Barra superior**: título, estado de guardado, tipografía (familia, tamaño, justificado, relleno), posición de inicio, botón "Imprimir".
- **Izquierda (45%)**: editor TipTap con barra de formato (negrita, cursiva, subrayado, MAYÚSCULAS, salto forzado), panel de variables y comparecientes (insertar generales), indicador de renglones reservados.
- **Derecha (55%)**: vista de hoja con selector de cara (miniaturas), zoom 50–200%, numeración de renglones opcional, resaltado del renglón bajo el cursor; caras congeladas con candado y fondo levemente gris.
- Advertencias del motor en una franja inferior (p. ej., "El texto invade los renglones reservados para firmas").

En < 1024 px: pestañas "Texto" (solo lectura) y "Hoja"; acciones de imprimir/reimprimir disponibles.

### P-06 Diálogo de impresión
1. Elegir caras (por defecto la siguiente cara no impresa) y perfil de impresora.
2. Botones: "Imprimir prueba en papel bond" (secundario) y "Imprimir en protocolo" (primario).
3. Recordatorio fijo: "Imprime al 100 % (tamaño real). Coloca la hoja folio X por la cara FRENTE".
4. Tras abrir el PDF: pantalla de confirmación por cara con "Salió bien" / "Salió mal" (motivo).
5. Al confirmar "Salió bien": mensaje "Cara congelada. Ya no se puede editar; las correcciones se hacen como enmiendas."

### P-07 Enmiendas
En la vista de hoja de una cara congelada: seleccionar palabras → menú contextual "Entrelinear aquí", "Enmendar", "Testar". Panel lateral con la lista de correcciones y la razón generada (editable antes de imprimir). Botón "Imprimir solo la corrección".

### P-08 Calibración de impresora
- Descargar hoja de prueba → imprimir en bond → superponer sobre una hoja de protocolo contra la luz.
- Formulario: "¿Cuántos mm se corrió el texto?" en la marca superior izquierda y en la inferior derecha (arriba/abajo, izquierda/derecha) → el sistema calcula desplazamiento y escala → nueva prueba.

### P-09 Clientes
Lista con búsqueda instantánea; ficha con generales, documento (validación DUI con advertencia), historial de instrumentos; personas jurídicas con representantes y personerías.

### P-10 Plantillas
Biblioteca (semilla + propias) con etiqueta "Borrador técnico – requiere revisión notarial" en las semillas; editor de plantilla con declaración de variables y vista previa con datos de ejemplo.

### P-11 Calculadora
Formulario por actos; resultado en tabla con fuente por línea; botones "Generar presupuesto PDF" y "Copiar resumen".

### P-12 Ajustes > Razones
Editar textos de: razón de salvado (DR-051), generales (DR-061), cierre (DR-031), suspensión (DR-017), con variables disponibles y vista previa.

## Estados obligatorios en cada pantalla
Cargando (esqueleto), vacío (con acción sugerida), error (mensaje humano + reintentar + código de soporte), sin conexión (franja superior).

## Textos (tono)
- Usted/tú: **tú**, cordial y profesional ("Tu libro vence en 12 días").
- Evitar: "cumple con la Corte", "aprobado", "garantizado". Preferir: "listo para imprimir", "según el Acuerdo 7-P de la CSJ (pendiente de verificación)".
- Errores: qué pasó + qué hacer ("No pudimos generar el PDF. Intenta de nuevo; si sigue, escríbenos con el código PSV-PRT-002").

## Diseño visual
- shadcn/ui con tema sobrio: fondo blanco, acento azul institucional, tipografía de interfaz Inter (OFL) o la del sistema.
- La vista de hoja usa una imagen de fondo del papel protocolo escaneado (escaneada por Luis en E00-T10 y procesada en E06-T01) en tonos suaves.

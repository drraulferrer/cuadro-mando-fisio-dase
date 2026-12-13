# Cuadro de mando de Fisioterapia AP, DASE Sureste

Cuadro de mando (dashboard) en **un único fichero HTML autocontenido** para el proyecto técnico
de Fisioterapia de Atención Primaria de la DASE Sureste. Lee una plantilla estándar (Excel/CSV),
recalcula los indicadores, los muestra con semáforo frente a meta y representa su evolución.

Spec: [`../specs/cuadro-mando-fisio-dase.md`](../specs/cuadro-mando-fisio-dase.md)

## Qué se entrega

- **`cuadro-mando-fisio-dase.html`** — el cuadro de mando. Un solo fichero, sin dependencias externas
  (lleva SheetJS y todo el código embebidos). Funciona **sin internet**.
- **`consulta-diaria.html`** — app de **consulta diaria** (pacientes del día). Ver
  [su sección](#consulta-diaria-día-a-día-de-la-consulta) más abajo. Especificación replicable y
  personalizable en [`specs/consulta-diaria.md`](specs/consulta-diaria.md).
- **`index.html`** — portada con acceso a las dos aplicaciones (cómodo al servir la carpeta).
- **`plantillas/`** — plantilla estándar para introducir los datos:
  - `Plantilla_Cuadro_Mando_Fisio_DASE.xlsx` (hojas `Unidades`, `CMI` y `LÉEME`).
  - `Plantilla_Unidades.csv` y `Plantilla_CMI.csv` (alternativa en CSV).

## Cómo usarlo

1. **Verlo:** abre `cuadro-mando-fisio-dase.html` (doble clic) o súbelo a cualquier servidor estático.
   Ya viene con los datos reales **Dic-2025** precargados.
2. **Actualizar datos (plantilla):** edita la plantilla, añade un periodo nuevo cambiando la columna
   `Periodo` (p. ej. `Mar-2026`), guárdala y cárgala desde Configuración o arrastrándola.
3. **Cargar un PDF de actividad:** arrastra el informe **"Unidades de Atención Específica"** en
   `.pdf` (el que sale del sistema, por centro). El dashboard lo lee en el navegador, detecta el
   periodo (`AÑO` + `ACUMULADO mes`) y añade por unidad: **pendientes de valoración inicial**,
   **sesiones individuales** y **consultas de VI realizadas**.
4. El histórico vive en los datos cargados (una fila por unidad/indicador y periodo); al haber
   varios periodos aparecen las **tendencias** y el **selector de periodo**.

> Formatos admitidos: **.xlsx**, **.csv** (plantilla de indicadores) y **.pdf** (informe de
> actividad por centro). El PDF y la plantilla son complementarios: el PDF aporta los volúmenes de
> actividad; la plantilla, los indicadores calculados (demoras, %, cartera).

> Todo el procesamiento ocurre en el navegador. No se envía ningún dato a ningún servidor.
> El cuadro de mando sólo maneja indicadores agregados; nunca datos de pacientes.

## Vistas

- **Resumen**: recuento de indicadores por estado, cuatro cifras principales con su meta y la referencia
  de la Comunidad de Madrid, indicadores en alerta y estado de cada objetivo.
- **CMI estratégico**: los 12 indicadores con valor, meta, avance desde la partida y estado. Donde la meta
  es "en todas las unidades", dice cuántas la cumplen. El botón ⓘ abre la ficha del indicador. En
  Configuración se puede cambiar a tarjetas, barras o medidores.
- **Por unidad**: tabla ordenable o mapa de calor de las 19 unidades.
- **OKR por unidad**: las tres prioridades de cada centro (primero las alertas y, dentro de ellas, la mayor
  distancia al objetivo), sus indicadores por área y el número de alertas de todas las unidades. Admite OKR
  escritos a mano con la hoja `OKR_Unidades`.
- **Comparativa**: aparece con dos o más periodos. Cambio entre dos periodos y evolución.
- **Ejecutivo**: todo en una página A4 apaisada. "Imprimir esta vista" imprime solo la pestaña abierta.

## Cambiar la estética (temas)

En Configuración hay un selector **"Tema"** con varias plantillas estéticas que se aplican al
instante (incluidos los gráficos) y se recuerdan en el navegador:

- **SaludMadrid (oficial, por defecto)** · **Verde salud** · **Corporativo sobrio** ·
  **Burdeos institucional** · **Oscuro** · **Alto contraste** (accesibilidad).

> El tema **SaludMadrid (oficial)** usa los colores del Manual de Identidad SaludMadrid (pág. 10):
> azul Pantone 299 **#00A3E0** (con azul oscuro derivado **#0079A8** para contraste de texto) y
> rojo Pantone 032 **#FF3333**. Los colores de semáforo (verde/ámbar/rojo) se mantienen por su
> significado de estado.

Cada tema es sólo un conjunto de **variables CSS**. Para crear uno nuevo:

1. En `build/styles.css`, copia un bloque `body[data-tema="..."]{ ... }`, ponle un nombre nuevo
   y cambia los colores (`--azul`, `--acento`, `--header-grad`, y para modos oscuros también
   `--superficie`, `--texto`, `--gris-bg`…).
2. En `build/index.src.html`, añade su `<option value="tu-tema">Tu tema</option>` al `<select id="temaSel">`.
3. Reconstruye con `python3 build/assemble.py`.

> Si sólo quieres retocar los colores del tema actual, edita las variables del bloque `:root`
> en `build/styles.css` y reconstruye.

## Consulta diaria (día a día de la consulta)

**`consulta-diaria.html`** es una segunda app, independiente del cuadro de mando, para el trabajo
diario con pacientes en la consulta:

1. **Hoja del día con foto** — haz una foto a la hoja impresa de pacientes **o elige una imagen de
   la galería / archivos** del dispositivo. Puedes leer los
   nombres automáticamente (**OCR** con Tesseract.js, necesita internet la primera vez) revisando
   y corrigiendo lo detectado, o añadirlos a mano mirando la foto (que queda guardada y ampliable).
   El OCR se queda **solo con el nombre y apellidos** (descarta cifras y siglas administrativas),
   coge la hora si aparece, y el prefijo **V / SES / TEL** de la hoja se convierte en la etiqueta
   de **tipo de cita** (valoración / sesión / telefónica), visible en la agenda, editable, e
   incluida en informes y en el Excel. También extrae, revisables antes de añadir: los **4 últimos
   dígitos del TIS**, el **CIAS del médico derivador** (para estadísticas de derivación) y la
   **fecha de nacimiento**, de la que calcula la **edad** que se muestra junto al nombre. El
   directorio **CIAS → médico / centro** (Entrevías / El Pozo) se edita en la pestaña *Datos*, se
   guarda **aparte** y **se conserva aunque se borren todos los datos** (para no volver a
   identificar los CIAS ya conocidos).
   Botón **"Resetear captura"** para vaciar las citas del día y empezar de cero (y el OCR nunca
   duplica a un paciente que ya esté en el día).
2. **Asistencia con hora** — marca "Viene / No viene"; al marcar "Viene" se registra la **hora de
   llegada** automáticamente (editable). La agenda va **ordenada por hora** (con opción de orden
   alfabético), tiene **buscador por nombre**, y una vista **"Pendientes"** que oculta a los ya
   marcados para ver solo lo que queda. El **nombre se corrige con el lápiz (✏️)** — errores del
   OCR — y si el nombre corregido ya existía, se **fusionan los historiales**.
3. **Registro de la sesión** — evolución (**mejor / igual / peor**), cumplimiento de la **pauta de
   tratamiento** (sí / parcial / no) y **ejercicios pautados**: tantos como quieras, cada uno con
   tipo, series, repeticiones, descanso y carga/notas. Botón para **repetir los ejercicios de la
   sesión anterior**. Bloques plegables (colapsados por defecto) de **medios físicos** (TENS,
   microonda, onda corta continua/pulsada, infrarrojo — cada uno con sus parámetros) y de
   **recomendaciones domiciliarias** (termoterapia, crioterapia…). Pensado para usar **sin teclado** (tablet): los ejercicios se eligen de un
   **catálogo tocable** (con los usados con frecuencia primero, aprendidos de tu propio registro),
   las series/repeticiones se ajustan con **− / +**, el descanso es un desplegable y las
   observaciones tienen **frases rápidas** de un toque (también en el alta).
4. **Informe del día** — un **resumen clínico narrado** por paciente (asistencia, evolución,
   ajuste de tratamiento y peculiaridades), en tono profesional, listo para **copiar y pegar** en
   el evolutivo de la historia clínica. El nombre, fecha, hora y tipo de cita quedan **fuera del
   texto que se copia** (como cabecera de referencia). Las **1ª sesiones no generan informe de
   seguimiento** y no aparecen en el listado.
5. **Historial por paciente** — todas sus sesiones, con marca de **1ª sesión** (se marca a mano
   cuando corresponde) y resumen de evolución y adherencia.
6. **Alta e informe de alta completo** — al dar el alta eliges **estado** y **motivo**; se abre el
   **informe de alta completo** (con validez asistencial/legal): 16 apartados (identificación,
   valoración fisioterápica, juicio funcional, objetivos, intervención, evolución, situación al
   alta, recomendaciones, plan de continuidad, información al paciente, incidencias, firma). Se
   **precarga** con lo registrado, es **editable**, y se puede **copiar** (para el evolutivo) o
   **descargar en PDF**. Los datos del profesional/centro se configuran una vez en *Datos*. El alta
   se puede anular.
7. **Estadísticas** — pestaña visual con **el día** (citas, asistencia, mejorías, altas, evolución
   y pauta de hoy) y **el histórico** con filtro de periodo (4/12 semanas, 6 meses, todo):
   efectividad clínica (% de sesiones con mejoría), asistencia y ausencias por semana, adherencia
   a la pauta, altas (estado y media de sesiones) y ejercicios más pautados. Gráficos SVG propios
   (sin dependencias), con leyenda y vista de tabla en cada uno.
8. **Código pseudoanónimo** — cada paciente tiene un código con las **iniciales del nombre y
   apellidos + los 4 últimos dígitos del TIS** (p. ej. `MGL-1234`). El TIS se introduce al
   añadir el paciente, desde el OCR o en su ficha (si pegas el TIS completo, solo se guardan los
   4 últimos dígitos; los datos antiguos guardados como CIPA migran solos). El código se ve en el
   listado y en la ficha de cada paciente.
9. **Copia de seguridad y exportación** — exportar/importar los datos en JSON y **exportar a
   Excel (.xlsx)** con tres hojas: *Pacientes* (situación, sesiones, alta), *Sesiones*
   (asistencia, horas, evolución, pauta) y *Ejercicios* (tipo, series, repeticiones, descanso).
   Con la casilla **"Pseudoanonimizar"** (marcada por defecto) las copias y el Excel salen con el
   código en lugar del nombre. Si el navegador no puede generar `.xlsx`, exporta un `.csv`
   equivalente que también abre Excel. Botón aparte para limpiar fotos antiguas.

> **Privacidad:** a diferencia del cuadro de mando, esta app sí maneja datos de pacientes.
> **Todo se guarda únicamente en el navegador del dispositivo**; no se envía nada a ningún servidor.
> El historial (texto) va en localStorage —muy poco espacio por sesión, así que cabe años— y las
> **fotos de las hojas van en IndexedDB** (cuota amplia, aparte del historial) y **se autoborran a
> los 21 días**, de modo que no hay que vaciar datos para hacer sitio. Úsala en un dispositivo propio y bloqueado, exporta copias con regularidad y
> ten en cuenta que borrar los datos de navegación borra también los de la app.

### Publicar en GitHub Pages (acceso desde el navegador)

1. En GitHub: **Settings → Pages → Source: Deploy from a branch → `main` / root** y guarda.
2. En unos minutos la web queda en `https://<usuario>.github.io/cuadro-mando-fisio-dase/`
   (la portada enlaza a las dos apps; la consulta diaria está en `…/consulta-diaria.html`).
3. Aunque la página se sirva desde GitHub Pages, los datos de pacientes siguen viviendo solo en el
   navegador que la abre: cada dispositivo tiene sus propios datos.

## Desplegar en un servidor sencillo

Copia el contenido de esta carpeta (al menos el `.html`, `index.html` y `plantillas/`) a la raíz
web. Ejemplos:

```bash
# Servidor local de prueba
python3 -m http.server 8000        # luego abre http://localhost:8000/

# Apache/nginx/IIS: copia los ficheros al directorio público.
# GitHub Pages: sube la carpeta y activa Pages.
```

## Reconstruir (solo para desarrollo)

```bash
python3 build/assemble.py   # genera el HTML, data.json y las plantillas
node build/review.js        # 148 comprobaciones (necesita npm install)
```

- `build/data_source.py`: datos de la línea base, metas y umbrales. Es la única fuente.
- `build/index.src.html`, `build/styles.css`, `build/app/*.js`: página, estilos y lógica. Los `.js` se
  concatenan por orden de nombre dentro de una sola función.
- `build/pruebas/requisitos.js` (spec) y `build/pruebas/regresion.js` (un caso por fallo corregido).
- `vendor/`: SheetJS y pdf.js embebidos.

## Regla del semáforo

Los umbrales son los de las **fichas de indicador del proyecto técnico** y viajan en la plantilla, columnas
`UmbralVerde` y `UmbralAmbar`:

| Indicador | En objetivo | En vigilancia | En alerta |
|---|---|---|---|
| P1-01 Demora de valoración | ≤ 35 días | hasta 45 | > 45 |
| P1-02 Demora de tratamiento | ≤ 7 días | hasta 10 | > 10 |
| P1-04 Actividad grupal | ≥ 50 % | 1-49 % | 0 % |
| P2-01 Objetivos al alta | ≥ 85 % | 80-85 % | < 80 % |
| P2-02 Mejora del dolor | ≥ 94 % | 90-94 % | < 90 % |
| P2-03 Cartera | ≥ 85 % | 74,5-85 % | < 74,5 % |
| P2-04 Población atendida | ≥ 2,8 % | 2-2,8 % | < 2 % |
| P3-02 Triaje | ≥ 95 % | 80-95 % | < 80 % |
| P4-01 Formación | ≥ 80 % | 60-80 % | < 60 % |
| P4-02 Circuitos | 19 unidades | 1-18 | 0 |

- Las mismas metas y umbrales se aplican al CMI y a cada unidad. Cambiarlas en la plantilla cambia todas las vistas.
- `EstadoManual` solo se usa donde no hay cálculo posible (P1-03 y P3-01).
- La presión asistencial no tiene umbral por unidad en su ficha, que pide equilibrio de cargas: es verde a menos
  del 5 % de la media de las unidades y roja a más del 15 %, por arriba o por abajo. Ese 5 % y ese 15 % son
  criterio del cuadro de mando, no del proyecto.
- La actividad del PDF viene en totales acumulados. Se muestra por fisioterapeuta y, en sesiones y valoraciones,
  por mes, para poder comparar centros y periodos.
- Un indicador añadido sin umbrales usa un margen sobre su meta: 10 % si mayor es mejor, 30 % si menor es mejor.

## Tipo de indicador (Donabedian)

Cada indicador conserva su perspectiva del CMI y lleva además una etiqueta según el modelo de Donabedian
(JAMA 1988;260(12):1743-8, doi:10.1001/jama.260.12.1743). Son dos ejes distintos: la perspectiva dice desde
dónde se mira el servicio y el tipo, qué parte de la atención se mide. La ficha razona cada caso.

| Tipo | Indicadores |
|---|---|
| Estructura | P4-01, P4-02 |
| Proceso | P1-01, P1-02, P1-03, P1-04, P2-03, P2-04, P3-02 |
| Resultado | P2-01, P2-02, P3-01 |

La clasificación es propia del cuadro de mando. El proyecto técnico no cita este modelo: ordena las fichas con
la lógica RADAR del modelo EFQM.

## Seguridad

Todo lo que viene de un fichero se escapa antes de mostrarse, la página lleva una política de contenido que
bloquea cualquier conexión saliente y pdf.js se abre sin evaluación de código (CVE-2024-4367).

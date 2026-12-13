/* Estado de la página y acceso a los datos por periodo, unidad e indicador. */
const estado = {
  data: clon(DATOS_PRECARGADOS),
  actividad: [],            // informes PDF cargados; se vuelven a fusionar si cambia la hoja Unidades
  fuentes: { CMI: DATOS_PRECARGADOS.fuente, Unidades: DATOS_PRECARGADOS.fuente },
  periodos: [],
  periodoSel: null,
  sortCol: "Unidad",
  sortDir: 1,
  disenoCMI: "okr",         // okr | tarjetas | barras | medidores
  vistaUnidad: "tabla",     // tabla | heatmap
  compA: null, compB: null,
  unidadOKR: null,
};

const el = id => document.getElementById(id);
const columnas = () => estado.data.operativoCols;
const columna = clave => columnas().find(c => c.clave === clave);
const unidadesDe = p => estado.data.unidades.filter(u => u.Periodo === p);
const cmiDe = p => estado.data.cmi.filter(c => c.Periodo === p);
const regCMI = (p, cod) => cmiDe(p).find(c => c.Codigo === cod) || null;
const valorCMI = (p, cod) => { const r = regCMI(p, cod); return r ? numES(r.Valor) : null; };

/** Valor comparable de una unidad. La actividad del PDF viene en totales acumulados del año:
    se reparte por fisioterapeuta y, si es acumulada, por mes transcurrido. */
function valorUnidad(u, col) {
  const v = numES(u[col.clave]);
  if (v === null || !col.porFisio) return v;
  const fisios = numES(u.Fisioterapeutas), per = partesPeriodo(u.Periodo);
  if (!fisios || (col.acumulado && !per)) return null;
  return v / fisios / (col.acumulado ? per.mes : 1);
}

function mediaUnidades(p, col) {
  return media(unidadesDe(p).map(u => valorUnidad(u, col)).filter(v => v !== null));
}
const mediasDe = p => Object.fromEntries(columnas().map(c => [c.clave, mediaUnidades(p, c)]));
const columnasConDatos = p => columnas().filter(c => mediaUnidades(p, c) !== null);

/** Indicador del CMI que fija la meta y los umbrales de una columna por unidad. */
function regDeColumna(p, col) {
  if (!col.codigo) return null;
  const otros = estado.data.cmi.filter(c => c.Codigo === col.codigo);
  return regCMI(p, col.codigo) || otros[otros.length - 1] || CATALOGO[col.codigo] || null;
}

function estadoUnidad(p, col, v, medias) {
  if (col.tipo !== "meta") return estadoRelativo(v, medias[col.clave], col.direccion, col.tipo);
  const reg = regDeColumna(p, col);
  return reg ? estadoUmbral(v, umbralesDe(reg), reg.Direccion) : "neutro";
}

/** Cuántas unidades alcanzan la meta de un indicador: la media puede cumplirla y varias unidades no. */
function unidadesEnMeta(reg) {
  const col = columnas().find(c => c.codigo === reg.Codigo), meta = numES(reg.MetaNum);
  if (!col || meta === null || !reg.Direccion) return null;
  const vals = unidadesDe(reg.Periodo).map(u => valorUnidad(u, col)).filter(v => v !== null);
  return vals.length ? { si: vals.filter(v => alcanza(v, meta, reg.Direccion)).length, total: vals.length } : null;
}

function recomputarPeriodos() {
  const todos = [...estado.data.unidades, ...estado.data.cmi].map(x => x.Periodo).filter(Boolean);
  estado.periodos = ordenarPeriodos([...new Set(todos)]);
  if (!estado.periodos.includes(estado.periodoSel)) estado.periodoSel = estado.periodos[estado.periodos.length - 1] || null;
}
function periodoAnterior(p) {
  const i = estado.periodos.indexOf(p);
  return i > 0 ? estado.periodos[i - 1] : null;
}

function gruposCMI(p) {
  const g = {};
  cmiDe(p).forEach(c => { (g[c.Objetivo] = g[c.Objetivo] || []).push(c); });
  return Object.keys(g).sort().map(obj => ({ obj, nombre: (estado.data.objetivos || {})[obj] || "", regs: g[obj] }));
}
function contarEstados(regs) {
  const n = { verde: 0, ambar: 0, rojo: 0, neutro: 0 };
  regs.forEach(c => { n[estadoCMI(c)]++; });
  return n;
}

// ---------- piezas comunes ----------
const pill = e => '<span class="pill ' + e + '">' + ESTADOS[e].txt + "</span>";
const signo = dir => (dir === "menor_mejor" ? "≤ " : "≥ ");
const sinDatosCMI = p => '<p class="vacio">' + esc(p || "Este periodo") + " no tiene datos del CMI. Elige otro periodo en Configuración o carga la plantilla.</p>";

/** Meta del indicador y, si el verde exige más que la meta, desde dónde empieza. */
function textoMeta(reg) {
  const meta = numES(reg.MetaNum), u = umbralesDe(reg), uni = reg.Unidad ? " " + reg.Unidad : "";
  const extra = meta !== null && u && u.verde !== meta ? ". Verde desde " + fmtRef(u.verde) + uni : "";
  return (reg.Meta || (meta === null ? "—" : signo(reg.Direccion) + fmtRef(meta) + uni)) + extra;
}
function metaCorta(reg) {
  const meta = numES(reg.MetaNum);
  return meta === null ? reg.Meta || "—" : signo(reg.Direccion) + fmtRef(meta) + (reg.Unidad ? " " + reg.Unidad : "");
}

const etiquetaTipo = f => '<span class="tipo">' + f.tipo + "</span>";

/** Tipo de indicador según Donabedian y botón que abre su ficha. */
function infoBtn(reg) {
  return FICHAS[reg.Codigo]
    ? ' <span class="tipo-ficha">' + etiquetaTipo(FICHAS[reg.Codigo]) + '<button class="info-btn no-print" type="button" data-ficha="' + esc(reg.Codigo) + '" aria-label="Ficha de ' + esc(reg.Codigo) + " " + esc(reg.Indicador) + '">ⓘ</button></span>'
    : "";
}

/** Una casilla por indicador, coloreada por su estado. */
function segmentos(regs) {
  const orden = ["verde", "ambar", "rojo", "neutro"], n = contarEstados(regs);
  const txt = orden.filter(e => n[e]).map(e => n[e] + " " + ESTADOS[e].txt.toLowerCase()).join(", ");
  return '<div class="segmentos" role="img" aria-label="' + txt + '">' +
    orden.map(e => ('<span class="seg ' + e + '"></span>').repeat(n[e])).join("") + "</div>";
}

function listaObjetivos(p) {
  return gruposCMI(p).map(g => '<div class="ov-fila"><div class="ov-nombre"><span class="cod">' + esc(g.obj) + "</span> " + esc(g.nombre) + "</div>" +
    segmentos(g.regs) + '<div class="ov-cuenta">' + contarEstados(g.regs).verde + " de " + g.regs.length + "</div></div>").join("");
}

function listaAlertas(p) {
  const rojos = cmiDe(p).filter(c => estadoCMI(c) === "rojo");
  if (!rojos.length) return "<p>Ningún indicador en alerta.</p>";
  return '<ul class="alertas">' + rojos.map(c => "<li><span class=\"cod\">" + esc(c.Codigo) + "</span><span>" + esc(c.Indicador) + "</span>" +
    "<strong>" + (numES(c.Valor) === null ? "Sin medir" : esc(conUnidad(numES(c.Valor), c.Unidad))) + "</strong></li>").join("") + "</ul>";
}

function sparkline(valores, metaNum) {
  const pts = valores.filter(v => v !== null);
  if (pts.length < 2) return "";
  const w = 320, h = 64, px = 6, py = 8;
  const todos = metaNum === null || metaNum === undefined ? pts : [...pts, metaNum];
  const min = Math.min(...todos), rng = Math.max(...todos) - min || 1;
  const x = i => px + (i * (w - 2 * px)) / (valores.length - 1);
  const y = v => h - py - ((v - min) / rng) * (h - 2 * py);
  const pos = valores.map((v, i) => (v === null ? null : [x(i).toFixed(1), y(v).toFixed(1)])).filter(Boolean);
  const meta = todos === pts ? "" : '<line class="spark-meta" x1="' + px + '" x2="' + (w - px) + '" y1="' + y(metaNum).toFixed(1) + '" y2="' + y(metaNum).toFixed(1) + '"/>';
  return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '" aria-hidden="true">' + meta +
    '<path class="spark-line" d="M' + pos.map(q => q.join(" ")).join(" L") + '"/>' +
    pos.map(q => '<circle class="spark-dot" cx="' + q[0] + '" cy="' + q[1] + '" r="3"/>').join("") + "</svg>";
}

/* Núcleo: lectura de valores, periodos, umbrales y semáforo. Sin acceso a la página. */

// Márgenes genéricos: solo para indicadores sin umbrales propios (metas añadidas o cambiadas a mano)
const TOL_MAYOR = 0.10;
const TOL_MENOR = 0.30;
// Indicadores sin umbral en su ficha: se comparan con la media de las unidades
const REL_VERDE = 0.05;
const REL_ROJO = 0.15;

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const ESTADOS = {
  verde: { txt: "En objetivo", glifo: "✓" },
  ambar: { txt: "En vigilancia", glifo: "▲" },
  rojo: { txt: "En alerta", glifo: "✕" },
  neutro: { txt: "Sin semáforo", glifo: "–" },
};

// Indicadores de la línea base, por código: definen dirección, meta y umbrales cuando el fichero no los trae
const CATALOGO = Object.fromEntries(DATOS_PRECARGADOS.cmi.map(c => [c.Codigo, c]));

const clon = o => JSON.parse(JSON.stringify(o));
const sinTildes = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "");
const vacio = v => v === null || v === undefined || String(v).trim() === "";
const suma = a => a.reduce((x, y) => x + y, 0);
const media = a => (a.length ? suma(a) / a.length : null);

/** Escapa texto procedente de ficheros antes de insertarlo en HTML. */
function esc(v) {
  return String(v === null || v === undefined ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function numES(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return isFinite(v) ? v : null;
  let s = String(v).replace(/[%\s]/g, "");
  if (s.indexOf(",") !== -1) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, ""); // 1.053.329
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}

/** Enteros con punto de miles: "80.025" son ochenta mil veinticinco, no ochenta. */
function enteroES(v) {
  if (typeof v === "number") return isFinite(v) ? Math.round(v) : null;
  if (vacio(v)) return null;
  const s = String(v).replace(/\s/g, "");
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return parseInt(s.replace(/\./g, ""), 10);
  const n = numES(s);
  return n === null ? null : Math.round(n);
}

function fmt(v, dec) {
  if (v === null || v === undefined || isNaN(v)) return "—";
  const d = dec === undefined ? (Number.isInteger(v) ? 0 : 2) : dec;
  return v.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
}
/** Metas y umbrales: sin ceros de relleno (74,5 y no 74,50). */
const fmtRef = v => (v === null ? "—" : v.toLocaleString("es-ES", { maximumFractionDigits: 2 }));
const conUnidad = (v, u) => fmt(v) + (v !== null && u ? " " + u : "");

// ---------- periodos ----------
function etiquetaPeriodo(mes, anio) {
  const m = Number(mes), a = Number(anio) < 100 ? 2000 + Number(anio) : Number(anio);
  return m >= 1 && m <= 12 ? MESES[m - 1] + "-" + a : null;
}

/** Lleva cualquier forma habitual de escribir un mes (también las fechas en que Excel
    convierte "Mar-2026") a la etiqueta única "Mmm-AAAA". Lo que no reconoce lo deja igual. */
function normalizarPeriodo(v, base1904) {
  if (vacio(v)) return null;
  if (v instanceof Date) return etiquetaPeriodo(v.getMonth() + 1, v.getFullYear());
  const s = String(v).trim();
  if (/^\d{5}(\.\d+)?$/.test(s)) { // número de serie de Excel
    const f = new Date(Date.UTC(1899, 11, 30) + (Math.floor(Number(s)) + (base1904 ? 1462 : 0)) * 864e5);
    return etiquetaPeriodo(f.getUTCMonth() + 1, f.getUTCFullYear());
  }
  let m = s.match(/^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?(?:[T ].*)?$/);
  if (m) return etiquetaPeriodo(m[2], m[1]) || s;
  m = s.match(/^\d{1,2}[-/](\d{1,2})[-/](\d{4}|\d{2})$/); // día/mes/año
  if (m) return etiquetaPeriodo(m[1], m[2]) || s;
  m = s.match(/^(\d{1,2})[-/](\d{4})$/);
  if (m) return etiquetaPeriodo(m[1], m[2]) || s;
  m = sinTildes(s).match(/^([A-Za-z]{3,})\.?[-/\s]+(?:de\s+)?(\d{4}|\d{2})$/);
  if (m) {
    const i = MESES.findIndex(x => x.toLowerCase() === m[1].slice(0, 3).toLowerCase());
    if (i >= 0) return etiquetaPeriodo(i + 1, m[2]);
  }
  return s;
}

function partesPeriodo(p) {
  const m = String(p || "").match(/^([A-Z][a-z]{2})-(\d{4})$/);
  const i = m ? MESES.indexOf(m[1]) : -1;
  return i >= 0 ? { mes: i + 1, anio: Number(m[2]) } : null;
}
function clavePeriodo(p) {
  const x = partesPeriodo(p);
  return x ? x.anio + "-" + String(x.mes).padStart(2, "0") : String(p || "");
}
const ordenarPeriodos = ps => [...ps].sort((a, b) => (clavePeriodo(a) < clavePeriodo(b) ? -1 : clavePeriodo(a) > clavePeriodo(b) ? 1 : 0));

// ---------- vocabulario de la plantilla ----------
function normalizarDireccion(v) {
  const s = sinTildes(v === null || v === undefined ? "" : v).toLowerCase().replace(/[^a-z]/g, "");
  if (/^menor(es)?mejor$|^menor$/.test(s)) return "menor_mejor";
  if (/^mayor(es)?mejor$|^mayor$/.test(s)) return "mayor_mejor";
  return null;
}
function normalizarEstado(v) {
  const s = sinTildes(v === null || v === undefined ? "" : v).toLowerCase().trim();
  if (s === "amarillo") return "ambar";
  return ["verde", "ambar", "rojo"].includes(s) ? s : null;
}

// ---------- umbrales y semáforo ----------
/** Valor a partir del cual un indicador pasa a verde y a ámbar.
    Orden: umbrales del fichero, umbrales de la ficha, margen genérico sobre la meta. */
function umbralesDe(reg) {
  if (!reg || !reg.Direccion) return null;
  const meta = numES(reg.MetaNum), cat = CATALOGO[reg.Codigo];
  const propios = { verde: numES(reg.UmbralVerde), ambar: numES(reg.UmbralAmbar) };
  const ficha = cat ? { verde: numES(cat.UmbralVerde), ambar: numES(cat.UmbralAmbar) } : { verde: null, ambar: null };
  const metaCambiada = cat && meta !== null && meta !== numES(cat.MetaNum);
  const heredados = propios.verde === ficha.verde && propios.ambar === ficha.ambar;
  // Si alguien cambia la meta y deja los umbrales de origen, mandan los que salen de la meta nueva
  if (propios.verde !== null && propios.ambar !== null && !(metaCambiada && heredados)) return propios;
  if (ficha.verde !== null && !metaCambiada) return ficha;
  if (meta === null) return null;
  return { verde: meta, ambar: reg.Direccion === "menor_mejor" ? meta * (1 + TOL_MENOR) : meta * (1 - TOL_MAYOR) };
}

const alcanza = (v, ref, dir) => (dir === "menor_mejor" ? v <= ref : v >= ref);

function estadoUmbral(v, u, dir) {
  if (v === null || !u || !dir) return "neutro";
  return alcanza(v, u.verde, dir) ? "verde" : alcanza(v, u.ambar, dir) ? "ambar" : "rojo";
}

/** El cálculo manda; el estado manual solo vale donde no hay nada que calcular. */
function estadoCMI(reg) {
  const e = estadoUmbral(numES(reg.Valor), umbralesDe(reg), reg.Direccion);
  return e !== "neutro" ? e : reg.EstadoManual || "neutro";
}

/** "relativo": mejor o peor que la media. "equilibrio": cerca de la media, por arriba o por abajo. */
function estadoRelativo(v, med, dir, tipo) {
  if (v === null || !med) return "neutro";
  const dev = (v - med) / med;
  const bueno = tipo === "equilibrio" ? -Math.abs(dev) : dir === "menor_mejor" ? -dev : dev;
  if (bueno >= (tipo === "equilibrio" ? -REL_VERDE : REL_VERDE)) return "verde";
  return bueno <= -REL_ROJO ? "rojo" : "ambar";
}

/** Recorrido hecho desde el punto de partida hasta la meta, de 0 a 100. */
function avance(reg) {
  const v = numES(reg.Valor), p = numES(reg.PuntoPartida), meta = numES(reg.MetaNum);
  if (v === null || meta === null || !reg.Direccion) return null;
  if (alcanza(v, meta, reg.Direccion)) return 100;
  if (p === null || p === meta) return null;
  return Math.max(0, Math.min(100, ((v - p) / (meta - p)) * 100));
}

function tendencia(actual, anterior, dir) {
  if (actual === null || anterior === null) return null;
  const d = actual - anterior;
  if (Math.abs(d) < 1e-9) return { cls: "igual", txt: "Sin cambios" };
  const mejora = dir === "menor_mejor" ? d < 0 : d > 0;
  return { cls: !dir ? "igual" : mejora ? "mejora" : "empeora", txt: (d > 0 ? "▲ " : "▼ ") + fmt(Math.abs(d)) };
}

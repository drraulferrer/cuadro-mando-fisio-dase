/* Vistas del CMI: Resumen, CMI estratégico (cuatro diseños), Ejecutivo y ficha de indicador. */

const KPIS = ["DemoraVI", "DemoraTto", "ObjAltaPct", "CarteraPct"];

function tarjetaKPI(p, col, medias) {
  const reg = regCMI(p, col.codigo), oficial = reg ? numES(reg.Valor) : null;
  const ref = regDeColumna(p, col);
  const v = oficial !== null ? oficial : medias[col.clave];
  if (v === null) return "";
  const prev = periodoAnterior(p);
  const vAnt = !prev ? null : oficial !== null ? valorCMI(prev, col.codigo) : mediaUnidades(prev, col);
  const t = tendencia(v, vAnt, ref ? ref.Direccion : col.direccion);
  const e = ref ? estadoUmbral(v, umbralesDe(ref), ref.Direccion) : "neutro";
  const nombre = ref ? ref.Indicador : col.etiqueta;
  const f = ref && FICHAS[ref.Codigo], comunidad = f && /^Comunidad de Madrid/.test(f.referencia) ? ". " + f.referencia : "";
  const pie = ref ? "Meta " + metaCorta(ref) + comunidad : "Media de las unidades";
  return '<div class="card ' + e + '"><div class="k">' + esc(nombre) + '</div><div class="v">' + fmt(v, Number.isInteger(v) ? 0 : oficial !== null ? 2 : 1) +
    (ref ? ' <span class="uni">' + esc(ref.Unidad) + "</span>" : "") + '</div><div class="det">' + esc(pie) + "</div>" +
    (t ? '<div class="delta ' + t.cls + '">' + t.txt + " desde " + esc(prev) + "</div>" : "") + (ref ? pill(e) : "") + "</div>";
}

function renderResumen() {
  const p = estado.periodoSel, regs = cmiDe(p), n = contarEstados(regs), medias = mediasDe(p);
  el("resumenCards").hidden = !regs.length;
  el("resumenCards").innerHTML = ["verde", "ambar", "rojo"].map(e => '<div class="card ' + e + '"><div class="k">' + ESTADOS[e].txt +
    '</div><div class="v">' + n[e] + "</div></div>").join("");
  const base = KPIS.map(columna).filter(Boolean);
  const html = base.map(c => tarjetaKPI(p, c, medias)).join("") ||
    columnas().filter(c => c.porFisio).map(c => tarjetaKPI(p, c, medias)).join("");
  el("resumenMedias").innerHTML = html;
  el("resumenVacio").innerHTML = regs.length ? "" : sinDatosCMI(p);
  el("resumenDetalle").hidden = !regs.length;
  el("ovAlertas").innerHTML = regs.length ? listaAlertas(p) : "";
  el("ovObjetivos").innerHTML = listaObjetivos(p);
}

// ---------- CMI estratégico ----------
function filaKR(c) {
  const e = estadoCMI(c), v = numES(c.Valor), av = avance(c), um = unidadesEnMeta(c);
  return '<tr class="' + e + '" data-kr="' + esc(c.Codigo) + '"><td class="kr-nombre"><span class="cod">' + esc(c.Codigo) + "</span> " + esc(c.Indicador) + infoBtn(c) + "</td>" +
    '<td data-t="Actual"><strong>' + (v === null ? "Sin medir" : esc(conUnidad(v, c.Unidad))) + "</strong></td>" +
    '<td data-t="Meta">' + esc(textoMeta(c)) + (um ? '<span class="sub">' + um.si + " de " + um.total + " unidades cumplen la meta</span>" : "") + "</td>" +
    '<td data-t="Avance">' + (av === null ? "—" : '<span class="avance"><span class="av-pista"><span class="av-relleno ' + e + '" style="width:' + av.toFixed(0) + '%"></span></span>' + Math.round(av) + " %</span>") + "</td>" +
    '<td data-t="Estado">' + pill(e) + "</td></tr>";
}
function bloqueOKR(g) {
  return '<section class="okr-obj"><div class="okr-cab"><h2><span class="cod">' + esc(g.obj) + "</span> " + esc(g.nombre) + "</h2>" +
    segmentos(g.regs) + '<span class="ov-cuenta">' + contarEstados(g.regs).verde + " de " + g.regs.length + " en objetivo</span></div>" +
    '<table class="okr-tabla"><thead><tr><th>Indicador</th><th>Actual</th><th>Meta</th><th>Avance desde la partida</th><th>Estado</th></tr></thead><tbody>' +
    g.regs.map(filaKR).join("") + "</tbody></table></section>";
}

// máximo del eje para barras y medidores
function dominio(c) {
  const vals = [c.Valor, c.MetaNum, c.PuntoPartida, ...estado.periodos.map(p => valorCMI(p, c.Codigo))].map(numES).filter(v => v !== null);
  const max = Math.max(0, ...vals);
  if (/%/.test(c.Unidad || "") && max <= 100 && max > 10) return 100;
  return max <= 0 ? 1 : max * 1.05;
}
const pct = (v, dom) => Math.max(0, Math.min(100, (v / dom) * 100));

function pistaMeta(c, clase) {
  const v = numES(c.Valor), meta = numES(c.MetaNum), dom = dominio(c);
  return '<div class="' + clase + '"><div class="pista-relleno ' + estadoCMI(c) + '" style="width:' + (v === null ? 0 : pct(v, dom)).toFixed(1) + '%"></div>' +
    (meta === null ? "" : '<div class="pista-meta" style="left:' + pct(meta, dom).toFixed(1) + '%"></div>') + "</div>";
}

function barra(c) {
  const e = estadoCMI(c), v = numES(c.Valor);
  return '<div class="barra ' + e + '" data-kr="' + esc(c.Codigo) + '"><div><span class="cod">' + esc(c.Codigo) + "</span> " + esc(c.Indicador) + infoBtn(c) + "</div>" +
    pistaMeta(c, "pista alta") + '<div class="bval">' + esc(conUnidad(v, c.Unidad)) + '</div><div class="bmetatxt">Meta ' + esc(metaCorta(c)) + "</div>" + pill(e) + "</div>";
}

function tarjeta(c, prev) {
  const e = estadoCMI(c), v = numES(c.Valor), meta = numES(c.MetaNum);
  const t = tendencia(v, prev ? valorCMI(prev, c.Codigo) : null, c.Direccion);
  const serie = estado.periodos.map(p => valorCMI(p, c.Codigo));
  return '<div class="ind ' + e + '" data-kr="' + esc(c.Codigo) + '"><div class="ind-top"><span><span class="cod">' + esc(c.Codigo) + "</span>" + infoBtn(c) + "</span>" + pill(e) + "</div>" +
    '<div class="nom">' + esc(c.Indicador) + '</div><div class="valwrap"><span class="val">' + fmt(v) + '</span><span class="uni">' + esc(c.Unidad) + "</span>" +
    (t ? '<span class="delta ' + t.cls + '">' + t.txt + " desde " + esc(prev) + "</span>" : "") + "</div>" +
    (meta !== null && v !== null ? pistaMeta(c, "pista") : "") + '<div class="det">Meta ' + esc(textoMeta(c)) + "</div>" + sparkline(serie, meta) + "</div>";
}

function medidor(c) {
  const e = estadoCMI(c), v = numES(c.Valor), meta = numES(c.MetaNum), dom = dominio(c), r = 80, cx = 100, cy = 96;
  const punto = (fr, rr) => { const a = Math.PI * (1 - fr); return (cx + rr * Math.cos(a)).toFixed(1) + " " + (cy - rr * Math.sin(a)).toFixed(1); };
  const arco = "M" + punto(0, r) + " A" + r + " " + r + " 0 0 1 " + punto(1, r);
  const val = v > 0 ? '<path class="g-val ' + e + '" d="' + arco + '" pathLength="100" stroke-dasharray="' + pct(v, dom).toFixed(2) + ' 100"/>' : "";
  const marca = meta === null ? "" : '<path class="g-meta" d="M' + punto(pct(meta, dom) / 100, r - 11) + " L" + punto(pct(meta, dom) / 100, r + 8) + '"/>';
  return '<div class="gauge ' + e + '" data-kr="' + esc(c.Codigo) + '"><div class="gnom"><span class="cod">' + esc(c.Codigo) + "</span> " + esc(c.Indicador) + infoBtn(c) + "</div>" +
    '<svg viewBox="0 0 200 108" aria-hidden="true"><path class="g-bg" d="' + arco + '"/>' + val + marca + "</svg>" +
    '<div class="gval">' + fmt(v) + ' <span class="uni">' + esc(c.Unidad) + '</span></div><div class="det">Meta ' + esc(metaCorta(c)) + "</div>" + pill(e) + "</div>";
}

function renderCMI() {
  const p = estado.periodoSel, grupos = gruposCMI(p), prev = periodoAnterior(p), modo = estado.disenoCMI;
  const pintor = { tarjetas: ["ind-grid", c => tarjeta(c, prev)], barras: ["barras", barra], medidores: ["gauge-grid", medidor] }[modo];
  el("cmiBox").innerHTML = !grupos.length ? sinDatosCMI(p) : !pintor ? grupos.map(bloqueOKR).join("")
    : grupos.map(g => '<section class="obj-grupo"><h2><span class="cod">' + esc(g.obj) + "</span> " + esc(g.nombre) + '</h2><div class="' + pintor[0] + '">' + g.regs.map(pintor[1]).join("") + "</div></section>").join("");
}

// ---------- Ejecutivo: una página para imprimir ----------
function renderEjecutivo() {
  const p = estado.periodoSel, regs = cmiDe(p), n = contarEstados(regs);
  const izq = !regs.length ? sinDatosCMI(p)
    : '<div class="ejec-sem">' + ["verde", "ambar", "rojo"].map(e => '<span class="pill ' + e + '">' + n[e] + " " + ESTADOS[e].txt.toLowerCase() + "</span>").join("") + "</div>" +
      "<h2>Indicadores en objetivo</h2>" + listaObjetivos(p) + "<h2>Indicadores en alerta</h2>" + listaAlertas(p);
  el("ejecBox").innerHTML = '<div class="ejec-cols"><div>' + izq + '</div><div><h2>Unidades</h2><div class="heat-wrap"><table class="heat">' + tablaUnidades(p, true) + "</table></div></div></div>";
}

// ---------- ficha del indicador ----------
let focoPrevio = null;

function umbralesTexto(reg, f) {
  const u = umbralesDe(reg), cat = CATALOGO[reg.Codigo], uni = reg.Unidad ? " " + reg.Unidad : "";
  if (!u || (cat && u.verde === cat.UmbralVerde && u.ambar === cat.UmbralAmbar)) return f.umbrales;
  const menor = reg.Direccion === "menor_mejor";
  return { verde: signo(reg.Direccion) + fmtRef(u.verde) + uni, ambar: "hasta " + fmtRef(u.ambar) + uni, rojo: (menor ? "> " : "< ") + fmtRef(u.ambar) + uni };
}

function abrirFicha(cod) {
  const f = FICHAS[cod], reg = regCMI(estado.periodoSel, cod) || CATALOGO[cod];
  if (!f || !reg) return;
  const v = numES(reg.Valor), u = umbralesTexto(reg, f);
  el("fichaTit").textContent = cod + " " + reg.Indicador;
  el("fichaEstado").innerHTML = pill(estadoCMI(reg)) + "<span>Actual <strong>" + (v === null ? "sin medir" : esc(conUnidad(v, reg.Unidad))) + "</strong></span><span>Meta <strong>" + esc(reg.Meta || metaCorta(reg)) + "</strong></span>";
  el("fichaPersp").textContent = (estado.data.objetivos || {})[reg.Objetivo] || reg.Objetivo;
  el("fichaTipo").innerHTML = etiquetaTipo(f) + " " + esc(f.porque);
  el("fichaMide").textContent = f.mide;
  el("fichaFormula").textContent = f.formula;
  el("fichaFuente").textContent = f.fuente;
  el("fichaRef").textContent = f.referencia;
  el("fichaUmbrales").innerHTML = ["verde", "ambar", "rojo"].map(e => "<li>" + pill(e) + " " + esc(u[e]) + "</li>").join("");
  el("fichaMejora").innerHTML = f.mejora.map(m => "<li>" + esc(m) + "</li>").join("");
  focoPrevio = document.activeElement;
  el("fichaModal").hidden = false;
  document.body.style.overflow = "hidden";
  el("fichaX").focus();
}

function cerrarFicha() {
  if (el("fichaModal").hidden) return;
  el("fichaModal").hidden = true;
  document.body.style.overflow = "";
  if (focoPrevio && focoPrevio.isConnected) focoPrevio.focus();
}

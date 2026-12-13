/* Pintado general, navegación y arranque. */
const PESTANAS = () => [...document.querySelectorAll('[role="tab"]')];

function activarTab(id, foco) {
  PESTANAS().forEach(t => {
    const si = t.dataset.panel === id;
    t.setAttribute("aria-selected", si);
    t.tabIndex = si ? 0 : -1;
    el(t.dataset.panel).hidden = !si;
    if (si && foco) t.focus();
  });
}

function render() {
  recomputarPeriodos();
  el("periodoSel").innerHTML = [...estado.periodos].reverse().map(p => "<option" + (p === estado.periodoSel ? " selected" : "") + ">" + esc(p) + "</option>").join("");
  el("periodoActual").textContent = estado.periodoSel || "Sin datos";
  renderResumen();
  renderCMI();
  renderOperativa();
  renderOKRUnidad();
  renderTendencias();
  renderEjecutivo();
  const comp = PESTANAS().find(t => t.dataset.panel === "panelTendencias");
  comp.hidden = estado.periodos.length < 2;
  if (comp.hidden && comp.getAttribute("aria-selected") === "true") activarTab("panelResumen");
  el("fuente").textContent = [...new Set(Object.values(estado.fuentes))].join("; ");
}

// ---------- tema ----------
const TEMA_KEY = "cmd_fisio_tema";
function aplicarTema(t) { if (t) document.body.dataset.tema = t; else delete document.body.dataset.tema; }
function initTema() {
  const sel = el("temaSel"); let t = "";
  try { t = localStorage.getItem(TEMA_KEY) || ""; } catch (e) { t = ""; } // navegador sin almacenamiento: tema oficial
  aplicarTema(t);
  sel.value = t;
  sel.addEventListener("change", () => {
    aplicarTema(sel.value);
    try { localStorage.setItem(TEMA_KEY, sel.value); } catch (e) { /* el tema se aplica igual, solo no se recuerda */ }
  });
}

function initConfiguracion() {
  const btn = el("btnConfig"), panel = el("configPanel");
  const abrir = si => { panel.hidden = !si; btn.setAttribute("aria-expanded", si); };
  btn.addEventListener("click", e => { e.stopPropagation(); abrir(panel.hidden); });
  panel.addEventListener("click", e => e.stopPropagation());
  document.addEventListener("click", () => abrir(false));
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { abrir(false); btn.focus(); } });
  el("periodoSel").addEventListener("change", e => { estado.periodoSel = e.target.value; render(); });
  el("disenoSel").value = estado.disenoCMI;
  el("disenoSel").addEventListener("change", e => { estado.disenoCMI = e.target.value; renderCMI(); });
  el("btnCargar").addEventListener("click", () => el("fileInput").click());
  el("fileInput").addEventListener("change", e => { const fs = [...e.target.files]; e.target.value = ""; abrir(false); manejarFicheros(fs); });
  el("btnImprimir").addEventListener("click", () => { abrir(false); window.print(); });
}

function initPestanas() {
  PESTANAS().forEach(t => t.addEventListener("click", () => activarTab(t.dataset.panel)));
  document.querySelector('[role="tablist"]').addEventListener("keydown", e => {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!paso) return;
    const vis = PESTANAS().filter(t => !t.hidden), i = vis.findIndex(t => t.getAttribute("aria-selected") === "true");
    activarTab(vis[(i + paso + vis.length) % vis.length].dataset.panel, true);
  });
}

function initUnidades() {
  document.querySelectorAll("[data-vista]").forEach(b => b.addEventListener("click", () => {
    estado.vistaUnidad = b.dataset.vista;
    document.querySelectorAll("[data-vista]").forEach(x => x.setAttribute("aria-pressed", x === b));
    renderOperativa();
  }));
  el("uniTabla").addEventListener("click", e => { const th = e.target.closest("th[data-col]"); if (th) ordenarPor(th.dataset.col); });
  el("okrUniSel").addEventListener("change", e => { estado.unidadOKR = e.target.value; renderOKRUnidad(); });
  el("okrUniBox").addEventListener("click", e => {
    const b = e.target.closest("[data-uni]");
    if (!b) return;
    estado.unidadOKR = b.dataset.uni;
    renderOKRUnidad();
    el("okrUniSel").focus();
    window.scrollTo(0, 0);
  });
}

function initFicha() {
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-ficha]");
    if (b) abrirFicha(b.dataset.ficha);
    else if (e.target.closest("[data-close]")) cerrarFicha();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") cerrarFicha();
    if (e.key === "Tab" && !el("fichaModal").hidden) { e.preventDefault(); el("fichaX").focus(); } // único control de la ficha
  });
}

function initArrastre() {
  const marca = si => document.body.classList.toggle("soltando", si);
  ["dragover", "dragenter"].forEach(t => document.body.addEventListener(t, e => { e.preventDefault(); marca(true); }));
  ["dragleave", "drop"].forEach(t => document.body.addEventListener(t, e => { e.preventDefault(); marca(false); }));
  document.body.addEventListener("drop", e => { if (e.dataTransfer && e.dataTransfer.files.length) manejarFicheros([...e.dataTransfer.files]); });
}

// acceso para las pruebas automáticas
window.__test = { parsearActividad, normalizarPeriodo, valorUnidad, columna, estado,
  fusionar: r => { estado.actividad = [...estado.actividad, r]; fusionarActividad(r); } };

function init() {
  initTema();
  initConfiguracion();
  initPestanas();
  initUnidades();
  initFicha();
  initArrastre();
  render();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();

/* Requisitos y casos límite del spec (R1-R13, E1-E10), sobre el HTML ya ensamblado. */
const fs = require("fs");
const path = require("path");
const { ROOT, HTML, abrir, cargar, texto, CAB_CMI } = require("./util");
const DATOS = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "data.json"), "utf8"));
const todos = (w, s) => [...w.document.querySelectorAll(s)];
const elegir = (w, id, v) => { const s = w.document.getElementById(id); s.value = v; s.dispatchEvent(new w.Event("change", { bubbles: true })); };
const clic = (w, n) => n.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
const DOS = CAB_CMI + ["Dic-2025;P1-01;Demora;P1;43,63;días;43,63;≤ 35 días;menor_mejor;35;", "Mar-2026;P1-01;Demora;P1;38,10;días;43,63;≤ 35 días;menor_mejor;35;",
  "Dic-2025;P2-01;Objetivos;P2;79,16;%;79,16;≥ 80%;mayor_mejor;80;", "Mar-2026;P2-01;Objetivos;P2;78;%;79,16;≥ 80%;mayor_mejor;80;"].join("\n");

async function contenido({ chk }) {
  const w = await abrir();
  chk(typeof w.XLSX !== "undefined" && typeof w.pdfjsLib !== "undefined", "R1: faltan las librerías embebidas");
  chk(!/<(script|link|img)[^>]+(src|href)=["']https?:/i.test(HTML), "R1: hay recursos externos");
  chk(!/\/\*__[A-Z]+__\*\//.test(HTML), "R1: queda un marcador sin sustituir");
  chk(todos(w, "#cmiBox .okr-obj").length === 4 && todos(w, "#cmiBox [data-kr]").length === 12, "R4: el CMI debe abrir con 4 objetivos y 12 indicadores");
  for (const v of ["tarjetas", "barras", "medidores", "okr"]) {
    elegir(w, "disenoSel", v);
    chk(todos(w, "#cmiBox [data-kr]").length === 12 && todos(w, "#cmiBox [data-kr] .pill").length === 12, "R4: el diseño " + v + " debe mostrar 12 indicadores con su estado");
  }
  chk(todos(w, "#uniTabla tbody tr").length === 19, "R5: deben verse las 19 unidades");
  chk(todos(w, "#uniTabla thead th").length === 8, "R5: unidad y 7 indicadores, sin columnas vacías");
  const nombres = todos(w, "#uniTabla tbody td:first-child").map(t => t.textContent);
  chk(nombres[0] === "Ángela Uriarte", "R11: el orden alfabético debe respetar las tildes, empieza por " + nombres[0]);
  // todas las cifras de la tabla coinciden con los datos de origen
  const filas = Object.fromEntries(todos(w, "#uniTabla tbody tr").map(tr => [tr.cells[0].textContent, [...tr.cells].slice(1).map(c => parseFloat(c.textContent.replace(",", ".")))]));
  const cols = DATOS.operativoCols.slice(0, 7).map(c => c.clave);
  chk(DATOS.unidades.every(u => cols.every((c, i) => Math.abs(filas[u.Unidad][i] - u[c]) <= 0.051)), "R5: alguna cifra por unidad no coincide con los datos");
  chk(/43,63 días/.test(texto(w, "cmiBox")), "R11: coma decimal y unidad");
  chk(texto(w, "resumenCards").replace(/\D+/g, " ").trim() === "2 3 7", "R9: recuento esperado 2, 3 y 7; hay " + texto(w, "resumenCards"));
  chk(todos(w, "#ovAlertas li").length === 7, "R9: deben listarse los 7 indicadores en alerta");
  chk(todos(w, "#ejecBox .heat tbody tr").length === 19 && todos(w, "#ejecBox .ov-fila").length === 4, "Ejecutivo: 4 objetivos y 19 unidades");
}

async function interaccion({ chk }) {
  const w = await abrir(), d = w.document;
  const th = () => d.querySelector('#uniTabla th[data-col="DemoraVI"]');
  clic(w, th().querySelector("button"));
  chk(d.querySelector("#uniTabla tbody td").textContent === "Villablanca" && th().getAttribute("aria-sort") === "descending", "R5: ordenar por demora pone primero Villablanca");
  clic(w, th().querySelector("button"));
  chk(d.querySelector("#uniTabla tbody td").textContent === "Arroyo Medialegua", "R5: el segundo clic invierte el orden");
  clic(w, d.querySelector('[data-vista="heatmap"]'));
  chk(d.getElementById("uniTabla").className === "heat", "Mapa de calor: no cambia la vista");
  clic(w, d.getElementById("btnConfig"));
  chk(!d.getElementById("configPanel").hidden, "Configuración: no se abre");
  clic(w, d.body);
  chk(d.getElementById("configPanel").hidden, "Configuración: no se cierra al pulsar fuera");
  clic(w, d.getElementById("tabCMI"));
  chk(!d.getElementById("panelCMI").hidden && d.getElementById("panelResumen").hidden, "Pestañas: no cambia el panel");
  const b = d.querySelector('[data-ficha="P2-03"]');
  b.focus(); clic(w, b);
  chk(/Cartera de Servicios Estandarizados/.test(texto(w, "fichaModal")) && !d.getElementById("fichaModal").hidden, "Ficha: no abre con la fuente del proyecto");
  d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  chk(d.getElementById("fichaModal").hidden && d.activeElement === b, "Ficha: Escape debe cerrar y devolver el foco");
  elegir(w, "okrUniSel", "Villablanca");
  chk(/Demora de valoración/.test(d.querySelector("#okrUniBox .prio").textContent), "OKR por unidad: la primera prioridad de Villablanca es la demora de valoración");
  chk(/OKR definidos para la unidad/.test(texto(w, "okrUniBox")), "OKR por unidad: faltan los OKR a medida");
  clic(w, d.querySelector('[data-uni="Entrevías"]'));
  chk(d.getElementById("okrUniSel").value === "Entrevías", "OKR por unidad: pulsar una unidad debe abrirla");
  chk(todos(w, "#okrUniSel option").length === 19, "OKR por unidad: 19 unidades en el selector");
}

async function periodos({ chk }) {
  const w = await abrir(), d = w.document;
  chk(d.getElementById("tabTendencias").hidden, "E5: con un periodo no hay comparativa");
  await cargar(w, [DOS, "dos.csv"]);
  chk([...d.getElementById("periodoSel").options].length === 2 && d.getElementById("periodoSel").value === "Mar-2026", "R7: dos periodos y el último seleccionado");
  chk(!d.getElementById("tabTendencias").hidden && todos(w, "#tendBox svg.spark").length === 2, "R8: la comparativa debe aparecer con sus gráficos");
  const fila = c => todos(w, "#tendBox table.cmp tbody tr").find(t => t.textContent.includes(c));
  chk(!!fila("P1-01").querySelector(".mejora"), "R8: bajar la demora es mejora");
  chk(!!fila("P2-01").querySelector(".empeora"), "R8: bajar los objetivos al alta es empeoramiento");
  const av = d.querySelector('#cmiBox [data-kr="P1-01"] .avance').textContent.trim();
  chk(av === "64 %", "Avance de 43,63 a 38,10 con meta 35 debe ser 64 %, es " + av);
  elegir(w, "periodoSel", "Dic-2025");
  chk(/43,63/.test(texto(w, "cmiBox")), "R7: cambiar de periodo debe cambiar el CMI");
}

async function limites({ chk }) {
  let w = await abrir();
  const antes = texto(w, "cmiBox");
  for (const [c, n, re] of [["Foo;Bar\n1;2", "malo.csv", /No se reconoce la estructura/], ["Periodo;Codigo;Valor\n", "vacio.csv", /vacío/], ["x", "foto.png", /No se puede leer/], ["Unidad;DemoraVI\nIbiza;3", "sin.csv", /Periodo/], ["no soy un excel \u0000", "roto.pdf", /./]]) {
    await cargar(w, [c, n]);
    chk(re.test(texto(w, "avisoCarga")) && w.document.getElementById("avisoCarga").classList.contains("error"), "E1/E2/E7: " + n + " debe dar un error claro, da: " + texto(w, "avisoCarga"));
    chk(texto(w, "cmiBox") === antes, "E1: " + n + " no debe alterar los datos en pantalla");
  }
  await cargar(w, ["Periodo;Unidad;Codigo;Fisioterapeutas;DemoraVI\nMar-2026;Nueva;99;1;\nMar-2026;Ibiza;16011410;2;12\n", "hueco.csv"]);
  const fila = todos(w, "#uniTabla tbody tr").find(t => /Nueva/.test(t.textContent));
  chk(fila && fila.cells[1].className === "nodata", "E3: sin dato debe ser una raya, no un cero en rojo");
  w = await abrir();
  const xlsx = fs.readFileSync(path.join(ROOT, "plantillas/Plantilla_Cuadro_Mando_Fisio_DASE.xlsx"));
  await cargar(w, [new w.Uint8Array(xlsx), "plantilla.xlsx"]);
  chk(w.document.getElementById("avisoCarga").className === "aviso ok" && texto(w, "cmiBox") === antes, "R2/R3: la plantilla sin tocar debe dar el mismo cuadro. Aviso: " + texto(w, "avisoCarga"));
  for (const f of ["Plantilla_CMI.csv", "Plantilla_Unidades.csv", "Plantilla_OKR_Unidades.csv"]) {
    await cargar(w, [fs.readFileSync(path.join(ROOT, "plantillas", f), "utf8"), f]);
    chk(w.document.getElementById("avisoCarga").className === "aviso ok", "R2: " + f + " debe cargar sin avisos, da: " + texto(w, "avisoCarga"));
  }
  chk(texto(w, "cmiBox") === antes, "R2: los CSV deben dar el mismo cuadro");
}

async function informePDF({ chk }) {
  const w = await abrir();
  const r = w.__test.parsearActividad(["AÑO 2026", "ACUMULADO Marzo", "CENTRO 16010210 - C.S. PERALES DE TAJUÑA", "Actividad Nº de usuarios pendientes de consulta de valoración inicial 110",
    "Actividad Nº de sesiones individuales 1.209", "Actividad Nº de consultas de valoración inicial realizadas 183", "CENTRO 16010410 - C.S. ARGANDA DEL REY"].join("\n"));
  chk(r.periodo === "Mar-2026" && r.filas.length === 2, "PDF: periodo y centros");
  const p = r.filas[0];
  chk(p.Unidad === "Perales de Tajuña" && p.PendientesVI === 110 && p.SesionesIndiv === 1209 && p.ConsultasVI === 183, "PDF: lectura de cifras");
}

/** Cada indicador lleva su tipo de Donabedian sin perder la perspectiva del CMI. */
async function donabedian({ chk }) {
  const w = await abrir(), d = w.document;
  const esperado = { "P1-01": "Proceso", "P1-02": "Proceso", "P1-03": "Proceso", "P1-04": "Proceso", "P2-01": "Resultado", "P2-02": "Resultado",
    "P2-03": "Proceso", "P2-04": "Proceso", "P3-01": "Resultado", "P3-02": "Proceso", "P4-01": "Estructura", "P4-02": "Estructura" };
  const perspectivas = { P1: "Procesos y accesibilidad", P2: "Resultados clínicos y cobertura", P3: "Ciudadanía y espera percibida", P4: "Personas y aprendizaje" };
  for (const v of ["tarjetas", "barras", "medidores", "okr"]) {
    elegir(w, "disenoSel", v);
    const mal = Object.keys(esperado).filter(c => (d.querySelector('#cmiBox [data-kr="' + c + '"] .tipo') || {}).textContent !== esperado[c]);
    chk(!mal.length, "Donabedian: en la vista " + v + " falta o falla la etiqueta de " + mal.join(", "));
  }
  Object.keys(esperado).forEach(c => {
    clic(w, d.querySelector('[data-ficha="' + c + '"]'));
    chk(d.querySelector("#fichaTipo .tipo") && d.querySelector("#fichaTipo .tipo").textContent === esperado[c], "Donabedian: la ficha de " + c + " debe decir " + esperado[c]);
    chk(texto(w, "fichaTipo").length > esperado[c].length + 20, "Donabedian: la ficha de " + c + " debe razonar la clasificación");
    chk(texto(w, "fichaPersp") === perspectivas[c.slice(0, 2)], "CMI: la ficha de " + c + " debe conservar la perspectiva del proyecto, dice " + texto(w, "fichaPersp"));
  });
}

module.exports = [contenido, interaccion, periodos, limites, informePDF, donabedian];

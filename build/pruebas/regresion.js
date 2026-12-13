/* Una prueba por cada fallo encontrado en la revisión de diciembre de 2026. */
const fs = require("fs");
const path = require("path");
const { ROOT, HTML, abrir, cargar, texto, contador, CAB_CMI, CAB_UNI } = require("./util");

const celda = (w, unidad, col) => {
  const t = w.document.getElementById("uniTabla");
  const i = [...t.querySelectorAll("thead th")].findIndex(th => th.getAttribute("data-col") === col);
  const fila = [...t.querySelectorAll("tbody tr")].find(tr => tr.cells[0].textContent.trim() === unidad);
  return fila && i >= 0 ? fila.cells[i] : null;
};
const kr = (w, cod) => w.document.querySelector('#cmiBox [data-kr="' + cod + '"]');
const estado = n => n && ["verde", "ambar", "rojo", "neutro"].find(c => n.classList.contains(c));

async function umbrales({ chk }) {
  const w = await abrir();
  const esperado = { "P1-01": "ambar", "P1-02": "ambar", "P1-03": "ambar", "P1-04": "rojo", "P2-01": "rojo", "P2-02": "verde",
    "P2-03": "rojo", "P2-04": "verde", "P3-01": "rojo", "P3-02": "rojo", "P4-01": "rojo", "P4-02": "rojo" };
  Object.keys(esperado).forEach(c => chk(estado(kr(w, c)) === esperado[c], "Umbrales: " + c + " debe ser " + esperado[c] + ", es " + estado(kr(w, c))));
  const uni = [["Arganda del Rey", "DemoraVI", "rojo"], ["Ensanche de Vallecas", "DemoraTto", "ambar"], ["Perales de Tajuña", "ObjAltaPct", "rojo"],
    ["Arganda del Rey", "ObjAltaPct", "ambar"], ["Numancia", "DolorBajaPct", "ambar"], ["Entrevías", "CarteraPct", "ambar"], ["Ibiza", "PctAtendida", "ambar"]];
  uni.forEach(([u, c, e]) => chk(estado(celda(w, u, c)) === e, "Umbrales por unidad: " + u + "/" + c + " debe ser " + e + ", es " + estado(celda(w, u, c))));
  chk(/15 de 19 unidades/.test(kr(w, "P2-02") ? kr(w, "P2-02").textContent : ""), "P2-02 debe decir que 15 de 19 unidades cumplen la meta");
  // La presión busca equilibrio: estar muy por debajo de la media no es "bueno"
  chk(estado(celda(w, "Arganda del Rey", "PresionMes")) === "rojo", "Presión: 9 actos (muy por debajo de la media) no puede salir en verde");
}

async function periodoSinCMI({ chk }) {
  const w = await abrir();
  await cargar(w, [CAB_UNI + "Mar-2026;Villablanca;16014010;80025;2;1,8;79;14;17;80;95;55\n", "u.csv"]);
  chk(!/Ning[uú]n indicador en alerta|Sin indicadores cr/i.test(texto(w, "panelResumen")), "Sin CMI no puede afirmar que no hay alertas");
  chk(/no tiene datos del CMI/i.test(texto(w, "panelResumen")), "Sin CMI debe decirlo expresamente");
}

async function fechasExcel({ chk }) {
  const w = await abrir(), X = w.XLSX;
  const wb = X.read(fs.readFileSync(path.join(ROOT, "plantillas/Plantilla_Cuadro_Mando_Fisio_DASE.xlsx")), { type: "buffer" });
  ["Unidades", "CMI"].forEach(n => {
    const filas = X.utils.sheet_to_json(wb.Sheets[n], { defval: null });
    wb.Sheets[n] = X.utils.json_to_sheet(filas.concat(filas.map(r => ({ ...r, Periodo: 46082 })))); // 1-mar-2026
  });
  await cargar(w, [new w.Uint8Array(X.write(wb, { type: "array", bookType: "xlsx" })), "f.xlsx"]);
  const ops = [...w.document.querySelectorAll("#periodoSel option")].map(o => o.value);
  chk(ops.join() === "Mar-2026,Dic-2025", "Fecha de Excel: periodos esperados Mar-2026,Dic-2025; hay " + ops.join());
  chk(!!celda(w, "Villablanca", "DemoraVI"), "Fecha de Excel: el periodo nuevo debe mostrar sus unidades");
  const n = w.__test.normalizarPeriodo;
  [["mar-26", "Mar-2026"], ["01/03/2026", "Mar-2026"], ["2026-03", "Mar-2026"], ["marzo 2026", "Mar-2026"], ["Mar-2026", "Mar-2026"], ["sept-26", "Sep-2026"], [46082, "Mar-2026"]]
    .forEach(([e, s]) => chk(n && n(e) === s, "Periodo " + e + " debe leerse como " + s + ", da " + (n && n(e))));
}

async function direccion({ chk }) {
  const w = await abrir();
  await cargar(w, [CAB_CMI + "Mar-2026;P1-01;Demora;P1;79;días;43,63;≤ 35;Menor_mejor ;35;\nMar-2026;P1-02;Tto;P1;20;días;8;≤ 7;;7;\nMar-2026;X-01;Otro;P1;5;u;1;x;;9;\n", "d.csv"]);
  chk(estado(kr(w, "P1-01")) === "rojo", "Dirección con mayúscula y espacio: 79 días debe ser rojo, es " + estado(kr(w, "P1-01")));
  chk(estado(kr(w, "P1-02")) === "rojo", "Dirección vacía en indicador conocido: 20 días debe ser rojo, es " + estado(kr(w, "P1-02")));
  chk(estado(kr(w, "X-01")) === "neutro", "Dirección vacía en indicador desconocido: sin semáforo, es " + estado(kr(w, "X-01")));
  chk(/Direccion/.test(texto(w, "avisoCarga")), "La dirección no reconocida debe avisarse");
}

async function seguridad({ chk }) {
  const w = await abrir(), malo = '<img src=x onerror="window.__pwn=1">';
  await cargar(w,
    [CAB_UNI + "Mar-2026;" + malo + ";1;1;1;1;1;1;1;1;1;1\nAbr-2026;" + malo + ";1;1;1;1;1;1;1;1;1;1\n", malo + ".csv"],
    [CAB_CMI + ["Mar-2026", "Abr-2026"].map(p => [p, malo, malo, malo, "1", malo, "1", malo, "mayor_mejor", "2", malo].join(";")).join("\n"), "c.csv"],
    ["Periodo;Unidad;Codigo;Objetivo;KR;Valor;Meta;Direccion;Prioridad\n" + ["Abr-2026", malo, "1", malo, malo, malo, malo, malo, malo].join(";"), "o.csv"]);
  for (const v of ["okr", "tarjetas", "barras", "medidores"]) {
    const s = w.document.getElementById("disenoSel"); s.value = v; s.dispatchEvent(new w.Event("change"));
    chk(!w.document.querySelector("main img"), "Inyección: hay HTML del fichero en la vista " + v);
  }
  chk(!w.document.querySelector("img"), "Inyección: hay HTML del fichero en la página");
  chk(!w.__pwn, "Inyección: se ha ejecutado código del fichero");
  chk(/Content-Security-Policy/.test(HTML) && /connect-src 'none'/.test(HTML), "Falta la política que impide enviar datos fuera");
  chk(/isEvalSupported:\s*false/.test(HTML), "pdf.js debe abrirse con isEvalSupported:false (CVE-2024-4367)");
}

async function coherencia({ chk }) {
  let w = await abrir();
  chk(/43,63/.test(texto(w, "resumenMedias")), "El Resumen debe mostrar la misma demora que el CMI (43,63)");
  await cargar(w, [CAB_CMI + "Dic-2025;P1-01;Demora;P1;43,63;días;43,63;≤ 50 días;menor_mejor;50;\n", "m.csv"]);
  chk(/≤ 50/.test(texto(w, "resumenMedias")) && !/≤ 35/.test(texto(w, "resumenMedias")), "Cambiar la meta en la plantilla debe cambiar el Resumen");
  chk(estado(celda(w, "Entrevías", "DemoraVI")) === "verde", "Cambiar la meta debe cambiar la tabla por unidad");
  chk(/m\.csv/.test(texto(w, "fuente")), "El pie debe citar el fichero cargado");

  w = await abrir();
  await cargar(w, [CAB_CMI + "Mar-2026;P4-02;Circuitos;P4;19;unid.;0;19;mayor_mejor;19;rojo\nMar-2026;P3-01;Satisf;P3;;;;al alza;mayor_mejor;;Ámbar\n", "e.csv"]);
  chk(estado(kr(w, "P4-02")) === "verde", "P4-02 con 19 de 19 debe ser verde aunque el estado manual diga rojo");
  chk(estado(kr(w, "P3-01")) === "ambar", "El estado manual 'Ámbar' (con tilde) debe reconocerse");

  w = await abrir();
  await cargar(w, ["Periodo;Unidad;DemoraVI\nMar-2026;Villablanca;60\n", "f.csv"]);
  chk(/CarteraPct/.test(texto(w, "avisoCarga")) && !/PendientesVI/.test(texto(w, "avisoCarga")), "Debe quedar a la vista qué columnas faltan");

  w = await abrir();
  await cargar(w, [CAB_UNI + "Mar-2026;Villablanca;16014010;80.025;2;1,8;79;14;17;80;95;55\n", "p.csv"]);
  chk(/80\.025/.test(texto(w, "okrUniBox")), "Población 80.025 debe leerse como ochenta mil veinticinco");
}

async function actividad({ chk }) {
  const w = await abrir(), t = w.__test;
  if (!t.fusionar) { chk(false, "Actividad: falta el ajuste por fisioterapeuta"); return; }
  const inf = (mes, n) => ["AÑO 2026", "ACUMULADO " + mes, "CENTRO 16010410 - C.S. ARGANDA DEL REY", "Nº de sesiones individuales " + n, "CENTRO 16010610 - C.S. SANTA MONICA", "Nº de sesiones individuales " + 4 * n].join("\n");
  t.fusionar(t.parsearActividad(inf("Marzo", 600)), "a.pdf");
  t.fusionar(t.parsearActividad(inf("Junio", 1200)), "b.pdf");
  const v = (u, p) => t.valorUnidad(t.estado.data.unidades.find(x => x.Unidad === u && x.Periodo === p), t.columna("SesionesIndiv"));
  chk(v("Arganda del Rey", "Mar-2026") === 200, "Sesiones: 600 acumuladas en marzo con 1 fisio son 200 al mes, da " + v("Arganda del Rey", "Mar-2026"));
  chk(v("Arganda del Rey", "Mar-2026") === v("Santa Mónica", "Mar-2026"), "Sesiones: misma carga por fisio debe dar el mismo valor");
  chk(v("Arganda del Rey", "Jun-2026") === 200, "Sesiones: un acumulado mayor no es una mejora si el ritmo es el mismo");
}

module.exports = [umbrales, periodoSinCMI, fechasExcel, direccion, seguridad, coherencia, actividad];

if (require.main === module) (async () => {
  const r = contador();
  for (const p of module.exports) { try { await p(r); } catch (e) { r.fallos.push(p.name + ": " + e.message); } }
  console.log("REGRESIÓN: " + r.ok + " bien, " + r.fallos.length + " fallos");
  r.fallos.forEach(f => console.log("  ✗ " + f));
  process.exit(r.fallos.length ? 1 : 0);
})();

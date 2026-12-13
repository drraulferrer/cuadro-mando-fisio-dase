/* Carga de ficheros: plantilla (Excel o CSV) e informe de actividad (PDF).
   Cada lector devuelve { capas, avisos } o lanza un Error con un mensaje para la persona. */

const CAMPOS = {
  Unidades: ["Periodo", "Unidad", "Codigo", "Poblacion", "Fisioterapeutas", "PctAtendida", "DemoraVI", "DemoraTto", "PresionMes", "ObjAltaPct", "DolorBajaPct", "CarteraPct", "PendientesVI", "SesionesIndiv", "ConsultasVI"],
  CMI: ["Periodo", "Codigo", "Indicador", "Objetivo", "Valor", "Unidad", "PuntoPartida", "Meta", "Direccion", "MetaNum", "UmbralVerde", "UmbralAmbar", "EstadoManual"],
  OKR_Unidades: ["Periodo", "Unidad", "Codigo", "Objetivo", "KR", "Valor", "Meta", "Direccion", "Prioridad"],
};
const OBLIGATORIAS = { Unidades: ["Periodo", "Unidad"], CMI: ["Periodo", "Codigo", "Valor"], OKR_Unidades: ["Objetivo", "KR"] };
const INDICADORES_UNI = ["PctAtendida", "DemoraVI", "DemoraTto", "PresionMes", "ObjAltaPct", "DolorBajaPct", "CarteraPct"];

const lista = a => [...new Set(a)].join(", ");

function detectarCapa(cols) {
  if (cols.includes("Objetivo") && cols.includes("KR")) return "OKR_Unidades";
  if (cols.includes("Unidad") && INDICADORES_UNI.some(c => cols.includes(c))) return "Unidades";
  if (cols.includes("Codigo") && cols.includes("Valor")) return "CMI";
  return null;
}

/** Iguala las cabeceras con las de la plantilla sin distinguir mayúsculas, tildes ni espacios. */
function igualarCabeceras(filas) {
  const clave = s => sinTildes(s).toLowerCase().replace(/[^a-z0-9]/g, "");
  const oficiales = Object.fromEntries(Object.values(CAMPOS).flat().map(c => [clave(c), c]));
  return filas.map(f => Object.fromEntries(Object.entries(f).map(([k, v]) => [oficiales[clave(k)] || k.trim(), typeof v === "string" ? v.trim() : v])));
}

function sinRepetidos(filas, claveDe, avisos) {
  const m = new Map();
  filas.forEach(f => m.set(claveDe(f), f));
  if (m.size < filas.length) avisos.push("Hay filas repetidas para el mismo periodo: se usa la última.");
  return [...m.values()];
}

function leerUnidades(filas, avisos) {
  const malos = [];
  const out = filas.filter(f => !vacio(f.Unidad)).map(f => {
    const nums = {};
    [...INDICADORES_UNI, "Fisioterapeutas"].forEach(c => {
      nums[c] = numES(f[c]);
      if (nums[c] === null && !vacio(f[c]) && !/^(—|-|n\/?d)$/i.test(String(f[c]))) malos.push(c);
    });
    ["Poblacion", "PendientesVI", "SesionesIndiv", "ConsultasVI"].forEach(c => { nums[c] = enteroES(f[c]); });
    return { ...f, ...nums, Unidad: String(f.Unidad), Codigo: vacio(f.Codigo) ? "" : String(f.Codigo) };
  });
  const faltan = INDICADORES_UNI.filter(c => !Object.keys(filas[0]).includes(c));
  if (faltan.length) avisos.push("Faltan columnas en Unidades, que salen sin dato: " + faltan.join(", ") + ".");
  if (malos.length) avisos.push("Hay valores que no son números en: " + lista(malos) + ".");
  return sinRepetidos(out, f => f.Periodo + "|" + (f.Codigo || f.Unidad), avisos);
}

function leerCMI(filas, avisos) {
  const sinDir = [], malEstado = [];
  const out = filas.filter(f => !vacio(f.Codigo)).map(f => {
    const cod = String(f.Codigo).toUpperCase(), cat = CATALOGO[cod] || {};
    const dir = normalizarDireccion(f.Direccion), man = normalizarEstado(f.EstadoManual);
    if (!dir) sinDir.push(cod);
    if (!man && !vacio(f.EstadoManual)) malEstado.push(cod);
    const o = { ...f, Codigo: cod, Direccion: dir || cat.Direccion || null, EstadoManual: man, Valor: numES(f.Valor) };
    ["Indicador", "Objetivo", "Unidad", "Meta"].forEach(c => { o[c] = vacio(f[c]) ? cat[c] || "" : String(f[c]); });
    return o;
  });
  if (sinDir.length) avisos.push("Direccion vacía o no reconocida en " + lista(sinDir) + ": se usa la de la ficha o, si no existe, el indicador queda sin semáforo.");
  if (malEstado.length) avisos.push("EstadoManual no reconocido en " + lista(malEstado) + ": usa verde, ambar o rojo.");
  return sinRepetidos(out, f => f.Periodo + "|" + f.Codigo, avisos);
}

const leerOKR = filas => filas.filter(f => !vacio(f.KR)).map(f => ({ ...f, Direccion: normalizarDireccion(f.Direccion), Unidad: vacio(f.Unidad) ? "" : String(f.Unidad) }));

/** Valida e incorpora una tabla. No toca los datos en pantalla si algo impide leerla. */
function incorporar(brutas, nombre, base1904) {
  const filas = igualarCabeceras(brutas || []).filter(f => Object.values(f).some(v => !vacio(v)));
  if (!filas.length) throw new Error(nombre + " está vacío o solo tiene cabeceras.");
  const cols = Object.keys(filas[0]), capa = detectarCapa(cols), avisos = [];
  if (!capa) throw new Error("No se reconoce la estructura de " + nombre + ". Usa la plantilla, con las hojas Unidades y CMI.");
  const faltan = OBLIGATORIAS[capa].filter(c => !cols.includes(c));
  if (faltan.length) throw new Error("En " + nombre + " faltan columnas obligatorias: " + faltan.join(", ") + ".");

  const fechadas = filas.map(f => ({ ...f, Periodo: normalizarPeriodo(f.Periodo, base1904) }));
  const raros = fechadas.filter(f => f.Periodo && !partesPeriodo(f.Periodo)).map(f => f.Periodo);
  if (raros.length) avisos.push("Periodos no reconocidos como mes y año: " + lista(raros) + ". Escríbelos como Mar-2026.");
  if (capa === "OKR_Unidades") {
    estado.data = { ...estado.data, okrUnidades: leerOKR(fechadas) };
  } else {
    const validas = fechadas.filter(f => f.Periodo);
    if (validas.length < fechadas.length) avisos.push("Se omiten " + (fechadas.length - validas.length) + " filas de " + capa + " sin periodo.");
    if (!validas.length) throw new Error("Ninguna fila de " + nombre + " tiene periodo.");
    if (capa === "CMI") estado.data = { ...estado.data, cmi: leerCMI(validas, avisos) };
    else { estado.data = { ...estado.data, unidades: leerUnidades(validas, avisos) }; estado.actividad.forEach(fusionarActividad); }
  }
  return { capa, avisos };
}

function leerExcel(buf, nombre) {
  const wb = XLSX.read(buf, { type: "array" });
  const base1904 = !!(wb.Workbook && wb.Workbook.WBProps && wb.Workbook.WBProps.date1904);
  const filasDe = h => XLSX.utils.sheet_to_json(wb.Sheets[h], { defval: null, raw: true });
  const hoja = n => wb.SheetNames.find(s => s.trim().toLowerCase() === n.toLowerCase());
  const hojas = ["Unidades", "CMI", "OKR_Unidades"].map(hoja).filter(Boolean);
  if (!hojas.length) hojas.push(wb.SheetNames[0]);
  const capas = [], avisos = [];
  hojas.forEach(h => {
    try { const r = incorporar(filasDe(h), hojas.length > 1 ? "la hoja " + h : nombre, base1904); capas.push(r.capa); avisos.push(...r.avisos); }
    catch (err) { if (h.toLowerCase() !== "okr_unidades") avisos.push(err.message); } // la hoja de OKR es opcional
  });
  if (!capas.length) throw new Error(avisos.join(" "));
  return { capas, avisos };
}

function parseCSV(texto) {
  const t = texto.replace(/^﻿/, ""), cab = t.split(/\r?\n/)[0] || "";
  const delim = [";", ",", "\t"].sort((a, b) => cab.split(b).length - cab.split(a).length)[0];
  const filas = []; let campo = "", fila = [], comillas = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (comillas) {
      if (ch !== '"') campo += ch;
      else if (t[i + 1] === '"') { campo += '"'; i++; } else comillas = false;
    } else if (ch === '"') comillas = true;
    else if (ch === delim) { fila.push(campo); campo = ""; }
    else if (ch === "\n") { fila.push(campo); filas.push(fila); fila = []; campo = ""; }
    else if (ch !== "\r") campo += ch;
  }
  if (campo !== "" || fila.length) { fila.push(campo); filas.push(fila); }
  if (!filas.length) return [];
  const nombres = filas[0].map(h => h.trim());
  return filas.slice(1).map(f => Object.fromEntries(nombres.map((n, i) => [n, f[i] === undefined ? null : f[i].trim()])));
}

// ---------- informe de actividad en PDF ----------
function periodoDePDF(texto) {
  const anio = (texto.match(/A[ÑN]O\s+(\d{4})/i) || [])[1], mes = (texto.match(/ACUMULADO\s+([A-Za-zÁÉÍÓÚáéíóú]+)/i) || [])[1];
  return anio && mes ? normalizarPeriodo(mes + "-" + anio) : anio || null;
}
const tituloCaso = s => String(s || "").toLowerCase().replace(/(^|\s)(\S)/g, (_, sp, c) => sp + c.toUpperCase()).trim();

/** Del texto del informe a { periodo, filas }. Los totales son acumulados desde enero. */
function parsearActividad(texto) {
  const nombres = Object.fromEntries([...DATOS_PRECARGADOS.unidades, ...estado.data.unidades].filter(u => u.Codigo).map(u => [String(u.Codigo).trim(), u.Unidad]));
  const reCentro = /CENTRO\s+(\d{6,8})\s*-\s*(?:C\.?\s*S\.?\s*)?(.+?)\s*$/i, filas = [];
  texto.split(/\n+/).forEach(ln => {
    const m = ln.match(reCentro);
    if (m) { filas.push({ Codigo: m[1], Unidad: nombres[m[1]] || tituloCaso(m[2]), PendientesVI: null, SesionesIndiv: null, ConsultasVI: null }); return; }
    const num = (ln.match(/([\d.]+)\s*$/) || [])[1], cur = filas[filas.length - 1];
    if (!cur || num === undefined) return;
    const n = parseInt(num.replace(/\./g, ""), 10);
    if (/pendientes de consulta de valoraci/i.test(ln)) cur.PendientesVI = n;
    else if (/sesiones individuales/i.test(ln)) cur.SesionesIndiv = n;
    else if (/consultas de valoraci.*realizadas/i.test(ln)) cur.ConsultasVI = n;
  });
  return { periodo: periodoDePDF(texto), filas };
}

/** Añade la actividad a las unidades. El informe no trae plantilla: se toma la última conocida. */
function fusionarActividad({ periodo, filas }) {
  const misma = (u, f) => String(u.Codigo) === f.Codigo || u.Unidad === f.Unidad;
  const datos = f => Object.fromEntries(["PendientesVI", "SesionesIndiv", "ConsultasVI"].filter(c => f[c] !== null).map(c => [c, f[c]]));
  const unidades = estado.data.unidades.map(u => { const f = u.Periodo === periodo && filas.find(x => misma(u, x)); return f ? { ...u, ...datos(f) } : u; });
  const nuevas = filas.filter(f => !unidades.some(u => u.Periodo === periodo && misma(u, f))).map(f => {
    const previa = [...estado.data.unidades, ...DATOS_PRECARGADOS.unidades].find(u => misma(u, f) && numES(u.Fisioterapeutas)) || {};
    return { Periodo: periodo, Unidad: f.Unidad, Codigo: f.Codigo, Poblacion: previa.Poblacion, Fisioterapeutas: previa.Fisioterapeutas, ...datos(f) };
  });
  estado.data = { ...estado.data, unidades: [...unidades, ...nuevas] };
}

// reconstruye las líneas a partir de los fragmentos posicionados de pdf.js
function lineasDeTexto(tc) {
  const items = (tc.items || []).map(it => ({ s: it.str, x: it.transform[4], y: it.transform[5] }))
    .sort((a, b) => (Math.abs(a.y - b.y) > 2 ? b.y - a.y : a.x - b.x));
  const lineas = []; let y = null;
  items.forEach(it => { if (y === null || Math.abs(it.y - y) > 2) lineas.push([]); lineas[lineas.length - 1].push(it.s); y = it.y; });
  return lineas.map(l => l.join(" ")).join("\n");
}

async function leerPDF(buf, nombre) {
  if (typeof pdfjsLib === "undefined") throw new Error("Esta versión no puede leer PDF.");
  if (window.__PDFWORKER_SRC__ && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([window.__PDFWORKER_SRC__], { type: "application/javascript" }));
  }
  // isEvalSupported: false evita que un PDF manipulado ejecute código (CVE-2024-4367)
  const doc = await pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise;
  const paginas = [];
  for (let i = 1; i <= doc.numPages; i++) paginas.push(lineasDeTexto(await (await doc.getPage(i)).getTextContent()));
  const r = parsearActividad(paginas.join("\n"));
  if (!r.filas.length) throw new Error("No se reconocen centros en " + nombre + ". Debe ser el informe de actividad por centro.");
  if (!r.periodo) throw new Error("No se encuentra el año y el mes del informe en " + nombre + ".");
  estado.actividad = [...estado.actividad.filter(a => a.periodo !== r.periodo), r];
  fusionarActividad(r);
  return { capas: ["Actividad"], avisos: partesPeriodo(r.periodo) ? [] : ["El informe no indica el mes acumulado: no se pueden calcular valores mensuales."], periodo: r.periodo };
}

// ---------- entrada única ----------
function leerFichero(file, modo) {
  return new Promise((ok, mal) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => mal(new Error("No se pudo abrir " + file.name + "."));
    if (modo === "texto") r.readAsText(file, "UTF-8"); else r.readAsArrayBuffer(file);
  });
}

async function procesar(file) {
  const ext = file.name.split(".").pop().toLowerCase();
  if (ext === "xlsx" || ext === "xls") return leerExcel(new Uint8Array(await leerFichero(file)), file.name);
  if (ext === "pdf") return leerPDF(new Uint8Array(await leerFichero(file)), file.name);
  if (ext === "csv" || ext === "txt") { const r = incorporar(parseCSV(await leerFichero(file, "texto")), file.name); return { capas: [r.capa], avisos: r.avisos }; }
  throw new Error("No se puede leer " + file.name + ". Usa .xlsx, .csv o .pdf.");
}

function mostrarAviso(bien, avisos, errores) {
  const b = el("avisoCarga"), p = t => "<p>" + esc(t) + "</p>";
  b.className = "aviso " + (errores.length ? "error" : avisos.length ? "" : "ok");
  b.innerHTML = [...errores, ...bien, ...avisos].map(p).join("");
  b.hidden = false;
}

/** Los ficheros se leen de uno en uno para que el resultado no dependa de cuál termina antes. */
async function manejarFicheros(files) {
  const bien = [], avisos = [], errores = []; let periodo = null;
  for (const f of files) {
    try {
      const r = await procesar(f);
      r.capas.forEach(c => { estado.fuentes = { ...estado.fuentes, [c]: f.name }; });
      avisos.push(...r.avisos);
      periodo = r.periodo || null;
      bien.push("Cargado " + f.name + ".");
    } catch (err) { errores.push(err.message); }
  }
  if (bien.length) {
    Object.assign(estado, { periodoSel: periodo, compA: null, compB: null });
    render();
    bien.push("Periodos disponibles: " + estado.periodos.join(", ") + ".");
  }
  mostrarAviso(bien, avisos, errores);
}

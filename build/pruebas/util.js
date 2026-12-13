/* Utilidades comunes de las pruebas: abre el HTML ensamblado en jsdom y carga ficheros
   por el mismo camino que usa la persona (input de fichero). */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const ROOT = path.resolve(__dirname, "..", "..");
const HTML = fs.readFileSync(path.join(ROOT, "cuadro-mando-fisio-dase.html"), "utf8");
const espera = ms => new Promise(r => setTimeout(r, ms));

async function abrir() {
  const dom = new JSDOM(HTML, { runScripts: "dangerously", pretendToBeVisual: true });
  await espera(250);
  return dom.window;
}

async function cargar(w, ...ficheros) {
  const files = ficheros.map(([contenido, nombre]) => new w.File([contenido], nombre));
  const input = w.document.getElementById("fileInput");
  Object.defineProperty(input, "files", { value: files, configurable: true });
  input.dispatchEvent(new w.Event("change"));
  await espera(400);
}

const texto = (w, id) => w.document.getElementById(id).textContent.replace(/\s+/g, " ").trim();

function contador() {
  const r = { ok: 0, fallos: [] };
  r.chk = (cond, msg) => { if (cond) r.ok++; else r.fallos.push(msg); };
  return r;
}

const CAB_CMI = "Periodo;Codigo;Indicador;Objetivo;Valor;Unidad;PuntoPartida;Meta;Direccion;MetaNum;EstadoManual\n";
const CAB_UNI = "Periodo;Unidad;Codigo;Poblacion;Fisioterapeutas;PctAtendida;DemoraVI;DemoraTto;PresionMes;ObjAltaPct;DolorBajaPct;CarteraPct\n";

module.exports = { ROOT, HTML, abrir, cargar, texto, contador, CAB_CMI, CAB_UNI };

/* Vistas por unidad: tabla, mapa de calor, OKR de cada unidad y comparativa entre periodos. */

function unidadesOrdenadas(p) {
  const { sortCol, sortDir } = estado, col = columna(sortCol);
  const porNombre = (a, b) => String(a.Unidad).localeCompare(String(b.Unidad), "es");
  return [...unidadesDe(p)].sort((a, b) => {
    if (!col) return porNombre(a, b) * sortDir;
    const va = valorUnidad(a, col), vb = valorUnidad(b, col);
    if (va === null || vb === null) return va === vb ? porNombre(a, b) : va === null ? 1 : -1; // sin dato, al final
    return (va - vb) * sortDir || porNombre(a, b);
  });
}

// La población atendida se mueve en centésimas: con un decimal, 2,79 y 2,84 parecerían iguales
const decimales = col => (col.clave === "PctAtendida" ? 2 : 1);

function celdaUnidad(p, u, col, medias) {
  const v = valorUnidad(u, col);
  if (v === null) return '<td class="nodata">—</td>';
  const e = estadoUnidad(p, col, v, medias);
  const total = col.porFisio ? ' title="Total del informe: ' + fmt(numES(u[col.clave])) + '"' : "";
  return '<td class="cell ' + e + '"' + total + ">" + fmt(v, decimales(col)) + '<span class="sr">, ' + ESTADOS[e].txt.toLowerCase() + "</span></td>";
}

function cabeceraOrdenable(clave, etiqueta) {
  const activa = estado.sortCol === clave, orden = estado.sortDir === 1 ? "ascending" : "descending";
  return '<th scope="col" data-col="' + clave + '"' + (activa ? ' aria-sort="' + orden + '"' : "") + '><button type="button">' + esc(etiqueta) +
    '<span class="ar" aria-hidden="true">' + (activa ? (estado.sortDir === 1 ? "▲" : "▼") : "") + "</span></button></th>";
}

function tablaUnidades(p, fija) {
  const cols = columnasConDatos(p), medias = mediasDe(p);
  if (!cols.length) return '<tbody><tr><td class="vacio">Sin datos por unidad en este periodo.</td></tr></tbody>';
  const th = fija ? (c, t) => '<th scope="col">' + esc(t) + "</th>" : cabeceraOrdenable;
  return "<thead><tr>" + th("Unidad", "Unidad") + cols.map(c => th(c.clave, c.etiqueta + (c.unidad ? " (" + c.unidad + ")" : ""))).join("") + "</tr></thead><tbody>" +
    unidadesOrdenadas(p).map(u => "<tr><td>" + esc(u.Unidad) + "</td>" + cols.map(c => celdaUnidad(p, u, c, medias)).join("") + "</tr>").join("") +
    '</tbody><tfoot><tr><td>Media de las unidades</td>' + cols.map(c => "<td>" + fmt(medias[c.clave], decimales(c)) + "</td>").join("") + "</tr></tfoot>";
}

function renderOperativa() {
  const p = estado.periodoSel, t = el("uniTabla");
  t.className = estado.vistaUnidad === "heatmap" ? "heat" : "uni";
  t.innerHTML = tablaUnidades(p, false);
  const relativas = columnasConDatos(p).filter(c => c.tipo !== "meta").map(c => c.etiqueta);
  el("uniNota").textContent = (relativas.length ? "Sin umbral en la ficha, se compara con la media de las unidades: " + relativas.join(", ").toLowerCase() + ". " : "") +
    "La media de las unidades no pondera por actividad y por eso difiere del dato DASE del CMI.";
}

function ordenarPor(clave) {
  Object.assign(estado, estado.sortCol === clave ? { sortDir: -estado.sortDir } : { sortCol: clave, sortDir: clave === "Unidad" ? 1 : -1 });
  renderOperativa();
  renderEjecutivo();
  const b = el("uniTabla").querySelector('th[data-col="' + clave + '"] button');
  if (b) b.focus();
}

// ---------- OKR por unidad ----------
const AREAS_UNI = [
  { area: "Accesibilidad y presión", claves: ["PctAtendida", "DemoraVI", "DemoraTto", "PresionMes"] },
  { area: "Efectividad clínica", claves: ["ObjAltaPct", "DolorBajaPct"] },
  { area: "Cartera de servicios", claves: ["CarteraPct"] },
  { area: "Actividad", claves: ["PendientesVI", "SesionesIndiv", "ConsultasVI"] },
];

/** Distancia relativa a la meta (o a la media, si no hay meta); 0 si la cumple. */
function brecha(v, ref, dir, tipo) {
  if (v === null || !ref) return 0;
  const d = (v - ref) / Math.abs(ref);
  return tipo === "equilibrio" ? Math.abs(d) : Math.max(0, dir === "menor_mejor" ? d : -d);
}

function indicadoresDe(p, u, medias) {
  return columnas().map(col => {
    const v = valorUnidad(u, col);
    if (v === null) return null;
    const reg = col.tipo === "meta" ? regDeColumna(p, col) : null, um = reg ? umbralesDe(reg) : null;
    const ref = um ? um.verde : medias[col.clave];
    return { col, v, e: estadoUnidad(p, col, v, medias), brecha: brecha(v, ref, reg ? reg.Direccion : col.direccion, col.tipo),
      objetivo: um ? signo(reg.Direccion) + fmtRef(um.verde) + (col.unidad ? " " + col.unidad : "") : "media de las unidades, " + fmt(ref, 1) };
  }).filter(Boolean);
}
const PESO = { rojo: 2, ambar: 1 };
const prioridades = inds => inds.filter(i => PESO[i.e]).sort((a, b) => PESO[b.e] - PESO[a.e] || b.brecha - a.brecha).slice(0, 3);

const filaIndicador = (nombre, actual, objetivo, e) => "<tr><td>" + esc(nombre) + '</td><td data-t="Actual"><strong>' + esc(actual) + '</strong></td><td data-t="Objetivo">' + esc(objetivo) + '</td><td data-t="Estado">' + pill(e) + "</td></tr>";
const tablaIndicadores = filas => '<table class="okr-tabla corta"><thead><tr><th>Indicador</th><th>Actual</th><th>Objetivo</th><th>Estado</th></tr></thead><tbody>' + filas + "</tbody></table>";

/** OKR escritos a mano para la unidad (hoja OKR_Unidades). */
function okrManuales(p, u) {
  const regs = (estado.data.okrUnidades || []).filter(r => (!r.Periodo || r.Periodo === p) &&
    ((!vacio(r.Codigo) && String(r.Codigo).trim() === String(u.Codigo).trim()) || r.Unidad === u.Unidad));
  if (!regs.length) return "";
  const objs = [...new Set(regs.map(r => r.Objetivo || "Objetivo"))];
  return "<h2>OKR definidos para la unidad</h2>" + objs.map(o => '<section class="okr-obj"><h3>' + esc(o) + "</h3>" + tablaIndicadores(regs.filter(r => (r.Objetivo || "Objetivo") === o).map(r => {
    const v = numES(r.Valor), meta = numES(r.Meta), dir = r.Direccion;
    const e = estadoCMI({ Valor: v, MetaNum: meta, Direccion: dir });
    return filaIndicador(r.KR || "", v === null ? r.Valor || "—" : fmt(v), meta === null ? r.Meta || "—" : (dir ? signo(dir) : "") + fmtRef(meta), e);
  }).join("")) + "</section>").join("");
}

/** Alertas por unidad y área, de más a menos: dice dónde actuar primero. */
function matrizAlertas(p, medias) {
  const areas = AREAS_UNI.filter(a => a.claves.some(c => medias[c] !== null));
  const filas = unidadesDe(p).map(u => {
    const inds = indicadoresDe(p, u, medias);
    const n = areas.map(a => inds.filter(i => i.e === "rojo" && a.claves.includes(i.col.clave)).length);
    return { u, n, total: suma(n) };
  }).sort((a, b) => b.total - a.total || String(a.u.Unidad).localeCompare(String(b.u.Unidad), "es"));
  return '<div class="heat-wrap"><table class="matriz"><thead><tr><th scope="col">Unidad</th>' + areas.map(a => '<th scope="col">' + a.area + "</th>").join("") + '<th scope="col">Total</th></tr></thead><tbody>' +
    filas.map(f => "<tr" + (f.u.Unidad === estado.unidadOKR ? ' class="sel"' : "") + '><td><button type="button" data-uni="' + esc(f.u.Unidad) + '"' + (f.u.Unidad === estado.unidadOKR ? ' aria-current="true"' : "") + ">" + esc(f.u.Unidad) + "</button></td>" +
      f.n.map(x => '<td class="n' + Math.min(x, 3) + '">' + x + "</td>").join("") + "<td><strong>" + f.total + "</strong></td></tr>").join("") + "</tbody></table></div>";
}

function renderOKRUnidad() {
  const p = estado.periodoSel, us = unidadesDe(p), sel = el("okrUniSel"), box = el("okrUniBox");
  const nombres = us.map(u => String(u.Unidad)).sort((a, b) => a.localeCompare(b, "es"));
  if (!nombres.includes(estado.unidadOKR)) estado.unidadOKR = nombres[0] || null;
  sel.innerHTML = nombres.map(n => "<option" + (n === estado.unidadOKR ? " selected" : "") + ">" + esc(n) + "</option>").join("");
  if (!us.length) { box.innerHTML = '<p class="vacio">Sin datos por unidad en este periodo.</p>'; return; }

  const medias = mediasDe(p), u = us.find(x => String(x.Unidad) === estado.unidadOKR), inds = indicadoresDe(p, u, medias), prio = prioridades(inds);
  const datos = [[fmt(enteroES(u.Poblacion)), "habitantes"], [fmt(numES(u.Fisioterapeutas)), numES(u.Fisioterapeutas) === 1 ? "fisioterapeuta" : "fisioterapeutas"]].filter(d => d[0] !== "—").map(d => d.join(" ")).join(", ");
  box.innerHTML = '<p class="uni-datos">' + esc(datos) + "</p><h2>Prioridades</h2>" +
    (prio.length ? '<div class="prio-grid">' + prio.map(i => '<div class="prio ' + i.e + '"><div class="k">' + esc(i.col.etiqueta) + '</div><div class="v">' + esc(conUnidad(i.v % 1 ? Math.round(i.v * 100) / 100 : i.v, i.col.unidad)) +
      '</div><div class="det">Objetivo ' + esc(i.objetivo) + "</div>" + pill(i.e) + "</div>").join("") + "</div>" : "<p>Todos los indicadores con dato están en objetivo.</p>") +
    "<h2>Indicadores por área</h2>" + AREAS_UNI.map(a => {
      const filas = inds.filter(i => a.claves.includes(i.col.clave));
      return filas.length ? '<section class="okr-obj"><h3>' + a.area + "</h3>" + tablaIndicadores(filas.map(i => filaIndicador(i.col.etiqueta, conUnidad(i.v % 1 ? Math.round(i.v * 100) / 100 : i.v, i.col.unidad), i.objetivo, i.e)).join("")) + "</section>" : "";
    }).join("") + okrManuales(p, u) + "<h2>Indicadores en alerta por unidad</h2>" + matrizAlertas(p, medias);
}

// ---------- Comparativa ----------
function filasComparativa(A, B) {
  const cods = [...new Set([...cmiDe(A), ...cmiDe(B)].map(c => c.Codigo))].sort();
  return [
    ...cods.map(cod => { const r = regCMI(B, cod) || regCMI(A, cod); return { grupo: "Indicadores del CMI", nombre: cod + " " + r.Indicador, dir: r.Direccion, uni: r.Unidad || "", a: valorCMI(A, cod), b: valorCMI(B, cod) }; }),
    ...columnas().map(c => ({ grupo: "Media de las unidades", nombre: c.etiqueta, dir: c.tipo === "equilibrio" ? null : c.direccion, uni: c.unidad, a: mediaUnidades(A, c), b: mediaUnidades(B, c) })),
  ].filter(f => f.a !== null && f.b !== null);
}

function evolucion() {
  const ps = estado.periodos, cods = [...new Set(estado.data.cmi.map(c => c.Codigo))].sort();
  const series = [
    ...cods.map(cod => { const r = estado.data.cmi.filter(c => c.Codigo === cod).pop(); return { t: cod + " " + r.Indicador, uni: r.Unidad, meta: numES(r.MetaNum), vals: ps.map(p => valorCMI(p, cod)) }; }),
    ...columnas().filter(c => !c.codigo).map(c => ({ t: c.etiqueta, uni: c.unidad, meta: null, vals: ps.map(p => mediaUnidades(p, c)) })),
  ].filter(s => s.vals.filter(v => v !== null).length >= 2);
  if (!series.length) return "";
  return '<h2>Evolución</h2><div class="tend-grid">' + series.map(s => {
    const con = s.vals.map((v, i) => [v, ps[i]]).filter(x => x[0] !== null), ult = con[con.length - 1];
    return '<div class="chartbox"><h3>' + esc(s.t) + '</h3><p class="det">' + esc(con[0][1]) + ": " + fmt(con[0][0]) + ". " + esc(ult[1]) + ": <strong>" + fmt(ult[0]) + "</strong> " + esc(s.uni) +
      (s.meta === null ? "" : ". Meta " + fmt(s.meta)) + "</p>" + sparkline(s.vals, s.meta) + "</div>";
  }).join("") + "</div>";
}

function renderTendencias() {
  const ps = estado.periodos, box = el("tendBox");
  if (ps.length < 2) { box.innerHTML = '<p class="vacio">Carga al menos dos periodos para comparar.</p>'; return; }
  if (!ps.includes(estado.compA)) estado.compA = ps[ps.length - 2];
  if (!ps.includes(estado.compB)) estado.compB = ps[ps.length - 1];
  const A = estado.compA, B = estado.compB, filas = filasComparativa(A, B);
  const opts = sel => [...ps].reverse().map(p => "<option" + (p === sel ? " selected" : "") + ">" + esc(p) + "</option>").join("");
  const tabla = g => '<h2>' + g + '</h2><div class="heat-wrap"><table class="cmp"><thead><tr><th>Indicador</th><th>' + esc(A) + "</th><th>" + esc(B) + "</th><th>Cambio</th></tr></thead><tbody>" +
    filas.filter(f => f.grupo === g).map(f => { const t = tendencia(f.b, f.a, f.dir); return "<tr><td>" + esc(f.nombre) + "</td><td>" + esc(conUnidad(f.a, f.uni)) + "</td><td>" + esc(conUnidad(f.b, f.uni)) + '</td><td class="delta ' + t.cls + '">' + t.txt + (t.cls === "igual" ? "" : '<span class="sr">, ' + t.cls + "</span>") + "</td></tr>"; }).join("") + "</tbody></table></div>";
  box.innerHTML = '<div class="barra-controles no-print"><label for="cmpA">Comparar</label><select id="cmpA">' + opts(A) + '</select><label for="cmpB">con</label><select id="cmpB">' + opts(B) + "</select></div>" +
    (filas.length ? [...new Set(filas.map(f => f.grupo))].map(tabla).join("") : '<p class="vacio">' + esc(A) + " y " + esc(B) + " no tienen indicadores en común.</p>") + evolucion();
  el("cmpA").addEventListener("change", e => { estado.compA = e.target.value; renderTendencias(); });
  el("cmpB").addEventListener("change", e => { estado.compB = e.target.value; renderTendencias(); });
}

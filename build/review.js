/* Batería completa: node review.js. Se ejecuta sobre el HTML ya ensamblado (assemble.py). */
const { contador } = require("./pruebas/util");
const pruebas = [...require("./pruebas/requisitos"), ...require("./pruebas/regresion")];

(async () => {
  const r = contador();
  for (const p of pruebas) {
    try { await p(r); } catch (e) { r.fallos.push(p.name + " se interrumpe: " + e.stack.split("\n").slice(0, 2).join(" ")); }
  }
  console.log(r.ok + " comprobaciones correctas, " + r.fallos.length + " fallos");
  r.fallos.forEach(f => console.log("  ✗ " + f));
  process.exit(r.fallos.length ? 1 : 0);
})();

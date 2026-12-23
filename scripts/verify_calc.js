const fs = require("fs");
const vm = require("vm");

const catalogSrc = fs.readFileSync("/workspace/catalog.js", "utf8");
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(catalogSrc, ctx);
const products = ctx.window.RP_CATALOG.products;

const rates = { 12: 0.0956, 18: 0.0678, 27: 0.05 };
const lista = fs.readFileSync("/home/ubuntu/.cursor/projects/workspace/uploads/lista_3f17.txt", "utf8");
const std = /^(MRCH|PREM|MISC)\s+([A-Z]{2}\d{4})\s+(.+?)\s+(\$\s*[\d\.]+)\s+(\$\s*[\d\.]+)\s+(\$\s*[\d\.]+)\s+(\$\s*[\d\.]+)\s+(\$\s*[\d\.]+)\s+(\$\s*[\d\.]+)\s+(\$\s*[\d\.]+)\s+(\$\s*[\d\.]+)/;
const pm = (s) => parseInt(s.replace(/[$\.\s]/g, ""), 10);

let checked = 0;
const mismatches = [];
for (const line of lista.split("\n")) {
  const m = line.trim().match(std);
  if (!m) continue;
  checked += 1;
  const total = pm(m[6]);
  const ant = Math.round(total * 0.05);
  const saldo = total - ant;
  const got = [
    ant,
    saldo,
    Math.round(saldo * rates[12]),
    Math.round(saldo * rates[18]),
    Math.round(saldo * rates[27])
  ];
  const exp = [pm(m[7]), pm(m[8]), pm(m[9]), pm(m[10]), pm(m[11])];
  if (got.some((v, i) => v !== exp[i])) mismatches.push({ code: m[2], got, exp });
}

const byCode = {};
for (const p of products) {
  if (p.kind === "combo") continue;
  byCode[p.code] = byCode[p.code] || [];
  byCode[p.code].push(p.price);
}

console.log(JSON.stringify({
  catalogRows: products.length,
  systems: products.filter((p) => p.kind === "sistema").length,
  combos: products.filter((p) => p.kind === "combo").length,
  uniqueCodes: new Set(products.filter((p) => p.kind !== "combo").map((p) => p.code)).size,
  installmentRowsChecked: checked,
  installmentMismatches: mismatches.length,
  mismatches
}, null, 2));

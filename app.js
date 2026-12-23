const RATES = {
  2: 0.5163, 3: 0.3479, 4: 0.2638, 5: 0.2133, 6: 0.1796,
  7: 0.1556, 8: 0.1376, 9: 0.1236, 10: 0.1124, 11: 0.1033,
  12: 0.0956, 13: 0.0892, 14: 0.0837, 15: 0.0789, 16: 0.0747,
  17: 0.0711, 18: 0.0678, 19: 0.0649, 20: 0.0622, 21: 0.0599,
  22: 0.0577, 23: 0.0558, 24: 0.0540, 25: 0.0518, 26: 0.0503,
  27: 0.0500
};

const CATALOG = window.RP_CATALOG.products;
const BY_ID = Object.fromEntries(CATALOG.map((p) => [p.id, p]));
const STORE_KEY = "rp_cierre_v2";
const HIST_KEY = "rp_history_v2";

const state = {
  tab: "sistemas",
  search: "",
  category: "Todas",
  cart: {},
  term: 27,
  discount: 0,
  anticipoManual: null,
  client: "",
  presentation: false
};

function money(n) {
  return "$" + Math.round(n).toLocaleString("es-CO");
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

function parseMoney(value) {
  const n = parseInt(String(value || "").replace(/\./g, "").replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
}

function cartItems() {
  return Object.entries(state.cart)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ ...BY_ID[id], qty }))
    .filter((item) => item.id);
}

function listTotal() {
  return cartItems().reduce((sum, item) => sum + item.price * item.qty, 0);
}

function marginInfo(total) {
  const sinIVA = total / 1.19;
  const pct = sinIVA <= 3500000 ? 5 : 10;
  const maxDesc = Math.round(sinIVA * pct / 100);
  return { sinIVA, pct, maxDesc };
}

function calc() {
  const items = cartItems();
  const subtotal = listTotal();
  const margin = marginInfo(subtotal);
  const discount = Math.max(0, Math.min(state.discount, margin.maxDesc));
  const total = Math.max(0, subtotal - discount);
  const minAnticipo = Math.round(total * 0.05);
  const anticipo = state.anticipoManual == null
    ? minAnticipo
    : Math.max(0, Math.min(state.anticipoManual, total));
  const saldo = Math.max(0, total - anticipo);
  const cuota = Math.round(saldo * (RATES[state.term] || 0));
  return {
    items,
    subtotal,
    discount,
    total,
    sinIVA: Math.round(total / 1.19),
    iva: total - Math.round(total / 1.19),
    margin,
    minAnticipo,
    anticipo,
    saldo,
    cuota,
    q12: Math.round(saldo * RATES[12]),
    q18: Math.round(saldo * RATES[18]),
    q27: Math.round(saldo * RATES[27])
  };
}

function save() {
  localStorage.setItem(STORE_KEY, JSON.stringify({
    cart: state.cart,
    term: state.term,
    discount: state.discount,
    anticipoManual: state.anticipoManual,
    client: state.client
  }));
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    if (data.cart && typeof data.cart === "object") state.cart = data.cart;
    if (data.term) state.term = data.term;
    if (typeof data.discount === "number") state.discount = data.discount;
    if (data.anticipoManual != null) state.anticipoManual = data.anticipoManual;
    if (data.client) state.client = data.client;
  } catch (e) {}
}

function toast(msg) {
  const el = document.getElementById("toast");
  el.hidden = false;
  el.textContent = msg;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, 1800);
}

function setQty(id, qty) {
  if (qty <= 0) delete state.cart[id];
  else state.cart[id] = qty;
  const { maxDesc } = marginInfo(listTotal());
  if (state.discount > maxDesc) state.discount = maxDesc;
  save();
  render();
}

function add(id) {
  setQty(id, (state.cart[id] || 0) + 1);
}

function stepper(id) {
  const qty = state.cart[id] || 0;
  if (!qty) {
    return `<button class="add-btn" type="button" data-add="${id}" aria-label="Agregar">+</button>`;
  }
  return `<div class="qty">
    <button class="minus" type="button" data-dec="${id}" aria-label="Quitar uno">−</button>
    <span>${qty}</span>
    <button type="button" data-add="${id}" aria-label="Agregar uno">+</button>
  </div>`;
}

function productCard(p) {
  const selected = (state.cart[p.id] || 0) > 0;
  return `<article class="product ${selected ? "selected" : ""}">
    <div style="flex:1">
      <div class="sys-top">
        <span class="code">${p.code}</span>
        <span class="price">${money(p.price)}</span>
      </div>
      <p class="name">${p.name}</p>
      ${p.note ? `<p class="note">${p.note}</p>` : ""}
    </div>
    ${stepper(p.id)}
  </article>`;
}

function systemCard(p) {
  const selected = (state.cart[p.id] || 0) > 0;
  const star = p.note === "SET ESTRELLA" ? "★ " : "";
  return `<article class="sys-card ${selected ? "selected" : ""}">
    <div class="sys-top">
      <span class="kicker">${star}${p.kind === "combo" ? "Combo 2 piezas" : "Sistema de cocina"}</span>
      <span class="code">${p.kind === "combo" ? "Combo" : p.code}</span>
    </div>
    <p class="name">${p.name}</p>
    ${p.note ? `<p class="note">${p.note}</p>` : ""}
    <div class="meta-row">
      <span class="price">${money(p.price)}</span>
      ${stepper(p.id)}
    </div>
  </article>`;
}

function renderSistemas() {
  const systems = CATALOG.filter((p) => p.kind === "sistema");
  const combos = CATALOG.filter((p) => p.kind === "combo");
  document.getElementById("view-sistemas").innerHTML = `
    <div class="hero">
      <h2>Cierre del día</h2>
      <p>Sistemas de cocina y combos con Paellera 10" como ancla. Precios de lista julio 2026, territorio Arangos.</p>
    </div>
    <h2 class="section-title">Sistemas de cocina</h2>
    ${systems.map(systemCard).join("")}
    <h2 class="section-title">Combos Paellera 10"</h2>
    ${combos.map(systemCard).join("")}
  `;
}

function categories() {
  return ["Todas", ...new Set(CATALOG.filter((p) => p.kind === "producto").map((p) => p.cat))];
}

function renderCatalog() {
  const chips = document.getElementById("catChips");
  chips.innerHTML = categories().map((cat) =>
    `<button class="chip ${state.category === cat ? "active" : ""}" type="button" data-cat="${cat}">${cat}</button>`
  ).join("");

  const q = state.search.trim().toLowerCase();
  const filtered = CATALOG.filter((p) => {
    if (p.kind !== "producto") return false;
    if (state.category !== "Todas" && p.cat !== state.category) return false;
    if (!q) return true;
    return `${p.code} ${p.name} ${p.cat} ${p.note}`.toLowerCase().includes(q);
  });

  const list = document.getElementById("catalogList");
  if (!filtered.length) {
    list.innerHTML = `<div class="empty">No hay productos con esa búsqueda.</div>`;
    return;
  }
  const groups = new Map();
  for (const p of filtered) {
    if (!groups.has(p.cat)) groups.set(p.cat, []);
    groups.get(p.cat).push(p);
  }
  list.innerHTML = [...groups.entries()].map(([cat, items]) =>
    `<h2 class="section-title">${cat}</h2>${items.map(productCard).join("")}`
  ).join("");
}

function termButtons() {
  const extras = [12, 18, 27];
  const options = [];
  for (let m = 2; m <= 27; m++) options.push(`<option value="${m}" ${state.term === m ? "selected" : ""}>${m} meses</option>`);
  return `
    <div class="terms">
      ${extras.map((m) => `<button class="term ${state.term === m ? "active" : ""}" type="button" data-term="${m}">${m} meses</button>`).join("")}
    </div>
    <div class="field">
      <label for="termSelect">Otro plazo</label>
      <select id="termSelect">${options.join("")}</select>
    </div>
  `;
}

function closingHTML() {
  const c = calc();
  if (!c.items.length) {
    return `<div class="hero"><h2>Cierre</h2><p>Agrega un sistema, un combo o productos del catálogo. El anticipo mínimo es el 5% y las cuotas usan los factores de 2 a 27 meses.</p></div>
      <div class="empty">Todavía no hay productos en este cierre.</div>`;
  }
  const belowMin = c.anticipo < c.minAnticipo;
  return `
    <div class="hero">
      <h2>Resumen de cierre</h2>
      <p>${plural(c.items.reduce((s, i) => s + i.qty, 0), "unidad", "unidades")} · ${plural(c.items.length, "referencia", "referencias")}</p>
    </div>
    <div class="panel">
      <h3>Productos</h3>
      ${c.items.map((item) => `
        <div class="line">
          <div>
            <strong>${item.qty} × ${item.name}</strong>
            <div class="muted">${item.kind === "combo" ? "Combo" : item.code}</div>
          </div>
          <strong>${money(item.price * item.qty)}</strong>
        </div>`).join("")}
    </div>
    <div class="panel">
      <h3>Valores</h3>
      <div class="line"><span>Precio de lista</span><strong>${money(c.subtotal)}</strong></div>
      <div class="line"><span>Descuento aplicado</span><strong>${c.discount ? "−" + money(c.discount) : money(0)}</strong></div>
      <div class="line"><span>Total</span><strong>${money(c.total)}</strong></div>
      <div class="line"><span>Total sin IVA</span><strong>${money(c.sinIVA)}</strong></div>
      <p class="internal muted">Margen de negociación: hasta ${c.margin.pct}% (${money(c.margin.maxDesc)} sobre el valor sin IVA).</p>
      <div class="actions internal">
        <button class="btn btn-gold" type="button" data-apply-discount>Descuento máximo</button>
        <button class="btn btn-ghost" type="button" data-clear-discount>Quitar descuento</button>
      </div>
    </div>
    <div class="panel">
      <h3>Plan de pago</h3>
      <div class="field">
        <label for="clientName">Cliente (opcional)</label>
        <input id="clientName" value="${state.client.replace(/"/g, "&quot;")}" placeholder="Nombre del cliente">
      </div>
      <div class="field">
        <label for="anticipoInput">Anticipo</label>
        <input id="anticipoInput" inputmode="numeric" value="${money(c.anticipo)}">
      </div>
      <button class="btn btn-ghost" type="button" data-min-anticipo>Usar anticipo mínimo 5%</button>
      ${belowMin ? `<p class="warn">El anticipo está por debajo del mínimo de ${money(c.minAnticipo)}.</p>` : `<p class="ok">Anticipo mínimo: ${money(c.minAnticipo)}</p>`}
      ${termButtons()}
      <div class="summary-grid">
        <div class="stat"><span>Anticipo</span><strong>${money(c.anticipo)}</strong></div>
        <div class="stat"><span>Saldo</span><strong>${money(c.saldo)}</strong></div>
        <div class="stat gold"><span>Cuota ${state.term} m</span><strong>${money(c.cuota)}</strong></div>
      </div>
      <div class="line"><span>12 meses</span><strong>${money(c.q12)}</strong></div>
      <div class="line"><span>18 meses</span><strong>${money(c.q18)}</strong></div>
      <div class="line"><span>27 meses</span><strong>${money(c.q27)}</strong></div>
      <div class="actions">
        <button class="btn btn-navy" type="button" data-quote>Ver cotización</button>
        <button class="btn btn-ghost" type="button" data-copy>Copiar texto</button>
        <button class="btn btn-ghost" type="button" data-share>Compartir</button>
        <button class="btn btn-danger" type="button" data-clear>Limpiar cierre</button>
      </div>
    </div>
  `;
}

function renderCierre() {
  document.getElementById("view-cierre").innerHTML = closingHTML();
}

function historyList() {
  try { return JSON.parse(localStorage.getItem(HIST_KEY) || "[]"); }
  catch (e) { return []; }
}

function renderMas() {
  const hist = historyList();
  document.getElementById("view-mas").innerHTML = `
    <div class="hero">
      <h2>Herramientas</h2>
      <p>Calculadora libre e historial de cotizaciones de este teléfono.</p>
    </div>
    <div class="panel">
      <h3>Calculadora libre</h3>
      <div class="field">
        <label for="freeAmount">Valor a financiar</label>
        <input id="freeAmount" inputmode="numeric" placeholder="Ej: 3500000">
      </div>
      <div id="freeResult" class="muted"></div>
      <div id="suggestions"></div>
    </div>
    <div class="panel">
      <h3>Historial</h3>
      ${hist.length ? hist.map((h, i) => `
        <button class="history-item" type="button" data-hist="${i}" style="width:100%;text-align:left;">
          <strong>${h.items}</strong>
          <div class="muted">${h.date}</div>
          <div class="price">${money(h.total)}</div>
        </button>`).join("") : `<div class="empty">Aún no hay cotizaciones guardadas.</div>`}
    </div>
  `;
}

function renderDock() {
  const c = calc();
  const dock = document.getElementById("dock");
  const has = c.items.length > 0;
  document.body.classList.toggle("has-cart", has);
  dock.hidden = !has || state.tab === "cierre";
  if (!has) return;
  const units = c.items.reduce((s, i) => s + i.qty, 0);
  document.getElementById("dockCount").textContent = plural(units, "unidad", "unidades");
  document.getElementById("dockHint").textContent = `Anticipo ${money(c.anticipo)} · ${state.term} meses ${money(c.cuota)}`;
  document.getElementById("dockTotal").textContent = money(c.total);
}

function render() {
  const y = window.scrollY;
  const free = document.getElementById("freeAmount");
  const freeValue = free ? free.value : "";
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === state.tab));
  document.querySelectorAll(".view").forEach((view) => view.classList.toggle("active", view.id === `view-${state.tab}`));
  renderSistemas();
  renderCatalog();
  renderCierre();
  renderMas();
  const freeAfter = document.getElementById("freeAmount");
  if (freeAfter && freeValue) {
    freeAfter.value = freeValue;
    updateFree();
  }
  renderDock();
  window.scrollTo(0, y);
  document.body.classList.toggle("presentation", state.presentation);
  document.getElementById("presBtn").textContent = state.presentation ? "Salir" : "Presentar";
  document.getElementById("presBtn").setAttribute("aria-pressed", String(state.presentation));
}

function summaryText() {
  const c = calc();
  const lines = [
    "Royal Prestige",
    state.client ? `Cliente: ${state.client}` : "",
    ...c.items.map((i) => `${i.qty} × ${i.code} ${i.name} ${money(i.price * i.qty)}`),
    "",
    `Precio de lista: ${money(c.subtotal)}`,
    c.discount ? `Descuento: ${money(c.discount)}` : "",
    `Total: ${money(c.total)}`,
    `Total sin IVA: ${money(c.sinIVA)}`,
    `Anticipo: ${money(c.anticipo)}`,
    `Saldo a financiar: ${money(c.saldo)}`,
    `Cuota ${state.term} meses: ${money(c.cuota)}`,
    `12 meses: ${money(c.q12)} · 18 meses: ${money(c.q18)} · 27 meses: ${money(c.q27)}`
  ];
  return lines.filter(Boolean).join("\n");
}

function saveHistory() {
  const c = calc();
  if (!c.items.length) return;
  const hist = historyList();
  hist.unshift({
    date: new Date().toLocaleString("es-CO"),
    items: c.items.map((i) => `${i.qty}× ${i.name}`).join(" + "),
    total: c.total,
    snapshot: {
      cart: { ...state.cart },
      term: state.term,
      discount: state.discount,
      anticipoManual: state.anticipoManual,
      client: state.client
    }
  });
  localStorage.setItem(HIST_KEY, JSON.stringify(hist.slice(0, 12)));
}

function showQuote() {
  const c = calc();
  if (!c.items.length) return;
  saveHistory();
  document.getElementById("quoteBody").innerHTML = `
    <div class="quote-head">
      <h2 id="quoteTitle">Royal Prestige</h2>
      <p>Cotización de cierre</p>
      ${state.client ? `<p>${state.client}</p>` : ""}
    </div>
    ${c.items.map((item) => `
      <div class="quote-item">
        <div>${item.qty} × ${item.name}<small>${item.code}</small></div>
        <strong>${money(item.price * item.qty)}</strong>
      </div>`).join("")}
    <div class="quote-item"><span>Precio de lista</span><strong>${money(c.subtotal)}</strong></div>
    ${c.discount ? `<div class="quote-item"><span>Descuento aplicado</span><strong>−${money(c.discount)}</strong></div>` : ""}
    <div class="quote-item"><span>Total</span><strong>${money(c.total)}</strong></div>
    <div class="quote-pay">
      <div class="summary-grid">
        <div class="stat"><span>Anticipo</span><strong>${money(c.anticipo)}</strong></div>
        <div class="stat"><span>Saldo</span><strong>${money(c.saldo)}</strong></div>
        <div class="stat gold"><span>${state.term} meses</span><strong>${money(c.cuota)}</strong></div>
      </div>
    </div>
    <div class="quote-item"><span>Cuota 12 meses</span><strong>${money(c.q12)}</strong></div>
    <div class="quote-item"><span>Cuota 18 meses</span><strong>${money(c.q18)}</strong></div>
    <div class="quote-item"><span>Cuota 27 meses</span><strong>${money(c.q27)}</strong></div>
    <p class="muted" style="text-align:center;margin-top:14px;">Anticipo mínimo 5% · Cuotas fijas · Lista julio 2026</p>
    <div class="actions">
      <button class="btn btn-navy" type="button" data-share>Compartir</button>
      <button class="btn btn-ghost" type="button" data-copy>Copiar texto</button>
    </div>
  `;
  document.getElementById("quoteSheet").hidden = false;
}

function closeQuote() {
  document.getElementById("quoteSheet").hidden = true;
}

async function copyText() {
  try {
    await navigator.clipboard.writeText(summaryText());
    toast("Texto copiado");
  } catch (e) {
    toast("No se pudo copiar");
  }
}

async function shareQuote() {
  const text = summaryText();
  if (navigator.share) {
    try { await navigator.share({ title: "Cotización Royal Prestige", text }); return; }
    catch (e) {}
  }
  copyText();
}

function updateFree() {
  const input = document.getElementById("freeAmount");
  const result = document.getElementById("freeResult");
  const sug = document.getElementById("suggestions");
  if (!input || !result) return;
  const amount = parseMoney(input.value);
  if (amount < 100000) {
    result.innerHTML = "";
    sug.innerHTML = "";
    return;
  }
  const ant = Math.round(amount * 0.05);
  const saldo = amount - ant;
  result.innerHTML = `Anticipo 5%: <strong>${money(ant)}</strong><br>
    12 meses: ${money(Math.round(saldo * RATES[12]))} ·
    18 meses: ${money(Math.round(saldo * RATES[18]))} ·
    27 meses: ${money(Math.round(saldo * RATES[27]))}`;
  const close = CATALOG
    .map((p) => ({ ...p, diff: Math.abs(p.price - amount) }))
    .sort((a, b) => a.diff - b.diff)
    .slice(0, 5);
  sug.innerHTML = `<p class="muted">Productos cercanos</p>` + close.map(productCard).join("");
}

function onClick(e) {
  const t = e.target.closest("button, [data-close-quote]");
  if (!t) return;
  if (t.dataset.tab) {
    state.tab = t.dataset.tab;
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (t.dataset.add) add(t.dataset.add);
  if (t.dataset.dec) setQty(t.dataset.dec, (state.cart[t.dataset.dec] || 0) - 1);
  if (t.dataset.cat) { state.category = t.dataset.cat; renderCatalog(); }
  if (t.dataset.term) { state.term = Number(t.dataset.term); save(); render(); }
  if (t.dataset.applyDiscount != null) {
    state.discount = calc().margin.maxDesc;
    state.anticipoManual = null;
    save(); render();
    toast("Descuento máximo aplicado");
  }
  if (t.dataset.clearDiscount != null) { state.discount = 0; save(); render(); }
  if (t.dataset.minAnticipo != null) { state.anticipoManual = null; save(); render(); }
  if (t.dataset.quote != null) showQuote();
  if (t.dataset.copy != null) copyText();
  if (t.dataset.share != null) shareQuote();
  if (t.dataset.clear != null) {
    state.cart = {};
    state.discount = 0;
    state.anticipoManual = null;
    save();
    render();
  }
  if (t.dataset.hist != null) {
    const entry = historyList()[Number(t.dataset.hist)];
    if (entry && entry.snapshot) {
      Object.assign(state, entry.snapshot);
      state.tab = "cierre";
      save();
      render();
      showQuote();
    }
  }
  if (t.id === "dockOpen") { state.tab = "cierre"; render(); window.scrollTo(0, 0); }
  if (t.id === "presBtn") { state.presentation = !state.presentation; render(); }
  if (t.hasAttribute("data-close-quote")) closeQuote();
}

function onInput(e) {
  if (e.target.id === "search") {
    state.search = e.target.value;
    renderCatalog();
  }
  if (e.target.id === "clientName") {
    state.client = e.target.value;
    save();
  }
  if (e.target.id === "anticipoInput") {
    const raw = e.target.value.replace(/\./g, "").replace(/[^\d]/g, "");
    e.target.value = raw ? parseInt(raw, 10).toLocaleString("es-CO") : "";
    state.anticipoManual = parseMoney(raw);
    save();
    const c = calc();
    renderDock();
    const stats = document.querySelectorAll("#view-cierre .stat strong");
    if (stats.length === 3) {
      stats[0].textContent = money(c.anticipo);
      stats[1].textContent = money(c.saldo);
      stats[2].textContent = money(c.cuota);
    }
  }
  if (e.target.id === "freeAmount") {
    const raw = e.target.value.replace(/\./g, "").replace(/[^\d]/g, "");
    e.target.value = raw ? parseInt(raw, 10).toLocaleString("es-CO") : "";
    updateFree();
  }
}

function onChange(e) {
  if (e.target.id === "termSelect") {
    state.term = Number(e.target.value);
    save();
    render();
  }
}

document.addEventListener("click", onClick);
document.addEventListener("input", onInput);
document.addEventListener("change", onChange);

load();
render();

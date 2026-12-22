"use strict";

const KEY = "cafe-diane-demo-v1";
const seed = [
  { id: "hojaldra", name: "Hojaldra", category: "Antojitos", price: 75, available: true, art: "🥟", tone: "#fae2b5", description: "Un clásico panameño para empezar el día." },
  { id: "pollo", name: "Presa de pollo", category: "Comidas", price: 200, available: true, art: "🍗", tone: "#f7d6c1", description: "Una opción para llevar y disfrutar." },
  { id: "cafe", name: "Café negro", category: "Bebidas", price: 100, available: true, art: "☕", tone: "#ebdbca", description: "Café caliente para acompañar tu pedido." },
  { id: "soda", name: "Soda", category: "Bebidas", price: 125, available: true, art: "🥤", tone: "#e4e6cd", description: "Una bebida fría para el camino." }
];
let storageOK = true;
let data = { products: seed.map(p => ({ ...p })), sales: [] };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || "null");
  if (saved && Array.isArray(saved.products) && Array.isArray(saved.sales)) data = saved;
} catch { storageOK = false; }

const $ = id => document.getElementById(id);
const money = cents => "B/. " + (cents / 100).toFixed(2);
const dateKey = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Panama", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
let filter = "Todos";
let editing = null;
const cart = new Map();
const categories = () => [...new Set(data.products.map(p => p.category))];

function node(tag, text, cls) {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  if (cls) element.className = cls;
  return element;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch { storageOK = false; }
}
function menu() {
  $("filtros").replaceChildren();
  if (filter !== "Todos" && !categories().includes(filter)) filter = "Todos";
  for (const category of ["Todos", ...categories()]) {
    const button = node("button", category, "button");
    button.type = "button";
    button.setAttribute("aria-pressed", String(category === filter));
    button.onclick = () => {
      filter = category;
      menu();
      [...$("filtros").children].find(item => item.textContent === category)?.focus();
    };
    $("filtros").append(button);
  }

  $("productos").replaceChildren();
  data.products.filter(p => filter === "Todos" || p.category === filter).forEach(p => {
    const card = node("article", null, "card");
    const art = node("div", p.art, "art");
    art.style.setProperty("--tone", p.tone);
    art.setAttribute("aria-hidden", "true");
    if (p.photo) {
      const image = node("img");
      image.src = p.photo; image.alt = ""; image.loading = "lazy";
      art.classList.add("has-photo"); art.replaceChildren(image);
    }
    card.append(art, node("h3", p.name), node("p", p.description), node("strong", money(p.price)));
    if (p.available) {
      const add = node("button", "Agregar", "button");
      add.type = "button";
      add.setAttribute("aria-label", "Agregar " + p.name + " al pedido");
      add.onclick = () => addItem(p, 1);
      card.append(add);
    }
    if (!p.available) card.append(node("span", "Agotado", "pill"));
    $("productos").append(card);
  });
}
function editor() {
  $("categorias").replaceChildren(...categories().map(c => { const o = node("option"); o.value = c; return o; }));
  $("editor").replaceChildren();
  data.products.forEach(p => {
    const row = node("div", null, "edit");
    const fields = node("div");
    const price = node("input", null, "price");
    price.type = "number"; price.min = "0.01"; price.max = "999.99"; price.step = ".01";
    price.value = (p.price / 100).toFixed(2);
    price.setAttribute("aria-label", "Precio en balboas de " + p.name);
    price.onchange = () => {
      if (price.value && price.checkValidity()) {
        p.price = Math.round(Number(price.value) * 100);
        updatedMenu();
      }
      price.value = (p.price / 100).toFixed(2);
    };
    const status = node("label");
    const box = node("input");
    box.type = "checkbox"; box.checked = p.available;
    box.setAttribute("aria-label", "Disponible: " + p.name);
    box.onchange = () => { p.available = box.checked; updatedMenu(); };
    status.append(box, " Disponible");
    const edit = node("button", "Editar", "button");
    edit.type = "button";
    edit.setAttribute("aria-label", "Editar " + p.name);
    edit.onclick = () => loadProduct(p);
    fields.append(price, status, edit);
    row.append(node("span", p.name), fields);
    $("editor").append(row);
  });
}
function updatedMenu() {
  save();
  menu(); renderCart();
  const quantities = Object.fromEntries([...$("cantidades").querySelectorAll("input")].map(input => [input.id, input.value]));
  saleInputs(quantities);
  $("estado").textContent = storageOK ? "Menú actualizado en este navegador." : "Menú actualizado solo para esta sesión.";
}
function saleInputs(previous = {}) {
  $("cantidades").replaceChildren();
  for (const p of data.products.filter(p => p.available)) {
    const row = node("div", null, "qty");
    const label = node("label", p.name + " · " + money(p.price));
    const input = node("input"); input.id = "qty-" + p.id; input.type = "number";
    input.min = "0"; input.max = "99"; input.step = "1"; input.value = previous[input.id] || "0";
    label.htmlFor = input.id;
    input.oninput = showTotal;
    row.append(label, input);
    $("cantidades").append(row);
  }
  if (!$("cantidades").children.length) $("cantidades").append(node("p", "No hay productos disponibles."));
  showTotal();
}
function draft() {
  return data.products.filter(p => p.available).flatMap(p => {
    const q = Number($("qty-" + p.id)?.value);
    return Number.isInteger(q) && q > 0 && q <= 99 ? [{ name: p.name, q, unit: p.price, total: q * p.price }] : [];
  });
}
const sum = items => items.reduce((v, entry) => v + entry.total, 0);
function showTotal() { $("importe").textContent = money(sum(draft())); }
function history() {
  const current = data.sales.filter(s => s.date === dateKey());
  $("totales").replaceChildren();
  for (const [label, sales] of [["Total de hoy", current], ["Efectivo", current.filter(s => s.method === "Efectivo")], ["Yappy", current.filter(s => s.method === "Yappy")]]) {
    const tile = node("div", null, "stat");
    tile.append(node("span", label), node("strong", money(sum(sales))));
    $("totales").append(tile);
  }
  $("historial").replaceChildren(...current.slice().reverse().slice(0, 8).map(s => {
    const description = s.lines.map(l => l.q + " × " + l.name).join(", ");
    return node("li", s.method + " · " + money(s.total) + " · " + description);
  }));
  if (!current.length) $("historial").append(node("li", "Todavía no hay ventas de prueba."));
}
$("venta").addEventListener("submit", event => {
  event.preventDefault();
  const lines = draft();
  if (!lines.length) { $("estado").textContent = "Agrega al menos una unidad para guardar la venta."; return; }
  const method = $("metodo").value;
  data.sales.push({ date: dateKey(), method, lines, total: sum(lines) });
  save();
  saleInputs();
  history();
  $("estado").textContent = storageOK ? "Venta de prueba guardada." : "Venta registrada solo para esta sesión.";
});
function route() {
  const panel = location.hash === "#panel";
  $("publico").hidden = panel;
  $("panel").hidden = !panel;
  $("navMenu").removeAttribute("aria-current");
  $("navPanel").removeAttribute("aria-current");
  $(panel ? "navPanel" : "navMenu").setAttribute("aria-current", "page");
  if (location.hash !== "#carta") window.scrollTo(0, 0);
  if (panel) history();
}
window.addEventListener("hashchange", route);
function addItem(product, delta) {
  const amount = Math.max(0, Math.min(99, (cart.get(product.id) || 0) + delta));
  if (amount) cart.set(product.id, amount);
  else cart.delete(product.id);
  renderCart();
  $("pedidoEstado").textContent = amount ? product.name + ": " + amount + " en el pedido." : product.name + " retirado del pedido.";
}
function orderLines() {
  for (const [id] of cart) if (!data.products.some(p => p.id === id && p.available)) cart.delete(id);
  return data.products.filter(p => cart.has(p.id)).map(p => ({ p, q: cart.get(p.id) }));
}
function renderCart() {
  const lines = orderLines();
  $("pedido").replaceChildren(...lines.map(({ p,q }) => {
    const row = node("li");
    const minus = node("button", "−", "button");
    const plus = node("button", "+", "button");
    for (const [button,label,delta] of [[minus,"Quitar una unidad de ",-1],[plus,"Añadir una unidad de ",1]]) {
      button.type = "button"; button.setAttribute("aria-label",label + p.name);
      button.onclick = () => {
        addItem(p,delta);
        const replacement = [...$("pedido").querySelectorAll("button")].find(b => b.getAttribute("aria-label") === label + p.name);
        if (replacement) replacement.focus(); else $("pedidoTotal").focus();
      };
    }
    row.append(node("span", q + " × " + p.name + " · " + money(q*p.price)), minus, plus);
    return row;
  }));
  $("pedidoTotal").tabIndex = -1;
  $("pedidoTotal").textContent = lines.length ? "Total estimado: " + money(lines.reduce((n, {p,q}) => n+p.price*q,0)) : "Agrega productos del menú para calcular el total.";
  $("copiarPedido").hidden = !lines.length;
}
$("copiarPedido").onclick = async () => {
  const lines = orderLines().map(({p,q}) => q + " × " + p.name + " (" + money(p.price*q) + ")");
  const summary = ["Café Diane · Pedido para retiro",...lines,$("pedidoTotal").textContent].join("\n");
  try {
    await navigator.clipboard.writeText(summary);
    $("pedidoEstado").textContent = "Resumen copiado. Todavía no se ha enviado.";
  } catch {
    $("pedidoEstado").textContent = "No se pudo copiar automáticamente. Puedes seleccionar el resumen del pedido.";
  }
};
function showNumber() {
  const number = /^[6][0-9]{7}$/.test(data.yappy || "") ? data.yappy.replace(/^(....)/,"$1-") : "";
  $("yappyNumero").value = number;
  $("yappyPublico").textContent = number || "XXXX-XXXX (sin configurar)";
}
$("yappyForm").onsubmit = event => {
  event.preventDefault();
  const previous = data.yappy;
  data.yappy = $("yappyNumero").value.replace("-","");
  try {
    localStorage.setItem(KEY,JSON.stringify(data)); showNumber();
    $("yappyEstado").textContent = data.yappy ? "Número actualizado en este navegador." : "Número quitado; se muestra el marcador de prueba.";
  } catch { data.yappy = previous; $("yappyEstado").textContent = "No se pudo guardar en este navegador."; }
};
function loadProduct(p) {
  editing = p?.id ?? null;
  $("productoForm").reset();
  $("productoTitulo").textContent = p ? "Editar " + p.name : "Agregar producto";
  $("productoNombre").value = p?.name ?? "";
  $("productoCategoria").value = p?.category ?? "";
  $("productoPrecio").value = p ? (p.price / 100).toFixed(2) : "";
  $("productoDescripcion").value = p?.description ?? "";
  $("productoDisponible").checked = p?.available ?? true;
  $("cancelarProducto").hidden = !p;
  $("fotoPreview").hidden = !p?.photo;
  if(p?.photo) $("fotoPreview").src = p.photo;
  else $("fotoPreview").removeAttribute("src");
  $("quitarFoto").parentElement.hidden = !p?.photo;
  $("productoEstado").textContent = "";
  if (p) $("productoNombre").focus();
}
$("cancelarProducto").onclick = () => loadProduct(null);
async function photoFrom(file) {
  if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw Error("Elige una foto JPG, PNG o WebP de hasta 10 MB.");
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const canvas = node("canvas");
    const factor = Math.min(1, 720 / Math.max(img.width,img.height));
    canvas.width = Math.max(1,Math.round(img.width*factor)); canvas.height = Math.max(1,Math.round(img.height*factor));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff8eb"; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return canvas.toDataURL("image/jpeg", .76);
  } catch { throw Error("No pude leer esa foto. Prueba con otra imagen."); }
  finally { URL.revokeObjectURL(url); }
}
$("productoForm").onsubmit = async event => {
  event.preventDefault();
  const submit = event.currentTarget.querySelector("button[type=submit]");
  const previous = data.products;
  const original = previous.find(p => p.id === editing);
  const name = $("productoNombre").value.trim();
  const enteredCategory = $("productoCategoria").value.trim();
  if (!name || !enteredCategory || /^todos$/i.test(enteredCategory)) {
    $("productoEstado").textContent = "Escribe un nombre y una categoría distinta de «Todos»."; return;
  }
  const category = categories().find(c => c.toLowerCase() === enteredCategory.toLowerCase()) || enteredCategory;
  const picked = $("productoFoto").files[0];
  const product = { ...original, id: original?.id ?? "producto-" + Date.now() + "-" + Math.random().toString(36).slice(2), name, category,
    price: Math.round(Number($("productoPrecio").value)*100), description: $("productoDescripcion").value.trim(),
    available: $("productoDisponible").checked, art: original?.art ?? "🍽️", tone: original?.tone ?? "#fae2b5",
    photo: $("quitarFoto").checked ? "" : original?.photo ?? "" };
  submit.disabled = true;
  try {
    if (picked) product.photo = await photoFrom(picked);
    data.products = original ? previous.map(p => p.id === original.id ? product : p) : [...previous,product];
    try { localStorage.setItem(KEY,JSON.stringify(data)); }
    catch { throw Error("El navegador no pudo guardar el cambio. Prueba con menos fotos o revisa el almacenamiento."); }
    loadProduct(null); updatedMenu(); editor();
    $("productoEstado").textContent = product.name + " guardado.";
  } catch (error) { data.products = previous; $("productoEstado").textContent = error.message; }
  finally { submit.disabled = false; }
};
showNumber(); loadProduct(null); menu(); renderCart(); editor(); saleInputs(); history(); route();

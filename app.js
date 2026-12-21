"use strict";
const $ = (id) => document.getElementById(id);
const won = (n) => n.toLocaleString("ko-KR") + "원";
let data = null, tab = "deals", storeSel = "all", query = "";
let basket = {};
try { basket = JSON.parse(localStorage.getItem("sejong-mart-basket") || "{}"); } catch { basket = {}; }

const storeName = (id) => (data.stores.find((s) => s.id === id) || {}).name || id;
const keyOf = (p) => p.storeId + "|" + p.name;
const discount = (p) => (p.originalPrice && p.originalPrice > p.price)
  ? Math.round((1 - p.price / p.originalPrice) * 100) : 0;

/* 같은 품목(핵심 단어 기준) 최저가 판정 */
function coreName(name) {
  return name.replace(/[0-9][0-9.,]*\s*(kg|g|ml|l|입|구|매|롤|개|팩|봉|병|캔)?/gi, "")
    .replace(/[×x·()\/]/g, " ").trim().split(/\s+/).slice(0, 2).join(" ");
}
function lowestKeys(products) {
  const groups = {};
  products.forEach((p) => { (groups[coreName(p.name)] ||= []).push(p); });
  const low = new Set();
  Object.values(groups).forEach((g) => {
    if (g.length < 2) return;
    const min = Math.min(...g.map((p) => p.price));
    g.filter((p) => p.price === min).forEach((p) => low.add(keyOf(p)));
  });
  return low;
}

function filtered() {
  return data.products.filter((p) =>
    (storeSel === "all" || p.storeId === storeSel) &&
    (!query || p.name.includes(query) || p.category.includes(query)));
}

function card(p, low) {
  const d = discount(p), inBasket = basket[keyOf(p)];
  return `<article class="card"><div class="info">
    <div class="name">${p.name}${low.has(keyOf(p)) ? '<span class="badge low">최저가</span>' : ""}${d ? `<span class="badge">-${d}%</span>` : ""}</div>
    <div class="meta"><span class="store-tag">${storeName(p.storeId)}</span> ${p.category} · ${p.period}${p.condition ? " · " + p.condition : ""}
    ${p.sourceUrl ? ` · <a class="src" href="${p.sourceUrl}" target="_blank" rel="noopener">출처</a>` : ""}</div>
    <button class="add ${inBasket ? "in" : ""}" data-add="${keyOf(p)}">${inBasket ? "담김 ✓" : "장바구니 담기"}</button>
  </div><div class="price">${p.originalPrice ? `<div class="was">${won(p.originalPrice)}</div>` : ""}<div class="now">${won(p.price)}</div></div></article>`;
}

function render() {
  $("basketCount").textContent = Object.keys(basket).length ? `(${Object.keys(basket).length})` : "";
  const list = filtered(), low = lowestKeys(data.products);
  if (tab === "deals") {
    const deals = [...list].sort((a, b) => discount(b) - discount(a));
    $("content").innerHTML = deals.length ? deals.map((p) => card(p, low)).join("")
      : `<p class="empty">조건에 맞는 행사 상품이 없어요.<br>홈마트·세종마트는 온라인 전단이 없어 매장에서 확인해 주세요.</p>`;
  } else if (tab === "all") {
    const cats = [...new Set(list.map((p) => p.category))];
    $("content").innerHTML = cats.length ? cats.map((c) =>
      `<h2 class="cat">${c}</h2>` + list.filter((p) => p.category === c)
        .sort((a, b) => a.price - b.price).map((p) => card(p, low)).join("")).join("")
      : `<p class="empty">조건에 맞는 상품이 없어요.</p>`;
  } else if (tab === "basket") {
    const items = Object.entries(basket).map(([k, qty]) => {
      const p = data.products.find((x) => keyOf(x) === k);
      return p ? { p, qty } : null;
    }).filter(Boolean);
    if (!items.length) { $("content").innerHTML = `<p class="empty">장바구니가 비어 있어요.<br>행사 할인에서 상품을 담아보세요.</p>`; return; }
    const totals = {};
    items.forEach(({ p, qty }) => { totals[p.storeId] = (totals[p.storeId] || 0) + p.price * qty; });
    const sorted = Object.entries(totals).sort((a, b) => a[1] - b[1]);
    $("content").innerHTML = `<h2 class="cat">마트별 합계</h2>` +
      sorted.map(([sid, t], i) => `<div class="total-row ${i === 0 ? "best" : ""}"><span>${storeName(sid)}${i === 0 ? " · 가장 저렴" : ""}</span><span>${won(t)}</span></div>`).join("") +
      `<h2 class="cat">담은 상품</h2>` + items.map(({ p, qty }) =>
        `<article class="card"><div class="info"><div class="name">${p.name}</div>
         <div class="meta"><span class="store-tag">${storeName(p.storeId)}</span> ${won(p.price)}</div></div>
         <div class="qty"><button data-dec="${keyOf(p)}">−</button> ${qty} <button data-inc="${keyOf(p)}">+</button></div></article>`).join("");
  } else {
    $("content").innerHTML = data.stores.map((s) => {
      const count = data.products.filter((p) => p.storeId === s.id).length;
      return `<article class="card"><div class="info"><div class="name">${s.name}</div>
        <div class="meta">${s.address}${s.phone ? " · " + s.phone : ""}<br>${s.note}<br>행사 상품 ${count}건</div></div></article>`;
    }).join("");
  }
}

function saveBasket() { localStorage.setItem("sejong-mart-basket", JSON.stringify(basket)); }

document.addEventListener("click", (e) => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.tab) { tab = t.dataset.tab; document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b === t)); render(); }
  else if (t.dataset.store) { storeSel = t.dataset.store; document.querySelectorAll("#storeFilter button").forEach((b) => b.classList.toggle("active", b === t)); render(); }
  else if (t.dataset.add) { const k = t.dataset.add; basket[k] ? delete basket[k] : basket[k] = 1; saveBasket(); render(); }
  else if (t.dataset.inc) { basket[t.dataset.inc]++; saveBasket(); render(); }
  else if (t.dataset.dec) { const k = t.dataset.dec; basket[k]--; if (basket[k] <= 0) delete basket[k]; saveBasket(); render(); }
});
$("search").addEventListener("input", (e) => { query = e.target.value.trim(); render(); });

fetch("data.json?v=" + Date.now()).then((r) => r.json()).then((d) => {
  data = d;
  $("updatedAt").textContent = "전단 갱신일 " + d.updatedAt + " · 매주 목요일 자동 갱신";
  $("storeFilter").innerHTML = `<button data-store="all" class="active">전체 마트</button>` +
    d.stores.map((s) => `<button data-store="${s.id}">${s.name}</button>`).join("");
  render();
}).catch(() => { $("content").innerHTML = `<p class="empty">데이터를 불러오지 못했어요.</p>`; });

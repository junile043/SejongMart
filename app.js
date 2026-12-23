"use strict";
const $ = (id) => document.getElementById(id);
const won = (n) => n.toLocaleString("ko-KR") + "원";
let data = null, tab = "deals", storeSel = "all", query = "";
let basket = {};
try { basket = JSON.parse(localStorage.getItem("sejong-mart-basket") || "{}"); } catch { basket = {}; }
let manual = [];
try { manual = JSON.parse(localStorage.getItem("sejong-mart-manual") || "[]"); } catch { manual = []; }
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const NO_FLYER = ["haedeul-home", "sejong-mart", "home-boram"];

const storeName = (id) => (data.stores.find((s) => s.id === id) || {}).name || id;
const keyOf = (p) => p.storeId + "|" + p.name;
const discount = (p) => (p.originalPrice && p.originalPrice > p.price)
  ? Math.round((1 - p.price / p.originalPrice) * 100) : 0;

/* 같은 품목(핵심 단어 기준) 최저가 판정 */
const KEYWORDS = ["감귤", "삼겹살", "계란", "우유", "쌀", "사과", "연어", "만두", "스팸", "신라면", "화장지", "체리", "키위", "햇반", "떡국떡", "호빵", "물티슈", "김치", "두부", "바나나", "딸기", "포도", "수박", "감자", "양파", "대파", "마늘", "닭", "소고기", "돼지고기", "고등어", "오징어", "새우", "치즈", "요거트", "커피", "맥주", "소주"];
function coreName(name) {
  const kw = KEYWORDS.find((k) => name.includes(k));
  if (kw) return kw;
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


const TAGS = [
  { tag: "계란", words: ["계란","대란","특란","왕란","구운란"] },
  { tag: "신선식품", words: ["계란","대란","특란","왕란","구운란","두부","김치"] },
  { tag: "정육", words: ["삼겹살","목살","목심","한돈","한우","등심"] },
  { tag: "과일", words: ["감귤","한라봉","레드향","사과","딸기","바나나","샤인머스켓"] },
  { tag: "수산", words: ["고등어","굴비","조기","새우","오징어","생굴"] },
  { tag: "채소", words: ["감자","양파","대파","마늘","배추","시금치"] },
  { tag: "유제품", words: ["우유","치즈","요거트"] },
];
const SUBCAT = [
  ["계란",["계란","대란","특란","왕란","구운란"]],["돼지고기",["삼겹살","목살","목심","한돈","돼지"]],
  ["소고기",["한우","등심","불고기","소고기"]],["닭고기",["닭","치킨"]],
  ["감귤류",["감귤","한라봉","레드향","귤"]],["사과·배",["사과","배"]],["딸기",["딸기"]],
  ["바나나",["바나나"]],["포도",["포도","샤인머스켓"]],["우유",["우유"]],["치즈",["치즈"]],
  ["라면",["라면"]],["만두",["만두"]],["쌀",["쌀","청풍명월"]],["김치",["김치"]],["두부",["두부"]],
  ["생선",["고등어","굴비","조기","연어"]],["해산물",["새우","오징어","생굴","굴"]],
  ["채소류",["감자","양파","대파","마늘","배추","시금치","무","당근"]],
  ["과자",["과자","쿠키","초코"]],["음료",["주스","커피","콜라"]],["주류",["맥주","소주","와인"]],
  ["생활용품",["화장지","물티슈","세제","샴푸"]],
];
function productTags(p) {
  const tags = new Set([p.category]);
  TAGS.forEach(({tag, words}) => { if (words.some((w) => p.name.includes(w))) tags.add(tag); });
  const sub = SUBCAT.find(([, words]) => words.some((w) => p.name.includes(w)));
  if (sub) tags.add(sub[0]);
  if (tags.size < 2) tags.add(coreName(p.name));
  return tags;
}
function matchesQuery(p, q) {
  if (!q) return true;
  return p.name.includes(q) || productTags(p).has(q);
}
function filtered() {
  return data.products.filter((p) =>
    (storeSel === "all" || p.storeId === storeSel) &&
    matchesQuery(p, query));
}

function card(p, low, rank) {
  const d = discount(p), inBasket = basket[keyOf(p)];
  return `<article class="card"><div class="info">
    <div class="name">${rank ? `<span class="rank">${rank}</span>` : ""}${esc(p.name)}${low.has(keyOf(p)) ? '<span class="badge low">최저가</span>' : ""}${d ? `<span class="badge">-${d}%</span>` : ""}</div>
    <div class="meta"><span class="store-tag">${esc(storeName(p.storeId))}</span> ${esc([...productTags(p)].join(" · "))} · ${esc(p.period)}${p.condition ? " · " + esc(p.condition) : ""}
    ${p.sourceUrl ? ` · <a class="src" href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">출처</a>` : ""}</div>
  </div><div class="price">${p.originalPrice ? `<div class="was">${won(p.originalPrice)}</div>` : ""}<div class="now">${won(p.price)}</div><button class="add ${inBasket ? "in" : ""}" data-add="${esc(keyOf(p))}">${inBasket ? "담김 ✓" : "+ 담기"}</button></div></article>`;
}


function hotDeals(list, low) {
  const ended = (p) => (p.condition || "").includes("종료");
  return list.filter((p) => !ended(p))
    .map((p) => ({ p, score: discount(p) * 2 + (low.has(keyOf(p)) ? 25 : 0) + (KEYWORDS.some((k) => p.name.includes(k)) ? 10 : 0) }))
    .filter((x) => discount(x.p) >= 15 || (low.has(keyOf(x.p)) && KEYWORDS.some((k) => x.p.name.includes(k))))
    .sort((a, b) => b.score - a.score).slice(0, 24).map((x) => x.p);
}
function interleave(list) {
  const byStore = {};
  [...list].sort((a, b) => discount(b) - discount(a)).forEach((p) => (byStore[p.storeId] ||= []).push(p));
  const out = []; let added = true;
  while (added) { added = false; for (const k in byStore) { if (byStore[k].length) { out.push(byStore[k].shift()); added = true; } } }
  return out;
}

function render() {
  $("basketCount").textContent = Object.keys(basket).length ? `(${Object.keys(basket).length})` : "";
  const list = filtered(), low = lowestKeys(data.products);
  if (tab === "hot") {
    const hot = hotDeals(list, low);
    $("content").innerHTML = `<p class="hot-intro">랭킹 기준<br>할인율×2 + 최저가 25점 + 생활 품목 10점 · 행사종료 상품 제외</p>` +
      (hot.length ? hot.map((p, i) => card(p, low, i + 1)).join("") : `<p class="empty">지금 눈에 띄는 핫딜이 없어요.</p>`);
  } else if (tab === "deals") {
    const deals = storeSel === "all" ? interleave(list) : [...list].sort((a, b) => discount(b) - discount(a));
    $("content").innerHTML = deals.length ? deals.map((p) => card(p, low)).join("")
      : `<p class="empty">조건에 맞는 행사 상품이 없어요.<br>홈마트·세종마트는 홈페이지와 온라인 전단이 없어요.<br>매장에서 본 가격은 ‘가격 입력’ 탭에 넣을 수 있습니다.</p>`;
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
  } else if (tab === "manual") {
    const opts = data.stores.filter((s) => NO_FLYER.includes(s.id))
      .map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
    const cats = ["과일", "채소", "정육", "수산", "유제품", "신선식품", "가공식품", "냉동·간편식", "라면·면", "과자·간식", "쌀·곡물", "주류", "생활용품", "기타"]
      .map((c) => `<option>${c}</option>`).join("");
    $("content").innerHTML = `
      <p class="notice">세종마트·홈마트처럼 홈페이지와 온라인 전단이 없는 마트는 매장에서 본 가격을 직접 넣을 수 있어요.<br>
      입력한 가격은 <b>이 기기에서만</b> 보이고 최저가·장바구니 비교에 함께 들어가요. 배우자와 같이 보려면 아래 목록을 복사해 보내거나, 전단 사진을 Muse에게 보내주세요.</p>
      <form id="manualForm" class="manual-form">
        <label>마트<select id="mStore">${opts}</select></label>
        <label>상품명<input id="mName" required placeholder="예: 감귤 3kg"></label>
        <label>카테고리<select id="mCat">${cats}</select></label>
        <label>가격(원)<input id="mPrice" required type="number" min="1" inputmode="numeric" placeholder="예: 8980"></label>
        <label>정가(원, 선택)<input id="mWas" type="number" min="1" inputmode="numeric" placeholder="예: 12980"></label>
        <label>행사 기간(선택)<input id="mPeriod" placeholder="예: 12/21~12/27"></label>
        <button class="add" type="submit">가격 저장</button>
      </form>
      <h2 class="cat">직접 입력한 가격 ${manual.length}건</h2>
      ${manual.length ? manual.map((p, i) => `<article class="card"><div class="info">
        <div class="name">${rank ? `<span class="rank">${rank}</span>` : ""}${esc(p.name)}</div>
        <div class="meta"><span class="store-tag">${esc(storeName(p.storeId))}</span> ${esc([...productTags(p)].join(" · "))} · ${esc(p.period)}</div>
        <button class="add" data-del-manual="${i}">삭제</button></div>
        <div class="price"><div class="now">${won(p.price)}</div></div></article>`).join("")
        + `<button class="add copy-btn" data-copy-manual="1">목록 복사해서 보내기</button>`
        : `<p class="empty">아직 입력한 가격이 없어요.</p>`}`;
    $("manualForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const price = Number($("mPrice").value), was = Number($("mWas").value);
      if (!$("mName").value.trim() || !(price > 0)) return;
      manual.unshift({
        storeId: $("mStore").value, name: $("mName").value.trim(), category: $("mCat").value,
        price, originalPrice: was > price ? was : null,
        condition: "직접 입력", period: $("mPeriod").value.trim() || new Date().toISOString().slice(0, 10),
        sourceUrl: "",
      });
      saveManual(); render();
    });
  } else {
    $("content").innerHTML = data.stores.map((s) => {
      const count = data.products.filter((p) => p.storeId === s.id).length;
      return `<article class="card"><div class="info"><div class="name">${s.name}</div>
        <div class="meta">${s.address}${s.phone ? " · " + s.phone : ""}<br>${s.note}<br>행사 상품 ${count}건</div></div></article>`;
    }).join("");
  }
}

function saveBasket() { localStorage.setItem("sejong-mart-basket", JSON.stringify(basket)); }
function saveManual() {
  localStorage.setItem("sejong-mart-manual", JSON.stringify(manual));
  data.products = data.products.filter((p) => p.condition !== "직접 입력").concat(manual);
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.tab) { tab = t.dataset.tab; document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b === t)); render(); }
  else if (t.dataset.store) { storeSel = t.dataset.store; document.querySelectorAll("#storeFilter button").forEach((b) => b.classList.toggle("active", b === t)); render(); }
  else if (t.dataset.add) { const k = t.dataset.add; basket[k] ? delete basket[k] : basket[k] = 1; saveBasket(); render(); }
  else if (t.dataset.inc) { basket[t.dataset.inc]++; saveBasket(); render(); }
  else if (t.dataset.dec) { const k = t.dataset.dec; basket[k]--; if (basket[k] <= 0) delete basket[k]; saveBasket(); render(); }
  else if (t.dataset.delManual !== undefined) { manual.splice(Number(t.dataset.delManual), 1); saveManual(); render(); }
  else if (t.dataset.copyManual) {
    const text = manual.map((p) => `${storeName(p.storeId)} · ${p.name} · ${won(p.price)} (${p.period})`).join("\n");
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => { t.textContent = "복사됐어요 ✓"; });
    else t.textContent = "복사가 안 돼요. 화면을 캡처해 보내주세요";
  }
});
$("search").addEventListener("input", (e) => { query = e.target.value.trim(); render(); });

fetch("data.json?v=" + Date.now()).then((r) => r.json()).then((d) => {
  data = d;
  data.products = d.products.concat(manual);
  $("updatedAt").textContent = "전단 갱신일 " + d.updatedAt + " · 매일 오전 10시쯤 자동 갱신";
  $("storeFilter").innerHTML = `<button data-store="all" class="active">전체 마트</button>` +
    d.stores.map((s) => `<button data-store="${s.id}">${s.name}</button>`).join("");
  render();
}).catch(() => { $("content").innerHTML = `<p class="empty">데이터를 불러오지 못했어요.</p>`; });

document.getElementById("refreshBtn").addEventListener("click", () => location.reload());

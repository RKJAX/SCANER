import "./style.css";

const exchanges = [
  ["binance","Binance"],["bybit","Bybit"],["okx","OKX"],["bitget","Bitget"],
  ["gateio","Gate.io"],["bingx","BingX"],["htx","HTX"],["kucoin","KuCoin"],
  ["mexc","MEXC"],["hyperliquid","Hyperliquid"],["bitmart","BitMart"],["xt","XT.com"],
  ["ourbit","Ourbit"],["kcex","KCEX"],["ju","Ju.com"],["levex","LeveX"],
  ["edgex","edgeX"],["aster","ASTER"],["kraken","Kraken"],["coinbase","Coinbase"]
];
const state = { selected: ["binance","bybit"], pair: "BTC/USDT", amount: "1000", results: [], errors: [], loading: false, view: "feed", selectedResult: null, minSpread: "0", minLiquidity: "0", maxSlippage: "1" };
const $ = (s) => document.querySelector(s);
const fmt = (v, d=4) => v == null || !Number.isFinite(Number(v)) ? "—" : Number(v).toLocaleString("ru-RU",{maximumFractionDigits:d});
const pct = (v) => v == null ? "—" : (Number(v)>0?"+":"")+fmt(v,4)+"%";
const label = (id) => exchanges.find(e=>e[0]===id)?.[1] || id;
function esc(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function shell(content) {
  $("#app").innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <a class="brand" href="#"><span class="brand-icon">R</span><span>RKJAX <b>SCANER</b></span></a>
        <div class="side-label">МОНИТОРИНГ</div>
        <button class="nav-item ${state.view==="feed"?"active":""}" data-view="feed"><span>◫</span> Возможности</button>
        <button class="nav-item ${state.view==="details"?"active":""}" data-view="details" ${!state.selectedResult?"disabled":""}><span>⌁</span> Калькулятор</button>
        <button class="nav-item ${state.view==="filters"?"active":""}" data-view="filters"><span>☷</span> Фильтры</button>
        <div class="sidebar-bottom"><span class="status-dot"></span><span>Публичные данные</span></div>
      </aside>
      <main class="main-area">
        <header class="topbar"><div class="mobile-brand">RKJAX <b>SCANER</b></div><div class="top-status"><span class="pulse"></span> PUBLIC DATA</div><span class="top-date">Межбиржевой мониторинг</span></header>
        <div class="content">${content}</div>
      </main>
    </div>`;
  bindNav();
}
function bindNav(){document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.view==="details"&&!state.selectedResult)return;state.view=b.dataset.view;render();}));}
function renderFeed(){
  const cards = state.results.length ? state.results.map((r,i)=>`
    <article class="op-card">
      <div class="card-top"><div><span class="pair-name">${esc(r.pair)}</span><span class="strategy-tag">SPOT / PERP</span></div><span class="live-tag"><i></i> CURRENT DATA</span></div>
      <div class="route"><span class="exchange-logo">${esc(label(r.buyExchange).slice(0,2))}</span><span>${esc(label(r.buyExchange))}</span><b>BUY SPOT</b><span class="route-arrow">→</span><span class="exchange-logo alt">${esc(label(r.sellExchange).slice(0,2))}</span><span>${esc(label(r.sellExchange))}</span><b>SELL PERP</b></div>
      <div class="yield-row"><div><small>ВАЛОВОЙ СПРЕД</small><strong class="yield-number">${pct(r.grossSpreadPct)}</strong></div><div><small>ЧИСТЫЙ СПРЕД</small><strong class="net-number ${r.netSpreadPct>0?"positive":""}">${pct(r.netSpreadPct)}</strong></div></div>
      <div class="data-row"><span>Комиссии <b>${r.feesConfirmed?fmt((r.buyFeePct||0)+(r.sellFeePct||0),4)+"%":"нет данных"}</b></span><span>Funding <b>${pct(r.fundingRatePct)}</b></span><span>Ликвидность <b>${fmt(r.liquidityUsd,0)}</b></span><span>Проскальзывание <b>${pct(r.slippagePct)}</b></span></div>
      <div class="card-bottom"><span>Цена покупки <b>${fmt(r.buyPrice,6)}</b></span><span>Цена продажи <b>${fmt(r.sellPrice,6)}</b></span><button class="details-btn" data-result="${i}">Подробнее <span>↗</span></button></div>
    </article>`).join("") : `<div class="empty-state"><div class="empty-symbol">⌁</div><strong>${state.loading?"Получаем реальные данные":"Нет подтверждённых возможностей"}</strong><span>${state.loading?"Запрашиваем стаканы и параметры контрактов выбранных бирж.":"Выберите биржи и нажмите «Сканировать». Сигналы без подтверждённых данных не отображаются."}</span></div>`;
  shell(`
    <section class="page-heading"><div><div class="eyebrow">РЫНОЧНЫЕ НЕЭФФЕКТИВНОСТИ</div><h1>Market Scanner</h1><p>Spot / USDT-M Perpetual · Межбиржевой мониторинг</p></div><div class="scan-status"><span class="pulse"></span> Scan Live</div></section>
    <section class="market-strip" id="cmc-overview"><div class="market-loading">Загрузка рыночных данных CoinMarketCap…</div></section>
    <section class="filter-panel">
      <div class="panel-heading"><h2>Параметры сканирования</h2><button class="reset-btn" id="reset">Сбросить</button></div>
      <div class="form-grid">
        <label class="field"><span>Биржи <small>(от 1 до 4)</small></span><button class="field-control" id="exchange-open">${state.selected.length?state.selected.map(label).join(", "):"Выберите биржи"} <span>⌄</span></button></label>
        <label class="field"><span>Торговая пара</span><input class="field-control" id="pair" value="${esc(state.pair)}" placeholder="BTC/USDT" /></label>
        <label class="field"><span>Сумма сделки (USDT)</span><input class="field-control" id="amount" type="number" min="1" step="100" value="${esc(state.amount)}" /></label>
      </div>
      <div class="exchange-picker" id="exchange-picker" hidden>${exchanges.map(([id,name])=>`<label><input type="checkbox" value="${id}" ${state.selected.includes(id)?"checked":""}><span>${name}</span><small>${id==="kraken"||id==="coinbase"?"Spot / деривативы проверяются отдельно":"Проверка API при сканировании"}</small></label>`).join("")}</div>
      <div class="panel-actions"><span class="field-hint">Расчёт по глубине стакана, комиссиям и Funding Rate</span><button class="primary-btn" id="scan" ${state.loading?"disabled":""}>${state.loading?"Сканирование…":"⌁  Сканировать"}</button></div>
    </section>
    <section class="results-section"><div class="section-heading"><div><h2>Возможности</h2><span class="count-pill">${state.results.length}</span></div><button class="filter-link" data-view="filters">Фильтры ↗</button></div>
      ${state.errors.length?'<div class="warning-note">'+state.errors.map(e=>esc(label(e.buyExchange)+" → "+label(e.sellExchange)+": "+e.message)).join("<br>")+"</div>":""}
      <div class="cards-list">${cards}</div>
      <p class="footnote">Данные поступают из публичных API бирж. Если стакан, комиссия или Funding Rate недоступны, соответствующая доходность не рассчитывается. Это не гарантия исполнения.</p>
    </section>`);
  $("#exchange-open").onclick=()=>$("#exchange-picker").hidden=!$("#exchange-picker").hidden;
  $("#exchange-picker").querySelectorAll("input").forEach(el=>el.onchange=()=>{const s=new Set(state.selected);el.checked?s.add(el.value):s.delete(el.value);if(s.size>4){el.checked=false;s.delete(el.value);}state.selected=[...s];$("#exchange-open").innerHTML=(state.selected.map(label).join(", ")||"Выберите биржи")+' <span>⌄</span>';});
  $("#pair").onchange=e=>state.pair=e.target.value.trim().toUpperCase();
  $("#amount").onchange=e=>state.amount=e.target.value;
  $("#scan").onclick=scan;
  $("#reset").onclick=()=>{state.selected=["binance","bybit"];state.pair="BTC/USDT";state.amount="1000";state.results=[];state.errors=[];render();};
  document.querySelectorAll("[data-result]").forEach(b=>b.onclick=()=>{state.selectedResult=state.results[Number(b.dataset.result)];state.view="details";render();});
  loadCmcOverview();
}
function renderDetails(){
  const r=state.selectedResult;
  if(!r){state.view="feed";return render();}
  shell(`
    <section class="page-heading"><div><div class="eyebrow">РАСЧЁТ ВОЗМОЖНОСТИ</div><h1>${esc(r.pair)}</h1><p>${esc(label(r.buyExchange))} Spot → ${esc(label(r.sellExchange))} Perpetual</p></div><button class="secondary-btn" data-view="feed">← Назад</button></section>
    <section class="detail-route-card"><div class="route-step"><span class="step-label">ПОКУПКА</span><strong>${esc(label(r.buyExchange))}</strong><small>Spot · ${fmt(r.buyPrice,6)} USDT</small></div><div class="route-divider">→</div><div class="route-step"><span class="step-label">ПРОДАЖА</span><strong>${esc(label(r.sellExchange))}</strong><small>Perpetual · ${fmt(r.sellPrice,6)} USDT</small></div></section>
    <section class="profit-panel"><div class="eyebrow">РЕЗУЛЬТАТ ПО СТАКАНУ</div><div class="profit-value ${r.netSpreadPct>0?"positive":""}">${pct(r.netSpreadPct)}</div><p>Чистый спред после учтённых расходов</p><div class="metric-grid"><div><small>Валовой спред</small><strong>${pct(r.grossSpreadPct)}</strong></div><div><small>Сумма сделки</small><strong>$${fmt(r.amount,0)}</strong></div><div><small>Объём актива</small><strong>${fmt(r.baseAmount,6)}</strong></div></div></section>
    <section class="filter-panel accounting"><h2>Расчёт расходов</h2><div class="account-row"><span>Комиссия Spot</span><b>${pct(r.buyFeePct)}</b></div><div class="account-row"><span>Комиссия Perpetual</span><b>${pct(r.sellFeePct)}</b></div><div class="account-row"><span>Funding Rate</span><b>${pct(r.fundingRatePct)}</b></div><div class="account-row"><span>Проскальзывание по VWAP</span><b>${pct(r.slippagePct)}</b></div><div class="account-row"><span>Глубина доступного стакана</span><b>${fmt(r.liquidityUsd,0)}</b></div><p class="footnote">Funding показан как ставка контракта на текущий период. Фактические комиссии зависят от уровня аккаунта. Показатель не является гарантированной прибылью.</p></section>`);
}
function renderFilters(){
  shell(`
    <section class="page-heading"><div><div class="eyebrow">ТОЧНОСТЬ ОТБОРА</div><h1>Фильтры</h1><p>Настройка параметров отображения возможностей</p></div><button class="secondary-btn" data-view="feed">← Назад</button></section>
    <section class="filter-panel advanced">
      <label class="range-field"><span>Минимальный чистый спред (%) <b id="spread-val">${state.minSpread}%</b></span><input id="min-spread" type="range" min="0" max="5" step=".05" value="${state.minSpread}"></label>
      <label class="range-field"><span>Минимальная ликвидность ($) <b id="liq-val">${state.minLiquidity}</b></span><input id="min-liq" type="range" min="0" max="1000000" step="10000" value="${state.minLiquidity}"></label>
      <label class="range-field"><span>Максимальное проскальзывание (%) <b id="slip-val">${state.maxSlippage}%</b></span><input id="max-slip" type="range" min=".05" max="2" step=".05" value="${state.maxSlippage}"></label>
      <button class="primary-btn full" id="apply-filters">Применить фильтры</button>
    </section>`);
  const bind=(id,key,out,suffix="")=>$("#"+id).oninput=e=>{state[key]=e.target.value;$("#"+out).textContent=e.target.value+suffix;};
  bind("min-spread","minSpread","spread-val","%");bind("min-liq","minLiquidity","liq-val");bind("max-slip","maxSlippage","slip-val","%");
  $("#apply-filters").onclick=()=>{state.results=state.results.filter(r=>r.netSpreadPct!=null&&r.netSpreadPct>=Number(state.minSpread)&&r.liquidityUsd>=Number(state.minLiquidity)&&r.slippagePct<=Number(state.maxSlippage));state.view="feed";render();};
}
function render(){if(state.view==="details")return renderDetails();if(state.view==="filters")return renderFilters();renderFeed();}
async function loadCmcOverview(){
  const root=$("#cmc-overview"); if(!root)return;
  try{
    const response=await fetch("/api/market"); const data=await response.json();
    if(!response.ok)throw new Error(data.error||"Данные недоступны.");
    const money=v=>v==null?"—":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",notation:"compact",maximumFractionDigits:2}).format(v);
    root.innerHTML=`<div class="market-metric"><small>КАПИТАЛИЗАЦИЯ РЫНКА</small><strong>${money(data.marketCapUsd)}</strong></div><div class="market-metric"><small>ОБЪЁМ ЗА 24 ЧАСА</small><strong>${money(data.volume24hUsd)}</strong></div><div class="market-metric"><small>ДОМИНИРОВАНИЕ BTC</small><strong>${fmt(data.btcDominance,2)}%</strong></div><div class="market-metric"><small>ДОМИНИРОВАНИЕ ETH</small><strong>${fmt(data.ethDominance,2)}%</strong></div><div class="market-source">CoinMarketCap · ${data.updatedAt?new Date(data.updatedAt).toLocaleTimeString("ru-RU"):"—"}</div>`;
  }catch(error){root.innerHTML=`<div class="market-unavailable">CoinMarketCap: ${esc(error.message)}</div>`;}
}
async function scan(){
  state.loading=true;state.errors=[];render();
  try{
    const q=new URLSearchParams({exchanges:state.selected.join(","),pair:state.pair,amount:state.amount});
    const response=await fetch("/api/scan?"+q);
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||"Ошибка сканирования.");
    state.results=data.results||[];state.errors=data.errors||[];
  }catch(e){state.errors=[{buyExchange:"API",sellExchange:"",message:e.message}];state.results=[];}
  finally{state.loading=false;state.view="feed";render();}
}
render();

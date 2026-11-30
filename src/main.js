import "./style.css";

const app = document.querySelector("#app");

const state = {
  exchanges: [],
  pairs: [],
  amount: "1000",
  selectedExchanges: new Set(),
  selectedPairs: new Set(),
  openSignal: null,
  signals: [],
  loading: false,
  error: "",
};

const exchangeCatalog = [
  "Binance", "Bybit", "OKX", "Gate.io", "Bitget",
  "HTX", "KuCoin", "MEXC", "BingX", "Hyperliquid",
  "BitMart", "XT.com", "Bitfinex", "Kraken", "Phemex",
  "WhiteBIT", "WOO X", "CoinEx", "Bitrue", "Poloniex"
];

const amountOptions = [
  { value: "100", label: "100 USDT" },
  { value: "250", label: "250 USDT" },
  { value: "500", label: "500 USDT" },
  { value: "1000", label: "1 000 USDT" },
  { value: "2500", label: "2 500 USDT" },
  { value: "5000", label: "5 000 USDT" },
  { value: "10000", label: "10 000 USDT" }
];

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function dropdown(id, title, items, selected, multi = true) {
  const count = selected.size;
  const summary = count === 0 ? "Все" : multi ? `Выбрано: ${count}` : [...selected][0];
  return `
    <div class="filter" data-filter="${id}">
      <button class="filter-trigger" type="button" aria-expanded="false">
        <span><small>${title}</small><strong>${escapeHtml(summary)}</strong></span>
        <span class="chevron">⌄</span>
      </button>
      <div class="filter-menu" hidden>
        <input class="filter-search" type="search" placeholder="Поиск..." autocomplete="off" />
        <div class="filter-options">
          ${items.map((item) => {
            const value = typeof item === "string" ? item : item.value;
            const label = typeof item === "string" ? item : item.label;
            const checked = selected.has(value);
            return `<label class="filter-option" data-search="${escapeHtml(label.toLowerCase())}">
              <input type="${multi ? "checkbox" : "radio"}" name="${id}" value="${escapeHtml(value)}" ${checked ? "checked" : ""}/>
              <span>${escapeHtml(label)}</span>
            </label>`;
          }).join("")}
        </div>
        <div class="filter-menu-footer">
          <button class="text-button clear-filter" type="button">Сбросить</button>
          <button class="small-button apply-filter" type="button">Готово</button>
        </div>
      </div>
    </div>`;
}

function render() {
  app.innerHTML = `
    <div class="page-shell">
      <header class="topbar">
        <a class="brand" href="/" aria-label="RKJAX SCANER">
          <span class="brand-mark">R</span>
          <span class="brand-name">RKJAX <b>SCANER</b></span>
        </a>
        <div class="topbar-right">
          <span class="connection"><i></i> Подключение источников</span>
          <span class="updated">Ожидание подключения источников</span>
        </div>
      </header>

      <main>
        <section class="intro">
          <div>
            <div class="eyebrow">МЕЖБИРЖЕВОЙ МОНИТОРИНГ</div>
            <h1>Арбитражные возможности</h1>
            <p>Сравнение цен и расчёт потенциального результата по торговым площадкам.</p>
          </div>
          <div class="live-indicator"><span></span> API SETUP</div>
        </section>

        <section class="filters-panel" aria-label="Фильтры">
          <div class="filters-heading">
            <strong>Фильтры</strong>
            <button class="text-button reset-all" type="button">Сбросить всё</button>
          </div>
          <div class="filters-grid">
            ${dropdown("exchanges", "Биржи", exchangeCatalog, state.selectedExchanges)}
            ${dropdown("amount", "Сумма сделки", amountOptions, new Set([state.amount]), false)}
            ${dropdown("pairs", "Торговая пара", state.pairs, state.selectedPairs)}
          </div>
          <div class="filter-note">Если фильтр не выбран, учитываются все доступные значения.</div>
        </section>

        <section class="signals-section">
          <div class="signals-heading">
            <div>
              <h2>Найденные сигналы</h2>
              <span class="signals-count">${state.signals.length} сигналов</span>
            </div>
            <button class="refresh-button" type="button" ${state.loading ? "disabled" : ""}>
              <span class="${state.loading ? "spin" : ""}">↻</span> Обновить
            </button>
          </div>
          <div class="signals-list">
            ${state.loading ? `<div class="empty-state"><div class="loader"></div><strong>Получаем данные бирж</strong><span>Запрашиваем котировки и стаканы.</span></div>` : ""}
            ${state.error ? `<div class="notice error-notice">${escapeHtml(state.error)}</div>` : ""}
            ${!state.loading && !state.error && state.signals.length === 0 ? `
              <div class="empty-state">
                <div class="empty-icon">↗</div>
                <strong>Сигналы пока не загружены</strong>
                <span>Список появится после подключения и проверки рыночных источников.</span>
              </div>` : ""}
            ${state.signals.map(signalCard).join("")}
          </div>
        </section>
      </main>

      <footer class="footer">
        <span>© ${new Date().getFullYear()} RKJAX SCANER</span>
        <a href="/offer.html">Публичная оферта</a>
      </footer>
    </div>`;

  bindEvents();
}

function signalCard(signal, index) {
  const expanded = state.openSignal === index;
  const beacon = signal.netSpread == null ? "unknown" : signal.netSpread > 0 ? "positive" : "negative";
  const beaconText = beacon === "positive" ? "Положительный расчёт" : beacon === "negative" ? "Отрицательный расчёт" : "Расходы не подтверждены";
  return `
    <article class="signal-card ${expanded ? "expanded" : ""}">
      <button class="signal-summary" type="button" data-signal="${index}" aria-expanded="${expanded}">
        <div class="signal-route">
          <strong>${escapeHtml(signal.pair)}</strong>
          <span>${escapeHtml(signal.buyExchange)} <b>→</b> ${escapeHtml(signal.sellExchange)}</span>
        </div>
        <div class="signal-metric"><small>Расхождение</small><strong>${Number(signal.grossSpread || 0).toFixed(3)}%</strong></div>
        <div class="signal-metric"><small>Чистый спред</small><strong>${signal.netSpread == null ? "—" : Number(signal.netSpread).toFixed(3) + "%"}</strong></div>
        <div class="signal-status ${beacon}"><i></i><span>${beaconText}</span></div>
        <span class="chevron">${expanded ? "⌃" : "⌄"}</span>
      </button>
      ${expanded ? `
        <div class="signal-details">
          <div class="detail-route">
            <a href="${escapeHtml(signal.buyUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(signal.buyExchange)} · Купить ${escapeHtml(signal.pair)} ↗</a>
            <a href="${escapeHtml(signal.sellUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(signal.sellExchange)} · Продать ${escapeHtml(signal.pair)} ↗</a>
          </div>
          <div class="cost-grid">
            <div><small>Цена покупки</small><strong>${formatNumber(signal.buyPrice)}</strong></div>
            <div><small>Цена продажи</small><strong>${formatNumber(signal.sellPrice)}</strong></div>
            <div><small>Комиссия покупки</small><strong>${formatPercent(signal.buyFee)}</strong></div>
            <div><small>Комиссия продажи</small><strong>${formatPercent(signal.sellFee)}</strong></div>
            <div><small>Проскальзывание</small><strong>${formatPercent(signal.slippage)}</strong></div>
            <div><small>Funding</small><strong>${signal.funding == null ? "Не применяется / нет данных" : formatPercent(signal.funding)}</strong></div>
          </div>
          <div class="detail-foot">
            <span>Сумма расчёта: ${formatNumber(signal.amount)} USDT</span>
            <span>Обновлено: ${escapeHtml(signal.updatedAt || "—")}</span>
          </div>
          <p class="signal-disclaimer">Расчёт является оценкой по доступным данным стакана и тарифам. Исполнение и фактические расходы могут отличаться.</p>
        </div>` : ""}
    </article>`;
}

function formatNumber(value) {
  return value == null || !Number.isFinite(Number(value)) ? "—" : Number(value).toLocaleString("ru-RU", { maximumFractionDigits: 6 });
}
function formatPercent(value) {
  return value == null || !Number.isFinite(Number(value)) ? "Нет подтверждённых данных" : Number(value).toFixed(4) + "%";
}

function bindEvents() {
  app.querySelectorAll(".filter-trigger").forEach((button) => {
    button.addEventListener("click", () => {
      const menu = button.parentElement.querySelector(".filter-menu");
      const willOpen = menu.hidden;
      app.querySelectorAll(".filter-menu").forEach((el) => { el.hidden = true; });
      app.querySelectorAll(".filter-trigger").forEach((el) => el.setAttribute("aria-expanded", "false"));
      menu.hidden = !willOpen;
      button.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) menu.querySelector(".filter-search").focus();
    });
  });

  app.querySelectorAll(".filter-search").forEach((input) => {
    input.addEventListener("input", () => {
      const query = input.value.trim().toLowerCase();
      input.parentElement.querySelectorAll(".filter-option").forEach((option) => {
        option.hidden = !option.dataset.search.includes(query);
      });
    });
  });

  app.querySelectorAll(".filter-option input").forEach((input) => {
    input.addEventListener("change", () => {
      const filter = input.closest(".filter").dataset.filter;
      if (filter === "exchanges") {
        input.checked ? state.selectedExchanges.add(input.value) : state.selectedExchanges.delete(input.value);
      } else if (filter === "pairs") {
        input.checked ? state.selectedPairs.add(input.value) : state.selectedPairs.delete(input.value);
      } else if (filter === "amount") {
        state.amount = input.value;
        state.selectedPairs.clear();
      }
      const menu = input.closest(".filter-menu");
      if (filter === "amount") menu.hidden = true;
      render();
      if (filter !== "amount") {
        const reopened = app.querySelector(`[data-filter="${filter}"] .filter-menu`);
        if (reopened) reopened.hidden = false;
      }
    });
  });

  app.querySelectorAll(".clear-filter").forEach((button) => {
    button.addEventListener("click", () => {
      const filter = button.closest(".filter").dataset.filter;
      if (filter === "exchanges") state.selectedExchanges.clear();
      if (filter === "pairs") state.selectedPairs.clear();
      if (filter === "amount") state.amount = "1000";
      render();
    });
  });

  app.querySelectorAll(".apply-filter").forEach((button) => button.addEventListener("click", render));
  app.querySelector(".reset-all").addEventListener("click", () => {
    state.selectedExchanges.clear();
    state.selectedPairs.clear();
    state.amount = "1000";
    render();
  });

  app.querySelectorAll("[data-signal]").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.signal);
      state.openSignal = state.openSignal === index ? null : index;
      render();
    });
  });

  app.querySelector(".refresh-button").addEventListener("click", loadSignals);
}

async function loadSignals() {
  state.loading = true;
  state.error = "";
  render();
  const params = new URLSearchParams({ amount: state.amount });
  if (state.selectedExchanges.size) params.set("exchanges", [...state.selectedExchanges].join(","));
  if (state.selectedPairs.size) params.set("pairs", [...state.selectedPairs].join(","));
  try {
    const response = await fetch(`/api/scan?${params.toString()}`, { headers: { accept: "application/json" } });
    if (!response.ok) throw new Error(`Сервис сканирования пока недоступен (HTTP ${response.status}).`);
    const data = await response.json();
    state.signals = Array.isArray(data.signals) ? data.signals : [];
    state.pairs = Array.isArray(data.pairs) ? data.pairs : state.pairs;
    state.error = data.error || "";
  } catch (error) {
    state.error = error.message || "Не удалось получить данные.";
  } finally {
    state.loading = false;
    render();
  }
}

render();
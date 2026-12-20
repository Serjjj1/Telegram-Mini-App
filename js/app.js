/* =========================================================
   CPU Clicker — Магазин с бесконечной прокачкой
   ========================================================= */

const STORAGE_KEY = "cpu_clicker_state_v3";

// ---- Твои константы ----
const UPGRADES = {
  "click": [
    {"name": "Кибер-рука", "value": 0.00000001, "base_price": 0.000002, "price_mult": 1.6},
    {"name": "Третья рука", "value": 0.00000005, "base_price": 0.00001, "price_mult": 1.7},
    {"name": "Механический палец", "value": 0.0000001, "base_price": 0.00002, "price_mult": 1.7},
    {"name": "Силиконовый протез", "value": 0.0000005, "base_price": 0.0001, "price_mult": 1.7},
    {"name": "Квантовый тачпад", "value": 0.000001, "base_price": 0.0002, "price_mult": 1.7},
    {"name": "Нейро-интерфейс", "value": 0.000005, "base_price": 0.001, "price_mult": 1.7},
    {"name": "Плазменный кликер", "value": 0.00001, "base_price": 0.002, "price_mult": 1.8},
    {"name": "Нано-манипулятор", "value": 0.0005, "base_price": 0.1, "price_mult": 1.8},
    {"name": "Ядро сингулярности", "value": 0.004, "base_price": 0.8, "price_mult": 1.8},
    {"name": "Рука Бога", "value": 0.02, "base_price": 4, "price_mult": 1.9},
  ],
  "mining": [
    {"name": "Старая затычка", "value": 0.00000001, "base_price": 0.00001, "price_mult": 1.7},
    {"name": "Полка видеокарт", "value": 0.00000005, "base_price": 0.00005, "price_mult": 1.8},
    {"name": "Серверная стойка", "value": 0.0000001, "base_price": 0.0001, "price_mult": 1.8},
    {"name": "Домашняя ферма", "value": 0.000001, "base_price": 0.001, "price_mult": 1.8},
    {"name": "Промышленный майнер", "value": 0.00001, "base_price": 0.01, "price_mult": 1.8},
    {"name": "Дата-центр", "value": 0.0001, "base_price": 0.1, "price_mult": 1.9},
    {"name": "Квантовый компьютер", "value": 0.001, "base_price": 1, "price_mult": 1.9},
    {"name": "Суперкомпьютер", "value": 0.01, "base_price": 10, "price_mult": 1.9},
    {"name": "Орбитальная станция", "value": 0.1, "base_price": 100, "price_mult": 2},
    {"name": "Сфера Дайсона", "value": 1, "base_price": 1000, "price_mult": 2},
  ],
  "energy_bar": [
    {"id": "volume", "name": "Объём бака", "value": 500, "base_price": 1, "price_mult": 3, "desc": "+500 к макс. энергии"},
    {"id": "speed", "name": "Скорость зарядки", "value": 1, "base_price": 10, "price_mult": 3, "desc": "+1 к скорости восполнения"}
  ]
};

// ---- Состояние игры ----
let state = {
  balance: 0,
  energy: 500,
  // Храним количество купленных улучшений
  boughtClick: Array(UPGRADES.click.length).fill(0),
  boughtMining: Array(UPGRADES.mining.length).fill(0),
  boughtEnergyVolume: 0,
  boughtEnergySpeed: 0,
};

let currentShopTab = "click";
let regenAccumulator = 0;
let lastTickTime = Date.now();

// ---- DOM-элементы ----
const balanceEl = document.getElementById("balance-value");
const cpuButton = document.getElementById("cpu-button");
const energyValueEl = document.getElementById("energy-value");
const energyBarEl = document.getElementById("energy-bar-fill");
const perClickEl = document.getElementById("per-click-value");
const miningEl = document.getElementById("mining-value");

const tabClickBtn = document.getElementById("tab-click");
const tabShopBtn = document.getElementById("tab-shop");
const shopScreen = document.getElementById("shop-screen");
const mainSections = document.querySelectorAll(".balance-block, .energy-block, .cpu-zone");

const shopTabClick = document.getElementById("shop-tab-click");
const shopTabMining = document.getElementById("shop-tab-mining");
const shopTabEnergy = document.getElementById("shop-tab-energy");
const shopListContainer = document.getElementById("shop-list-container");

// =========================================================
// Утилиты и математика
// =========================================================

// Исправляет проблему с плавающей точкой (например, 0.0000019999 -> 0.000002)
function fixPrecision(num) {
  return Math.round(num * 1e8) / 1e8;
}

function formatBalance(value) {
  return fixPrecision(value).toFixed(8);
}

// Сила клика
function getClickReward() {
  let reward = 0.00000001;
  state.boughtClick.forEach((count, index) => {
    if (count > 0) reward += UPGRADES.click[index].value * count;
  });
  return fixPrecision(reward);
}

// Доход от майнинга
function getMiningReward() {
  let reward = 0;
  state.boughtMining.forEach((count, index) => {
    if (count > 0) reward += UPGRADES.mining[index].value * count;
  });
  return fixPrecision(reward);
}

// Максимальная энергия
function getMaxEnergy() {
  return 500 + (state.boughtEnergyVolume * UPGRADES.energy_bar[0].value);
}

// Количество энергии, которое восстанавливается за один тик (2 секунды)
function getRegenAmount() {
  const baseAmount = UPGRADES.energy_bar[1].value; // 1
  return baseAmount + state.boughtEnergySpeed; // 1 + купленные уровни
}

// Получение цены улучшения
function getUpgradePrice(type, index, count) {
  const item = UPGRADES[type][index];
  return fixPrecision(item.base_price * Math.pow(item.price_mult, count));
}

// =========================================================
// Отрисовка
// =========================================================

function renderBalance() {
  balanceEl.textContent = formatBalance(state.balance);
  perClickEl.textContent = formatBalance(getClickReward());
  miningEl.textContent = formatBalance(getMiningReward());
  
  if (!shopScreen.classList.contains("hidden")) renderShop();
}

function renderEnergy() {
  const maxEnergy = getMaxEnergy();
  const currentEnergy = Math.floor(state.energy);
  energyValueEl.textContent = `${currentEnergy} / ${maxEnergy}`;
  
  const percentage = (currentEnergy / maxEnergy) * 100;
  energyBarEl.style.width = `${percentage}%`;

  if (percentage < 20) energyBarEl.classList.add("low");
  else energyBarEl.classList.remove("low");
}

function renderShop() {
  shopListContainer.innerHTML = "";

  if (currentShopTab === "click") {
    renderCategory("click", state.boughtClick);
  } else if (currentShopTab === "mining") {
    renderCategory("mining", state.boughtMining);
  } else if (currentShopTab === "energy") {
    renderEnergyCategory();
  }
}

function renderCategory(type, boughtArray) {
  UPGRADES[type].forEach((item, index) => {
    const count = boughtArray[index];
    const price = getUpgradePrice(type, index, count);
    
    // ВАЖНО: Используем fixPrecision для сравнения, чтобы 0.000002 не было меньше 0.000002
    const canAfford = fixPrecision(state.balance) >= price;

    const el = document.createElement("div");
    el.className = "upgrade-item";
    if (!canAfford) el.classList.add("disabled");

    let desc = "";
    if (type === "click") {
      desc = `+${formatBalance(item.value)} BTC к клику`;
    } else {
      desc = `+${formatBalance(item.value)} BTC/сек`;
    }
    
    if (count > 0) {
      desc += ` (куплено: ${count})`;
    }

    el.innerHTML = `
      <div class="upgrade-info">
        <span class="upgrade-name">${item.name}</span>
        <span class="upgrade-desc">${desc}</span>
      </div>
      <div class="upgrade-price ${!canAfford ? 'cant-afford' : ''}">
        ${formatBalance(price)} BTC
      </div>
    `;

    if (canAfford) {
      el.onclick = () => buyUpgrade(type, index, price);
    }
    
    shopListContainer.appendChild(el);
  });
}

function renderEnergyCategory() {
  // 1. Объем бака
  const volCount = state.boughtEnergyVolume;
  const volPrice = getUpgradePrice("energy_bar", 0, volCount);
  const volCanAfford = fixPrecision(state.balance) >= volPrice;

  const volEl = document.createElement("div");
  volEl.className = "upgrade-item";
  if (!volCanAfford) volEl.classList.add("disabled");
  volEl.innerHTML = `
    <div class="upgrade-info">
      <span class="upgrade-name">${UPGRADES.energy_bar[0].name}</span>
      <span class="upgrade-desc">+500 к макс. энергии (куплено: ${volCount})</span>
    </div>
    <div class="upgrade-price ${!volCanAfford ? 'cant-afford' : ''}">
      ${formatBalance(volPrice)} BTC
    </div>
  `;
  if (volCanAfford) volEl.onclick = () => buyUpgrade("energy_bar", 0, volPrice);
  shopListContainer.appendChild(volEl);

  // 2. Скорость зарядки
  const spdCount = state.boughtEnergySpeed;
  const spdPrice = getUpgradePrice("energy_bar", 1, spdCount);
  const spdCanAfford = fixPrecision(state.balance) >= spdPrice;

  const spdEl = document.createElement("div");
  spdEl.className = "upgrade-item";
  if (!spdCanAfford) spdEl.classList.add("disabled");
  spdEl.innerHTML = `
    <div class="upgrade-info">
      <span class="upgrade-name">${UPGRADES.energy_bar[1].name}</span>
      <span class="upgrade-desc">+1 к скорости восполнения (куплено: ${spdCount})</span>
    </div>
    <div class="upgrade-price ${!spdCanAfford ? 'cant-afford' : ''}">
      ${formatBalance(spdPrice)} BTC
    </div>
  `;
  if (spdCanAfford) spdEl.onclick = () => buyUpgrade("energy_bar", 1, spdPrice);
  shopListContainer.appendChild(spdEl);
}

// =========================================================
// Логика
// =========================================================

function buyUpgrade(type, index, price) {
  // Дополнительная проверка с учетом точности
  if (fixPrecision(state.balance) < price) return;
  
  state.balance = fixPrecision(state.balance - price);

  if (type === "click") {
    state.boughtClick[index]++;
  } else if (type === "mining") {
    state.boughtMining[index]++;
  } else if (type === "energy_bar") {
    if (index === 0) {
      state.boughtEnergyVolume++;
      state.energy += UPGRADES.energy_bar[0].value; // Сразу добавляем купленную энергию
    } else {
      state.boughtEnergySpeed++;
    }
  }

  renderBalance();
  renderEnergy();
  renderShop();
  saveGame();
  
  if (window.Telegram?.WebApp?.HapticFeedback) {
    window.Telegram.WebApp.HapticFeedback.notificationOccurred("success");
  }
}

function handleClick(event) {
  if (state.energy < 1) {
    if (window.Telegram?.WebApp?.HapticFeedback) window.Telegram.WebApp.HapticFeedback.notificationOccurred("error");
    return;
  }

  state.energy -= 1;
  const reward = getClickReward();
  state.balance = fixPrecision(state.balance + reward);
  
  renderBalance();
  renderEnergy();
  saveGame();

  const rect = cpuButton.getBoundingClientRect();
  let x, y;
  if (event.touches && event.touches.length > 0) {
    x = event.touches[0].clientX;
    y = event.touches[0].clientY;
  } else {
    x = event.clientX ?? rect.left + rect.width / 2;
    y = event.clientY ?? rect.top + rect.height / 2;
  }
  
  const popup = document.createElement("div");
  popup.className = "click-popup";
  popup.textContent = "+" + formatBalance(reward);
  popup.style.left = x + "px";
  popup.style.top  = y + "px";
  document.body.appendChild(popup);
  setTimeout(() => popup.remove(), 800);

  if (window.Telegram?.WebApp?.HapticFeedback) window.Telegram.WebApp.HapticFeedback.impactOccurred("light");
}

// =========================================================
// Игровой цикл (исправленный майнинг)
// =========================================================

let lastMiningTime = Date.now();
let regenAccumulator = 0;

function updateMining() {
  const now = Date.now();
  const dtSec = (now - lastMiningTime) / 1000;
  if (dtSec <= 0) return false;

  const miningPerSec = getMiningReward();
  if (miningPerSec > 0) {
    state.balance = fixPrecision(state.balance + miningPerSec * dtSec);
  }
  lastMiningTime = now;
  return miningPerSec > 0;
}

function updateEnergy(dt) {
  const maxEnergy = getMaxEnergy();
  if (state.energy >= maxEnergy) {
    regenAccumulator = 0;
    return false;
  }

  const REGEN_INTERVAL = 2000;
  const regenAmount = getRegenAmount();

  regenAccumulator += dt;
  if (regenAccumulator >= REGEN_INTERVAL) {
    const ticks = Math.floor(regenAccumulator / REGEN_INTERVAL);
    state.energy = Math.min(maxEnergy, state.energy + regenAmount * ticks);
    regenAccumulator -= ticks * REGEN_INTERVAL;
    return true;
  }
  return false;
}

function gameTick() {
  const dt = 100; // условный шаг для энергии

  const miningChanged = updateMining();
  const energyChanged = updateEnergy(dt);

  if (miningChanged) renderBalance();
  if (energyChanged) renderEnergy();
}

// Для плавности на активном экране
function loop() {
  gameTick();
  requestAnimationFrame(loop);
}

// При возврате в приложение — сразу догоняем всё
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    lastMiningTime = Date.now();
    // Но сначала начислим всё, что накопилось за время отсутствия:
    // (у нас уже было начислено при сворачивании через beforeunload/save, но
    //  на всякий случай пересчитаем)
    gameTick();
    renderBalance();
    renderEnergy();
  } else {
    // При уходе — сохраняем всё, что успели
    saveGame();
  }
});

// =========================================================
// Сохранение / Загрузка
// =========================================================

function saveGame() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadGame() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      state = { ...state, ...parsed };
      
      // Восстанавливаем массивы (на случай, если UPGRADES обновились)
      if (!state.boughtClick || state.boughtClick.length !== UPGRADES.click.length) {
        state.boughtClick = Array(UPGRADES.click.length).fill(0);
      }
      if (!state.boughtMining || state.boughtMining.length !== UPGRADES.mining.length) {
        state.boughtMining = Array(UPGRADES.mining.length).fill(0);
      }
    } catch (e) { console.error("Ошибка загрузки", e); }
  }
}

// =========================================================
// Навигация
// =========================================================

function switchTab(tab) {
  if (tab === "click") {
    shopScreen.classList.add("hidden");
    mainSections.forEach(el => el.classList.remove("hidden"));
    tabClickBtn.classList.add("active");
    tabShopBtn.classList.remove("active");
  } else if (tab === "shop") {
    mainSections.forEach(el => el.classList.add("hidden"));
    shopScreen.classList.remove("hidden");
    tabShopBtn.classList.add("active");
    tabClickBtn.classList.remove("active");
    renderShop();
  }
}

function switchShopTab(tab) {
  currentShopTab = tab;
  shopTabClick.classList.remove("active");
  shopTabMining.classList.remove("active");
  shopTabEnergy.classList.remove("active");
  
  if (tab === "click") shopTabClick.classList.add("active");
  if (tab === "mining") shopTabMining.classList.add("active");
  if (tab === "energy") shopTabEnergy.classList.add("active");
  
  renderShop();
}

// =========================================================
// Инициализация
// =========================================================

function init() {
  if (window.Telegram?.WebApp) {
    window.Telegram.WebApp.ready();
    window.Telegram.WebApp.expand();
  }

  loadGame();
   lastMiningTime = Date.now();
  renderBalance();
  renderEnergy();

  // Запускаем цикл через requestAnimationFrame (плавнее и не засыпает)
  requestAnimationFrame(loop);

  // Дополнительный «страховочный» таймер раз в секунду
  setInterval(gameTick, 1000);

  cpuButton.addEventListener("click", handleClick);
  
  tabClickBtn.addEventListener("click", () => switchTab("click"));
  tabShopBtn.addEventListener("click", () => switchTab("shop"));

  shopTabClick.addEventListener("click", () => switchShopTab("click"));
  shopTabMining.addEventListener("click", () => switchShopTab("mining"));
  shopTabEnergy.addEventListener("click", () => switchShopTab("energy"));

  setInterval(saveGame, 5000);
  window.addEventListener("beforeunload", saveGame);
}

// Верхние вкладки → панель "В разработке"
const devPanel = document.getElementById("dev-panel");
document.querySelectorAll(".top-tab").forEach(btn => {
  btn.addEventListener("click", () => {
    devPanel.classList.remove("hidden");
    // Автоматически скрываем через 1.5 секунды
    setTimeout(() => devPanel.classList.add("hidden"), 1500);
  });
});

// Закрытие панели по клику на неё же
devPanel.addEventListener("click", () => devPanel.classList.add("hidden"));

// Кнопка "Назад" из магазина
const shopBackBtn = document.getElementById("shop-back");
shopBackBtn.addEventListener("click", () => switchTab("click"));

init();

// При возврате в приложение — догоняем майнинг
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    saveGame();
  } else {
    // Пока приложение было свёрнуто, время шло.
    // Начисляем всё, что накопилось:
    const miningPerSec = getMiningReward();
    if (miningPerSec > 0) {
      const now = Date.now();
      const dtSec = (now - lastMiningTime) / 1000;
      if (dtSec > 0) {
        state.balance = fixPrecision(state.balance + miningPerSec * dtSec);
        lastMiningTime = now;
        renderBalance();
      }
    }
  }
});

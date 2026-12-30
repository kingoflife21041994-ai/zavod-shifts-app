const tg = window.Telegram && window.Telegram.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
  if (typeof tg.setBackgroundColor === "function") tg.setBackgroundColor("#ffffff");
  if (typeof tg.setHeaderColor === "function") tg.setHeaderColor("#ffffff");
}

// 8-дневный цикл из твоего примера для 4-й смены (от 1 декабря 2026 — "Ночь"):
// 1 дек: Ночь, 2 дек: Ночь, 3 дек: Отсып, 4 дек: Выход,
// 5 дек: Выход, 6 дек: Утро, 7 дек: Утро, 8 дек: Выход
const CYCLE = [
  { key: "night",   label: "Ночь"  },
  { key: "night",   label: "Ночь"  },
  { key: "rest",    label: "Отсып" },
  { key: "off",     label: "Выход" },
  { key: "off",     label: "Выход" },
  { key: "morning", label: "Утро"  },
  { key: "morning", label: "Утро"  },
  { key: "off",     label: "Выход" }
];

// Базовая дата для 4-й смены: 1 декабря 2026 года (UTC, чтобы не мешали часовые пояса)
const BASE_UTC = Date.UTC(2026, 11, 1);

// Сдвиг по циклу для смен 1–4 (позже легко подправим под твои реальные смены)
const SHIFT_OFFSETS = {
  "1": 2,
  "2": 4,
  "3": 6,
  "4": 0
};

function getShiftInfo(date, shiftNumber) {
  const dayUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((dayUtc - BASE_UTC) / 86400000);
  const offset = SHIFT_OFFSETS[String(shiftNumber)] || 0;
  const idx = (((diffDays + offset) % CYCLE.length) + CYCLE.length) % CYCLE.length;
  return CYCLE[idx];
}

// --- Состояние ---
const SHIFT_KEY = "zavod_shift_number";
let currentShift = "4";

const now = new Date();
let viewYear = now.getFullYear();
let viewMonth = now.getMonth();
let selectedDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

// --- Элементы ---
const picker = document.getElementById("shift-picker");
const shiftBtn = document.getElementById("shift-btn");
const shiftBtnValue = document.getElementById("shift-btn-value");
const dropdown = document.getElementById("shift-dropdown");
const shiftOptions = Array.from(document.querySelectorAll(".shift-option"));

const monthTitle = document.getElementById("month-title");
const daysGrid = document.getElementById("days-grid");
const prevBtn = document.getElementById("prev-month");
const nextBtn = document.getElementById("next-month");

const selectedDateText = document.getElementById("selected-date-text");
const selectedShiftText = document.getElementById("selected-shift-text");
const selectedTypeText = document.getElementById("selected-type-text");

function normalizeShift(val) {
  const n = Number(val);
  return [1, 2, 3, 4].includes(n) ? String(n) : "4";
}

function setShift(val, save = true) {
  currentShift = normalizeShift(val);
  shiftBtnValue.textContent = currentShift;
  shiftOptions.forEach((opt) => {
    opt.classList.toggle("active", opt.dataset.shift === currentShift);
  });
  if (save) {
    try { localStorage.setItem(SHIFT_KEY, currentShift); } catch (_) {}
    if (tg && tg.CloudStorage) {
      tg.CloudStorage.setItem(SHIFT_KEY, currentShift, () => {});
    }
  }
  renderCalendar();
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function renderCalendar() {
  monthTitle.textContent = new Date(viewYear, viewMonth, 1).toLocaleDateString("ru-RU", {
    month: "long",
    year: "numeric"
  });

  const firstDay = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Пн = 0
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
  const totalCells = startOffset + daysInMonth <= 35 ? 35 : 42;

  daysGrid.innerHTML = "";

  for (let i = 0; i < totalCells; i++) {
    let cellDate;
    let isOtherMonth = false;

    if (i < startOffset) {
      cellDate = new Date(viewYear, viewMonth - 1, daysInPrevMonth - startOffset + i + 1);
      isOtherMonth = true;
    } else if (i >= startOffset + daysInMonth) {
      cellDate = new Date(viewYear, viewMonth + 1, i - (startOffset + daysInMonth) + 1);
      isOtherMonth = true;
    } else {
      cellDate = new Date(viewYear, viewMonth, i - startOffset + 1);
    }

    const info = getShiftInfo(cellDate, currentShift);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `day-cell type-${info.key}`;
    if (isOtherMonth) btn.classList.add("other-month");
    if (isSameDay(cellDate, now)) btn.classList.add("today");
    if (isSameDay(cellDate, selectedDate)) btn.classList.add("selected");

    btn.innerHTML = `
      <span class="day-num">${cellDate.getDate()}</span>
      <span class="day-pill">${info.label}</span>
    `;

    btn.addEventListener("click", () => {
      selectedDate = cellDate;
      viewYear = cellDate.getFullYear();
      viewMonth = cellDate.getMonth();
      renderCalendar();
    });

    daysGrid.appendChild(btn);
  }

  const selInfo = getShiftInfo(selectedDate, currentShift);
  selectedDateText.textContent = selectedDate.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long"
  });
  selectedShiftText.textContent = `Смена ${currentShift}`;
  selectedTypeText.textContent = selInfo.label;
}

// --- События ---
shiftBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  const open = !dropdown.classList.contains("open");
  dropdown.classList.toggle("open", open);
  shiftBtn.setAttribute("aria-expanded", String(open));
});

shiftOptions.forEach((opt) => {
  opt.addEventListener("click", (e) => {
    e.stopPropagation();
    setShift(opt.dataset.shift, true);
    dropdown.classList.remove("open");
    shiftBtn.setAttribute("aria-expanded", "false");
  });
});

document.addEventListener("click", (e) => {
  if (!picker.contains(e.target)) {
    dropdown.classList.remove("open");
    shiftBtn.setAttribute("aria-expanded", "false");
  }
});

prevBtn.addEventListener("click", () => {
  viewMonth -= 1;
  if (viewMonth < 0) {
    viewMonth = 11;
    viewYear -= 1;
  }
  renderCalendar();
});

nextBtn.addEventListener("click", () => {
  viewMonth += 1;
  if (viewMonth > 11) {
    viewMonth = 0;
    viewYear += 1;
  }
  renderCalendar();
});

// Загрузка сохранённой смены
const savedLocal = (() => {
  try { return localStorage.getItem(SHIFT_KEY); } catch (_) { return null; }
})();
setShift(savedLocal || "4", false);

if (tg && tg.CloudStorage) {
  tg.CloudStorage.getItem(SHIFT_KEY, (err, value) => {
    if (!err && value) setShift(value, false);
  });
}

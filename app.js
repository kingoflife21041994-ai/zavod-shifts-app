const tg = window.Telegram && window.Telegram.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
  if (typeof tg.disableVerticalSwipes === "function") tg.disableVerticalSwipes();
  if (typeof tg.setBackgroundColor === "function") tg.setBackgroundColor("#ffffff");
  if (typeof tg.setHeaderColor === "function") tg.setHeaderColor("#ffffff");
}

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

const BASE_UTC = Date.UTC(2026, 11, 1);
const SHIFT_OFFSETS = {
  "1": 2, // 5–6 янв 2027: Утро
  "2": 6, // 1–2 янв 2027: Утро
  "3": 4, // 3–4 янв 2027: Утро
  "4": 0  // эталон из декабрьского графика (1 дек 2026: Ночь)
};

const BY_HOLIDAYS = {
  "01-01": "Новый год",
  "01-02": "Новый год",
  "01-07": "Рождество Христово (православное)",
  "03-08": "День женщин",
  "05-01": "Праздник труда",
  "05-09": "День Победы",
  "07-03": "День Независимости Республики Беларусь",
  "11-07": "День Октябрьской революции",
  "12-25": "Рождество Христово (католическое)"
};

function getHolidayTitle(date) {
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return BY_HOLIDAYS[`${mm}-${dd}`] || null;
}

function createHolidaySvg(delayMs = 0) {
  return `
    <svg class="holiday-ring" viewBox="0 0 84 56" aria-hidden="true">
      <path
        style="animation-delay: ${delayMs}ms"
        d="M 44 5 C 66 4, 79 15, 78 29 C 77 44, 59 52, 39 51 C 17 50, 5 40, 6 26 C 7 13, 23 5, 48 6"
      />
    </svg>
  `;
}

function getShiftInfo(date, shiftNumber) {
  const dayUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((dayUtc - BASE_UTC) / 86400000);
  const offset = SHIFT_OFFSETS[String(shiftNumber)] ?? 0;
  const idx = (((diffDays + offset) % CYCLE.length) + CYCLE.length) % CYCLE.length;
  return CYCLE[idx];
}

const SHIFT_KEY = "zavod_shift_number";
let currentShift = "4";

const now = new Date();
const todayYear = now.getFullYear();
const todayMonth = now.getMonth();
const todayDay = now.getDate();

let viewYear = todayYear;
let viewMonth = todayMonth;

const picker = document.getElementById("shift-picker");
const shiftBtn = document.getElementById("shift-btn");
const shiftBtnValue = document.getElementById("shift-btn-value");
const dropdown = document.getElementById("shift-dropdown");
const shiftOptions = Array.from(document.querySelectorAll(".shift-option"));

const calendarCard = document.getElementById("calendar-card");
const monthTitle = document.getElementById("month-title");
const daysGrid = document.getElementById("days-grid");
const prevBtn = document.getElementById("prev-month");
const nextBtn = document.getElementById("next-month");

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

function isTodayDate(y, m, d) {
  return y === todayYear && m === todayMonth && d === todayDay;
}

function formatMonthTitle(year, month) {
  const raw = new Date(year, month, 1).toLocaleDateString("ru-RU", {
    month: "long",
    year: "numeric"
  });
  return raw.replace(/\s*г\.?$/i, "").trim();
}

function changeMonth(delta) {
  viewMonth += delta;
  if (viewMonth < 0) {
    viewMonth = 11;
    viewYear -= 1;
  } else if (viewMonth > 11) {
    viewMonth = 0;
    viewYear += 1;
  }
  renderCalendar();
}

function lockTodayHighlight() {
  daysGrid.querySelectorAll(".day-cell.selected").forEach((el) => {
    el.classList.remove("selected");
  });
  daysGrid.querySelectorAll(".day-cell").forEach((el) => {
    const isRealToday = el.dataset.today === "1";
    el.classList.toggle("today", isRealToday);
  });
}

function renderCalendar() {
  monthTitle.textContent = formatMonthTitle(viewYear, viewMonth);

  const firstDay = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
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

    const y = cellDate.getFullYear();
    const m = cellDate.getMonth();
    const d = cellDate.getDate();
    const isRealToday = isTodayDate(y, m, d);
    const holidayTitle = getHolidayTitle(cellDate);

    const info = getShiftInfo(cellDate, currentShift);
    const cell = document.createElement("div");
    cell.className = `day-cell type-${info.key}`;
    if (isOtherMonth) cell.classList.add("other-month");
    if (isRealToday) {
      cell.classList.add("today");
      cell.dataset.today = "1";
    }
    if (holidayTitle) {
      cell.classList.add("holiday");
      cell.title = holidayTitle;
    }

    const ringHtml = holidayTitle ? createHolidaySvg((i % 7) * 60) : "";

    cell.innerHTML = `
      <span class="day-num">${d}${ringHtml}</span>
      <span class="day-pill">${info.label}</span>
    `;

    daysGrid.appendChild(cell);
  }

  lockTodayHighlight();
}

// Блокируем любые попытки переставить рамку при клике по сетке
daysGrid.addEventListener("click", (e) => {
  e.preventDefault();
  e.stopPropagation();
  lockTodayHighlight();
});

// Запрет масштабирования щипком и двойным тапом
document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
document.addEventListener("gesturechange", (e) => e.preventDefault(), { passive: false });
document.addEventListener("gestureend", (e) => e.preventDefault(), { passive: false });

document.addEventListener(
  "touchmove",
  (e) => {
    if (e.touches && e.touches.length > 1) {
      e.preventDefault();
    }
  },
  { passive: false }
);

let lastTouchEnd = 0;
document.addEventListener(
  "touchend",
  (e) => {
    const nowMs = Date.now();
    if (nowMs - lastTouchEnd <= 300) {
      e.preventDefault();
    }
    lastTouchEnd = nowMs;
  },
  { passive: false }
);

let touchStartX = 0;
let touchStartY = 0;

calendarCard.addEventListener(
  "touchstart",
  (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  },
  { passive: true }
);

calendarCard.addEventListener(
  "touchend",
  (e) => {
    if (!e.changedTouches || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      changeMonth(dx < 0 ? 1 : -1);
    }
  },
  { passive: true }
);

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

prevBtn.addEventListener("click", () => changeMonth(-1));
nextBtn.addEventListener("click", () => changeMonth(1));

const savedLocal = (() => {
  try { return localStorage.getItem(SHIFT_KEY); } catch (_) { return null; }
})();
setShift(savedLocal || "4", false);

if (tg && tg.CloudStorage) {
  tg.CloudStorage.getItem(SHIFT_KEY, (err, value) => {
    if (!err && value) setShift(value, false);
  });
}

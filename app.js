(() => {
  // Если на защите нужно сократить челлендж — меняй TOTAL_DAYS.
  const TOTAL_DAYS = 19;
  const STORAGE_KEY = "tspk_challenge_completed_v1";

  const cardsGrid = document.getElementById("cardsGrid");
  const progressText = document.getElementById("progressText");
  const progressBar = document.getElementById("progressBar");
  const resetBtn = document.getElementById("resetBtn");
  const toastEl = document.getElementById("toast");

  const state = loadState();
  let zCounter = 10;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { completed: Array(TOTAL_DAYS + 1).fill(false) };
      const parsed = JSON.parse(raw);
      const completed = Array(TOTAL_DAYS + 1).fill(false);
      if (Array.isArray(parsed?.completed)) {
        for (let i = 1; i <= TOTAL_DAYS; i++) completed[i] = Boolean(parsed.completed[i]);
      }
      return { completed };
    } catch {
      return { completed: Array(TOTAL_DAYS + 1).fill(false) };
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function dayBackImage(dayIndex) {
    // В папке есть особенность: для 3 дня файл называется `flip_day3.png` (без дефиса).
    if (dayIndex === 3) return `./image/flip_day3.png`;
    return `./image/flip_day-${dayIndex}.png`;
  }

  function dayFrontImage(dayIndex) {
    return `./image/day-${dayIndex}.png`;
  }

  function isUnlocked(dayIndex) {
    if (dayIndex === 1) return true;
    return state.completed[dayIndex - 1] === true;
  }

  function completedCount() {
    let c = 0;
    for (let i = 1; i <= TOTAL_DAYS; i++) if (state.completed[i]) c++;
    return c;
  }

  function progressColor(done) {
    // Цвет сегмента зависит от количества открытых дней.
    if (done >= 1 && done <= 5) return "#2EE9A6"; // зеленый
    if (done >= 6 && done <= 10) return "#7C5CFF"; // фиолетовый
    if (done >= 11 && done <= 15) return "#FF9F43"; // оранжевый
    if (done === 16) return "#4CC9F0"; // голубой
    if (done >= 17 && done <= 19) return "#FF4D4D"; // красный
    return "rgba(255,255,255,.25)"; // до старта/ошибка состояния
  }

  function updateProgressUI() {
    const done = completedCount();
    progressText.textContent = `${done}/${TOTAL_DAYS}`;
    progressBar.style.width = `${(done / TOTAL_DAYS) * 100}%`;
    progressBar.style.background = progressColor(done);
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => toastEl.classList.remove("show"), 2000);
  }

  function makeCard(dayIndex) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "card";
    button.dataset.day = String(dayIndex);

    const badge = document.createElement("div");
    badge.className = "card__badge";
    badge.textContent = `День ${dayIndex}`;
    button.appendChild(badge);

    const lockedOverlay = document.createElement("div");
    lockedOverlay.className = "card__lockedOverlay";
    lockedOverlay.textContent = "Сначала открой предыдущий день";
    button.appendChild(lockedOverlay);

    const inner = document.createElement("div");
    inner.className = "card__inner";
    button.appendChild(inner);

    const front = document.createElement("div");
    front.className = "card__face card__face--front";

    const frontImg = document.createElement("img");
    frontImg.alt = `День ${dayIndex}`;
    frontImg.src = dayFrontImage(dayIndex);
    front.appendChild(frontImg);

    const back = document.createElement("div");
    back.className = "card__face card__face--back";

    const backImg = document.createElement("img");
    backImg.alt = `Подсказка для дня ${dayIndex}`;
    backImg.src = dayBackImage(dayIndex);
    back.appendChild(backImg);

    inner.appendChild(front);
    inner.appendChild(back);

    // Подстраиваем aspect-ratio под реальные размеры изображения.
    frontImg.addEventListener("load", () => {
      const w = frontImg.naturalWidth || 3;
      const h = frontImg.naturalHeight || 4;
      button.style.aspectRatio = `${w} / ${h}`;
    });

    const unlocked = isUnlocked(dayIndex);
    if (!unlocked) button.setAttribute("aria-disabled", "true");

    // По сохраненному прогрессу не показываем переворот автоматически — так честнее.
    if (unlocked && state.completed[dayIndex]) {
      // Даем пользователю возможность сразу видеть обратную сторону, но только если они еще не
      // “перевернули” ее в этой сессии. Поэтому по умолчанию не переворачиваем.
    }

    button.addEventListener("click", () => {
      const locked = button.getAttribute("aria-disabled") === "true";
      if (locked) {
        showToast("Этот день пока недоступен");
        return;
      }

      // Поднимаем карточку над остальными, чтобы при 3D flip она не уходила "за" соседей.
      button.style.zIndex = String(++zCounter);

      const wasFlipped = button.classList.contains("flipped");
      button.classList.toggle("flipped");

      // Засчитываем день, когда карточка впервые “уходит” на оборот.
      if (!wasFlipped && button.classList.contains("flipped")) {
        const d = Number(button.dataset.day);
        if (!state.completed[d]) {
          state.completed[d] = true;
          saveState();
          updateProgressUI();

          // Разблокируем следующий карточкой после небольшого ощущения “достижения”.
          const next = d + 1;
          if (next <= TOTAL_DAYS) {
            const nextBtn = cardsGrid.querySelector(`.card[data-day="${next}"]`);
            if (nextBtn) nextBtn.removeAttribute("aria-disabled");
          }
        }
      }
    });

    return button;
  }

  function unlockInitialCards() {
    for (let day = 1; day <= TOTAL_DAYS; day++) {
      const btn = cardsGrid.querySelector(`.card[data-day="${day}"]`);
      if (!btn) continue;
      if (!isUnlocked(day)) btn.setAttribute("aria-disabled", "true");
    }
  }

  function render() {
    cardsGrid.innerHTML = "";
    for (let day = 1; day <= TOTAL_DAYS; day++) {
      cardsGrid.appendChild(makeCard(day));
    }
    unlockInitialCards();
    updateProgressUI();
  }

  resetBtn.addEventListener("click", () => {
    state.completed = Array(TOTAL_DAYS + 1).fill(false);
    saveState();
    render();
    showToast("Прогресс сброшен");
  });

  render();
})();


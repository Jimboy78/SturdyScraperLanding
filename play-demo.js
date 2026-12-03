// Demo jugable de la portada: tienda ficticia + panel simulado. Reproduce los 4 pasos reales de la extensión
// (elemento repetido → campos → página siguiente → export) sin instalar nada. Todo corre acá; no hay red.
(() => {
  const root = document.querySelector("[data-play]");
  if (!root) return;

  const LANG = document.documentElement.lang === "en" ? "en" : "es";
  const T = {
    es: {
      hints: [
        "1. Hacé click en cualquier producto de la tienda.",
        "2. Ahora hacé click en el nombre y en el precio de un producto.",
        "3. Tocá “Página siguiente” para que siga sola.",
        "4. Listo: descargá tu CSV.",
      ],
      miss: "Hacé click justo sobre el nombre o el precio.",
      detected: (n) => `${n} productos detectados`,
      rows: (n, p) => `${n} filas · ${p} ${p === 1 ? "página" : "páginas"}`,
      cols: { name: "nombre", price: "precio" },
      file: "productos-demo.csv",
      soundOn: "Sonido activado",
      soundOff: "Activar sonido",
      done: "CSV descargado. Así funciona la extensión en un sitio real.",
      products: [
        ["Auriculares inalámbricos", 59], ["Teclado mecánico", 89], ["Monitor 27 pulgadas", 249], ["Mouse ergonómico", 35],
        ["Webcam HD", 45], ["Parlante portátil", 39], ["Hub USB-C", 29], ["Lámpara de escritorio", 24],
        ["Soporte para notebook", 32], ["Micrófono USB", 69], ["Cable HDMI 2 m", 9], ["Disco SSD 1 TB", 79],
        ["Silla de oficina", 189], ["Router Wi-Fi 6", 99], ["Tableta gráfica", 119], ["Cargador 65 W", 42],
      ],
    },
    en: {
      hints: [
        "1. Click any product in the store.",
        "2. Now click the name and the price of a product.",
        "3. Hit “Next page” and let it keep going.",
        "4. Done: download your CSV.",
      ],
      miss: "Click right on the name or the price.",
      detected: (n) => `${n} products detected`,
      rows: (n, p) => `${n} rows · ${p} ${p === 1 ? "page" : "pages"}`,
      cols: { name: "name", price: "price" },
      file: "products-demo.csv",
      soundOn: "Sound on",
      soundOff: "Turn on sound",
      done: "CSV downloaded. That's how the extension works on a real site.",
      products: [
        ["Wireless headphones", 59], ["Mechanical keyboard", 89], ["27-inch monitor", 249], ["Ergonomic mouse", 35],
        ["HD webcam", 45], ["Portable speaker", 39], ["USB-C hub", 29], ["Desk lamp", 24],
        ["Laptop stand", 32], ["USB microphone", 69], ["HDMI cable 2 m", 9], ["1 TB SSD", 79],
        ["Office chair", 189], ["Wi-Fi 6 router", 99], ["Drawing tablet", 119], ["65 W charger", 42],
      ],
    },
  }[LANG];

  const PER_PAGE = 8;
  const $ = (s) => root.querySelector(s);
  const grid = $("[data-play-grid]");
  const next = $("[data-play-next]");
  const hint = $("[data-play-hint]");
  const count = $("[data-play-count]");
  const thead = $("[data-play-table] thead");
  const tbody = $("[data-play-table] tbody");
  const exportBtn = $("[data-play-export]");
  const resetBtn = $("[data-play-reset]");
  const soundBtn = $("[data-play-sound]");
  const steps = Array.from(root.querySelectorAll("[data-play-steps] li"));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  let step = 0;
  let page = 1;
  let fields = [];
  let rows = [];

  // Sonido opcional: apagado por defecto y solo después de que la persona lo activa (los navegadores bloquean el
  // audio sin interacción, y sonar sin aviso molesta). Tonos sintetizados: nada que descargar.
  let audio = null;
  function blip(freq = 660, dur = 0.06, delay = 0) {
    if (!audio) return;
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.08, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  soundBtn.addEventListener("click", () => {
    if (audio) {
      audio.close();
      audio = null;
    } else {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      blip(880, 0.08);
    }
    soundBtn.setAttribute("aria-pressed", String(Boolean(audio)));
    soundBtn.textContent = audio ? `🔊 ${T.soundOn}` : `🔇 ${T.soundOff}`;
  });

  function money(n) {
    return LANG === "en" ? `$${n}` : `US$ ${n}`;
  }

  function renderPage() {
    const items = T.products.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    grid.replaceChildren(
      ...items.map(([name, price], i) => {
        const li = document.createElement("li");
        li.innerHTML =
          `<button type="button" class="play-card" style="--i:${i}">` +
          `<span class="play-thumb" aria-hidden="true"></span>` +
          `<span class="play-name" data-field="name">${name}</span>` +
          `<span class="play-price" data-field="price">${money(price)}</span>` +
          `<span class="play-stars" aria-hidden="true">★★★★☆</span></button>`;
        return li;
      }),
    );
    if (step >= 1) grid.classList.add("is-matched");
  }

  function setStep(n) {
    step = n;
    steps.forEach((li, i) => {
      li.classList.toggle("is-done", i < n);
      li.classList.toggle("is-current", i === n);
    });
    hint.textContent = T.hints[Math.min(n, 3)];
    hint.classList.remove("is-miss");
  }

  function renderTable() {
    thead.innerHTML = fields.length ? `<tr>${fields.map((f) => `<th>${T.cols[f]}</th>`).join("")}</tr>` : "";
    tbody.innerHTML = rows
      .map((r, i) => `<tr style="--i:${i % PER_PAGE}">${fields.map((f) => `<td>${f === "price" ? money(r[1]) : r[0]}</td>`).join("")}</tr>`)
      .join("");
    const wrap = tbody.closest(".play-table-wrap");
    if (wrap && !reduced.matches) wrap.scrollTo({ top: wrap.scrollHeight, behavior: "smooth" });
    else if (wrap) wrap.scrollTop = wrap.scrollHeight;
  }

  function currentRows() {
    return T.products.slice(0, page * PER_PAGE);
  }

  grid.addEventListener("click", (e) => {
    const card = e.target.closest(".play-card");
    if (!card) return;
    if (step === 0) {
      grid.classList.add("is-matched");
      count.textContent = T.detected(PER_PAGE);
      for (let i = 0; i < PER_PAGE; i++) blip(520 + i * 40, 0.05, i * 0.05);
      setStep(1);
      return;
    }
    if (step === 1) {
      const f = e.target.closest("[data-field]")?.dataset.field;
      if (!f) {
        hint.textContent = T.miss;
        hint.classList.remove("is-miss");
        void hint.offsetWidth; // reinicia la animación
        hint.classList.add("is-miss");
        blip(220, 0.1);
        return;
      }
      if (!fields.includes(f)) {
        fields.push(f);
        fields.sort((a, b) => (a === "name" ? -1 : b === "name" ? 1 : 0));
        grid.classList.add(`has-${f}`);
        rows = currentRows();
        renderTable();
        count.textContent = T.rows(rows.length, page);
        blip(f === "name" ? 740 : 880, 0.07);
      }
      if (fields.length === 2) {
        next.disabled = false;
        next.classList.add("is-ready");
        setStep(2);
      }
      return;
    }
  });

  next.addEventListener("click", () => {
    if (step !== 2) return;
    page = 2;
    next.disabled = true;
    next.classList.remove("is-ready");
    const swap = () => {
      renderPage();
      rows = currentRows();
      renderTable();
      count.textContent = T.rows(rows.length, page);
      for (let i = 0; i < PER_PAGE; i++) blip(600 + i * 30, 0.04, i * 0.04);
      exportBtn.hidden = false;
      setStep(3);
      // la tarjeta que tenía el foco ya no existe: el teclado sigue en el próximo paso, sin mover la pantalla
      exportBtn.focus({ preventScroll: true });
    };
    // la grilla cambia de página con una transición de vista donde existe; si no, cambio directo
    if (document.startViewTransition && !reduced.matches) document.startViewTransition(swap);
    else swap();
  });

  exportBtn.addEventListener("click", () => {
    // mismo formato que el export real: encabezado + filas, comillas solo si hacen falta
    const esc = (v) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const csv = [fields.map((f) => T.cols[f]), ...rows.map((r) => fields.map((f) => (f === "price" ? String(r[1]) : r[0])))]
      .map((line) => line.map(esc).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv + "\r\n"], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: T.file });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    hint.textContent = T.done;
    steps.forEach((li) => li.classList.add("is-done"));
    resetBtn.hidden = false;
    blip(660, 0.08);
    blip(990, 0.12, 0.09);
  });

  resetBtn.addEventListener("click", () => {
    page = 1;
    fields = [];
    rows = [];
    grid.className = "play-grid";
    next.disabled = true;
    exportBtn.hidden = true;
    resetBtn.hidden = true;
    count.textContent = "";
    renderTable();
    renderPage();
    setStep(0);
  });

  renderPage();
  setStep(0);
})();

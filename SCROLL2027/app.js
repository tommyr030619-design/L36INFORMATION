(() => {
  const SHEET_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTJUYJS2auF2NFhZt6lXQMGpbPsbyFjxvV5eZqg4UCbrgidith_9G4DpFBmXCcLDTiLrNUnonGmpQJl/pub?gid=0&single=true&output=csv";
  const INPUT_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTJUYJS2auF2NFhZt6lXQMGpbPsbyFjxvV5eZqg4UCbrgidith_9G4DpFBmXCcLDTiLrNUnonGmpQJl/pub?gid=1506707524&single=true&output=csv";
  const ASSETS_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTJUYJS2auF2NFhZt6lXQMGpbPsbyFjxvV5eZqg4UCbrgidith_9G4DpFBmXCcLDTiLrNUnonGmpQJl/pub?gid=1764996114&single=true&output=csv";
  const FORTUNE_JSON_URL = "./fortune.json";

  const SCROLL_CACHE_KEY = "l36_scroll2027_normal_v1";
  const PANEL_DATA_KEY = "L36_PANEL_DATA_V1";
  const SCROLL_BC_NAME = "l36_scroll2027_sync_v1";
  const PANEL_OVERRIDE_MS = 60000;

  const BAND_COLORS = {
    blue: "#1456c8",
    yellow: "#f5b800",
    red: "#c91e28"
  };

  const NO_WARNING_EXACT =
    "現在，聖和の位置する仙台市東部に警報・注意報は発表されていません。";
  const NO_WARNING_WITH_TITLE_EXACT =
    "現在，聖和の位置する仙台市東部に気象警報・注意報は発表されていません。";

  const ZODIAC_DATA = [
    { sign: "おひつじ座" },
    { sign: "おうし座" },
    { sign: "ふたご座" },
    { sign: "かに座" },
    { sign: "しし座" },
    { sign: "おとめ座" },
    { sign: "てんびん座" },
    { sign: "さそり座" },
    { sign: "いて座" },
    { sign: "やぎ座" },
    { sign: "みずがめ座" },
    { sign: "うお座" }
  ];

  const FORTUNE_MSG_POOL = [
    "勢いよく動くほど吉。最初の決断を信じて。",
    "マイペースが一番。丁寧な確認がミスを防ぐ。",
    "雑談の中にヒントあり。メモを残しておこう。",
    "身近な人との連携がスムーズ。声かけを大切に。",
    "注目が集まる日。堂々とした姿勢で臨もう。",
    "段取り力が光る日。机やカバンを整えると◎。",
    "バランス感覚が好調。迷ったら中間案を。",
    "集中力が持続。ひとつのことに絞ると成果大。",
    "新しい視点が吉。普段と違うルートも試してみて。",
    "コツコツ積み上げが実を結ぶ。着実に前へ。",
    "ひらめきが冴える日。アイデアを形にしてみよう。",
    "感受性が豊か。休憩を挟むと調子が戻る。"
  ];

  const FORTUNE_ITEM_POOL = [
    "赤いペン",
    "温かいお茶",
    "付箋",
    "ハンカチ",
    "腕時計",
    "クリアファイル",
    "ミントタブレット",
    "黒ボールペン",
    "イヤホン",
    "手帳",
    "蛍光ペン",
    "リップクリーム",
    "青色ノート",
    "パスケース",
    "飴",
    "ミニタオル",
    "定規",
    "ワイヤレス充電器"
  ];

  const DOW = ["日", "月", "火", "水", "木", "金", "土"];
  const FIXED_HOLIDAYS = new Set([
    "01-01",
    "02-11",
    "02-23",
    "04-29",
    "05-03",
    "05-04",
    "05-05",
    "08-11",
    "11-03",
    "11-23"
  ]);

  const TAB_COUNT = 5;
  const SCROLL_SPEED = 115;
  const MONITOR_INTERVAL_MS = 3000;
  const CLOCK_INTERVAL_MS = 250;

  let assetMap = new Map();
  let weatherNameList = [];
  let trainStatusStyles = new Map();

  let cycleItems = [];
  let pendingNormalItems = null;
  let lastEmergencySig = "";
  let lastNormalSig = "";
  let inEmergencyMode = false;
  let isFetching = false;
  let panelOverrideUntil = 0;

  let tabSlots = Array(TAB_COUNT).fill("");
  let activeSlot = 0;
  let currentIndex = 0;
  let currentStream = null;
  let transitioning = false;
  let lastFrameMs = 0;

  let manualColorOverride = "auto";
  let autoSeverity = "normal";
  let fortuneIndex = 0;
  let remoteFortuneRanking = null;

  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (m) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;"
        }[m])
    );
  const normSlot = (s) =>
    String(s || "")
      .replace(/（/g, "(")
      .replace(/）/g, ")")
      .replace(/~/g, "～")
      .replace(/〜/g, "～")
      .replace(/:/g, "：")
      .replace(/\s+/g, "")
      .trim();
  const normAssetKey = (s) =>
    String(s ?? "")
      .trim()
      .toLowerCase()
      .replace(/\.(png|pmg|jpe?g|webp|gif|svg)$/i, "")
      .replace(/[・\s ]+/g, "");
  const normWarningPhrase = (s) =>
    String(s || "")
      .replace(/[，,]/g, "，")
      .replace(/\s+/g, "")
      .trim();
  const getSlotKey = (now = new Date()) =>
    `(${DOW[now.getDay()]})${
      now.getHours() >= 12 ? "12:00～23:59" : "00:00～11:59"
    }`;
  const getTodayJstKey = () => {
    const now = new Date();
    const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    return jst.toISOString().slice(0, 10);
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const isEmptyNotice = (text) => {
    const t = String(text || "").trim();
    return (
      !t ||
      /^(?:[-―ー–]|情報はありません|該当なし|発表なし|緊急・臨時情報はありません)$/.test(
        t
      )
    );
  };
  const bustUrl = (url) =>
    `${url}${url.includes("?") ? "&" : "?"}_t=${Date.now()}&_r=${Math.random()
      .toString(36)
      .slice(2, 7)}`;

  function nthWeekdayOfMonth(year, month, weekday, nth) {
    const firstDow = new Date(year, month - 1, 1).getDay();
    return 1 + ((weekday - firstDow + 7) % 7) + (nth - 1) * 7;
  }
  function equinoxDay(year, isAutumn) {
    const base = isAutumn ? 23.2488 : 20.8431;
    return Math.floor(
      base + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4)
    );
  }
  function buildHolidaySet(year) {
    const set = new Set([...FIXED_HOLIDAYS]);
    const p = (m, d) =>
      `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    set.add(p(1, nthWeekdayOfMonth(year, 1, 1, 2)));
    set.add(p(3, equinoxDay(year, false)));
    set.add(p(7, nthWeekdayOfMonth(year, 7, 1, 3)));
    set.add(p(9, nthWeekdayOfMonth(year, 9, 1, 3)));
    set.add(p(9, equinoxDay(year, true)));
    set.add(p(10, nthWeekdayOfMonth(year, 10, 1, 2)));
    return set;
  }

  function renderCalendar() {
    const now = new Date();
    const year = now.getFullYear(),
      month = now.getMonth() + 1,
      today = now.getDate();
    const titleEl = document.getElementById("cal-month-label");
    const badgeEl = document.getElementById("cal-today-label");
    const gridEl = document.getElementById("calendar-grid");
    if (!gridEl) return;
    if (titleEl) titleEl.textContent = `${year}年${month}月`;
    if (badgeEl) badgeEl.textContent = `今日 ${today}日`;

    const firstDow = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const holidays = buildHolidaySet(year);
    const cells = [];
    for (let i = 0; i < firstDow; i++)
      cells.push(`<div class="cal-day is-empty" aria-hidden="true"></div>`);
    for (let d = 1; d <= daysInMonth; d++) {
      const dow = (firstDow + d - 1) % 7;
      const key = `${String(month).padStart(2, "0")}-${String(d).padStart(
        2,
        "0"
      )}`;
      const cls = [
        "cal-day",
        dow === 0 ? "is-sun" : "",
        dow === 6 ? "is-sat" : "",
        holidays.has(key) ? "is-holiday" : "",
        d === today ? "is-today" : ""
      ]
        .filter(Boolean)
        .join(" ");
      cells.push(`<div class="${cls}">${d}</div>`);
    }
    gridEl.innerHTML = cells.join("");
  }

  function syncDebugMode() {
    const wrap = document.getElementById("page-wrap");
    if (!wrap) return;
    const params = new URLSearchParams(location.search);
    const isDebug =
      params.get("debug") === "0" || params.get("debug") === "false"
        ? false
        : params.get("debug") === "1" ||
          params.get("debug") === "true" ||
          wrap.dataset.debug === "on";
    wrap.dataset.debug = isDebug ? "on" : "off";
  }

  function syncUrlOptions() {
    const params = new URLSearchParams(location.search);
    const root = document.getElementById("d-root");
    const colorCtrl = document.getElementById("color-controls");
    if (root && params.get("chroma") === "1") root.dataset.chroma = "on";
    if (colorCtrl && params.get("controls") === "0") {
      colorCtrl.style.display = "none";
    }
  }

  function fitStages() {
    const wrap = document.getElementById("stage-fit");
    const root = document.getElementById("d-root");
    if (wrap && root) {
      root.style.transform = `scale(${Math.min(
        wrap.clientWidth / 1920,
        wrap.clientHeight / 1080
      )})`;
    }
    const mainViewport = document.querySelector(".main-viewport");
    const mainStage = document.getElementById("main-stage-1080");
    if (mainViewport && mainStage) {
      mainStage.style.transform = `scale(${Math.min(
        mainViewport.clientWidth / 1920,
        mainViewport.clientHeight / 1080
      )})`;
    }
  }

  function applyEmblemBySeverity() {
    const emblemEl = document.getElementById("header-emblem");
    const root = document.getElementById("d-root");
    if (!emblemEl || !root || !assetMap.size) return;
    const severity = root.dataset.severity || "normal";
    const keys =
      severity === "advisory"
        ? [
            "校章・黒",
            "校章黒",
            "校章(黒)",
            "emblem-black",
            "emblem_black",
            "校章"
          ]
        : [
            "校章・白",
            "校章白",
            "校章(白)",
            "emblem-white",
            "emblem_white",
            "校章"
          ];
    const emblemUrl = resolveAssetUrl(keys);
    if (emblemUrl && emblemEl.src !== emblemUrl) emblemEl.src = emblemUrl;
  }

  function applySeverityColor() {
    const root = document.getElementById("d-root");
    if (!root) return;
    root.dataset.severity =
      manualColorOverride === "auto" ? autoSeverity : manualColorOverride;
    applyEmblemBySeverity();
  }

  function initColorButtons() {
    const wrap = document.getElementById("color-controls");
    if (!wrap) return;
    wrap.addEventListener("click", (ev) => {
      const btn = ev.target.closest(".color-btn");
      if (!btn) return;
      manualColorOverride = btn.dataset.color || "auto";
      wrap
        .querySelectorAll(".color-btn")
        .forEach((b) => b.classList.toggle("is-selected", b === btn));
      applySeverityColor();
    });
  }

  async function fetchFortuneJson() {
    try {
      const res = await fetch(bustUrl(FORTUNE_JSON_URL), { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!Array.isArray(data?.ranking) || data.ranking.length !== 12) return;
      if (data.date && data.date !== getTodayJstKey()) return;

      remoteFortuneRanking = [...data.ranking]
        .map((r, i) => ({
          rank: Number(r.rank) || i + 1,
          sign: String(r.sign || ZODIAC_DATA[i]?.sign || "").trim(),
          msg: String(r.msg || "").trim(),
          item: String(r.item || "").trim()
        }))
        .sort((a, b) => a.rank - b.rank);
      fortuneIndex = 0;
      renderFortune();
    } catch {}
  }

  function getDailyRanking() {
    const now = new Date();
    const seed =
      now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    return ZODIAC_DATA.map((item, idx) => ({
      ...item,
      msg: FORTUNE_MSG_POOL[(seed + idx * 5) % FORTUNE_MSG_POOL.length],
      item: FORTUNE_ITEM_POOL[(seed * 3 + idx * 7) % FORTUNE_ITEM_POOL.length],
      score: ((seed * 1103515245 + (idx + 1) * 12345) >>> 0) % 10000
    }))
      .sort((a, b) => b.score - a.score)
      .map((entry, i) => ({ ...entry, rank: i + 1 }));
  }

  function renderFortune() {
    const ranking = remoteFortuneRanking || getDailyRanking();
    const activeIdx = fortuneIndex % ranking.length;
    const cur = ranking[activeIdx];
    const rankEl = document.getElementById("fortune-rank");
    const signEl = document.getElementById("fortune-sign");
    const msgEl = document.getElementById("fortune-msg");
    const itemEl = document.getElementById("fortune-item");
    const listEl = document.getElementById("fortune-ranking");
    if (rankEl) rankEl.textContent = `${cur.rank}位`;
    if (signEl) signEl.textContent = cur.sign;
    if (msgEl) msgEl.textContent = cur.msg;
    if (itemEl) itemEl.textContent = `ラッキー：${cur.item}`;
    if (listEl) {
      listEl.innerHTML = ranking
        .map(
          (z, idx) =>
            `<li class="fortune-rank-row${
              idx === activeIdx ? " is-active" : ""
            }"><span class="rank-num">${
              z.rank
            }位</span><span class="rank-sign">${esc(z.sign)}</span></li>`
        )
        .join("");
    }
  }

  function combineSeverity(...levels) {
    if (levels.includes("emergency")) return "emergency";
    if (levels.includes("advisory")) return "advisory";
    return "normal";
  }

  function extractWarningKinds(text) {
    const s = String(text || "");
    if (!s || /発表されていません|すべて解除/.test(s)) return [];
    const activePart = s.includes("なお、")
      ? s.split("なお、").slice(1).join(" ")
      : s;
    const matches = [
      ...activePart.matchAll(
        /[^\s、。・／「」『』【】]+?(?:特別警報|危険警報|警報|注意報)/g
      )
    ];
    return matches.map((m) => m[0].trim()).filter(Boolean);
  }

  function judgeWeatherWarningRule(textOrList) {
    const kinds = Array.isArray(textOrList)
      ? textOrList.flatMap(extractWarningKinds)
      : extractWarningKinds(textOrList);
    if (!kinds.length) return "normal";

    const counts = { advisory: 0, warning: 0, danger: 0, special: 0 };
    for (const k of kinds) {
      if (k.includes("特別警報")) counts.special += 1;
      else if (k.includes("危険警報")) counts.danger += 1;
      else if (k.includes("警報")) counts.warning += 1;
      else if (k.includes("注意報")) counts.advisory += 1;
    }

    if (
      counts.special > 0 ||
      counts.danger > 0 ||
      counts.warning > 0 ||
      counts.advisory >= 3 ||
      counts.warning >= 3 ||
      counts.danger >= 3 ||
      counts.special >= 3
    ) {
      return "emergency";
    }
    if (counts.advisory > 0) return "advisory";
    return "normal";
  }

  function judgeRailRule(textOrRows) {
    if (Array.isArray(textOrRows)) {
      const active = textOrRows.filter((r) => {
        const st = String(r?.status || "").trim();
        return st && !/平常|通常|定刻|解除/.test(st);
      });
      if (active.length >= 3) return "emergency";
      if (active.length >= 1) return "advisory";
      return "normal";
    }

    const s = String(textOrRows || "");
    if (!s || /通常どおりに運行しています/.test(s)) return "normal";
    const sentenceCount = (s.match(/となっています。/g) || []).length;
    if (sentenceCount >= 3) return "emergency";
    if (sentenceCount >= 1 || /遅延|運休|見合わせ|一部運休|乱れ/.test(s)) {
      return "advisory";
    }
    return "normal";
  }

  function judgeSeismicRule(input) {
    const s = String(input || "");
    if (!s) return "normal";

    if (/大津波警報|津波警報/.test(s)) return "emergency";
    if (/津波注意報/.test(s)) return "advisory";

    const mMatch = s.match(
      /マグニチュード[^\d]*(\d+(?:\.\d+)?)|M(\d+(?:\.\d+)?)/i
    );
    const mag = mMatch ? Number(mMatch[1] || mMatch[2]) : NaN;
    if (!Number.isNaN(mag) && mag >= 7.0) return "emergency";

    let maxLevel = "normal";
    const bump = (lvl) => {
      if (lvl === "emergency") maxLevel = "emergency";
      else if (lvl === "advisory" && maxLevel !== "emergency")
        maxLevel = "advisory";
    };

    if (/震度[6７]弱|震度[6７]強|震度7|最大震度[6７]/.test(s))
      bump("emergency");
    else if (/震度[4５]弱|震度[4５]強|震度5|最大震度[4５]/.test(s))
      bump("advisory");

    if (!Number.isNaN(mag) && mag >= 4.0 && maxLevel === "normal")
      bump("advisory");

    return maxLevel;
  }

  function applySeismicDecay(
    severity,
    { maxIntensityRank = 0, elapsedDays = 0, tsunamiAllCleared = false } = {}
  ) {
    if (tsunamiAllCleared) return "normal";
    if (severity === "emergency" && maxIntensityRank >= 9 && elapsedDays >= 7)
      return "advisory";
    if (severity === "advisory" && maxIntensityRank >= 8 && elapsedDays >= 4)
      return "normal";
    return severity;
  }

  function judgeSingleWarningName(name) {
    return judgeWeatherWarningRule(name);
  }

  function judgeEmergencySeverity(text) {
    return combineSeverity(judgeSeismicRule(text), judgeRailRule(text));
  }

  function judgePanelSeverity(panelData) {
    if (!panelData || typeof panelData !== "object") return "normal";
    const warnTexts = (panelData.warnings || [])
      .filter((w) => w?.kind && w.status !== "解除")
      .map((w) => `${w.area || ""} ${w.kind}`);
    const warnSev = judgeWeatherWarningRule(warnTexts);
    const railSev = judgeRailRule(panelData.rail || []);
    const urgentSev = judgeSeismicRule(
      (panelData.urgent || [])
        .map((u) => `${u.title || ""} ${u.content || ""}`)
        .join(" ")
    );
    return combineSeverity(warnSev, railSev, urgentSev);
  }

  function initTicks() {
    const g = document.getElementById("clock-ticks");
    if (!g) return;
    const lines = [];
    for (let i = 0; i < 60; i++) {
      const rad = (i * 6 * Math.PI) / 180;
      const major = i % 5 === 0;
      const r1 = major ? 22 : 25.5;
      lines.push(
        `<line x1="${32 + r1 * Math.sin(rad)}" y1="${
          32 - r1 * Math.cos(rad)
        }" x2="${32 + 28 * Math.sin(rad)}" y2="${
          32 - 28 * Math.cos(rad)
        }" class="clock-tick ${major ? "major" : ""}" />`
      );
    }
    g.innerHTML = lines.join("");
  }

  function updateClocks() {
    const now = new Date();
    const p = (n) => String(n).padStart(2, "0");
    const dateEl = document.getElementById("d-date");
    const digEl = document.getElementById("d-digital");
    if (dateEl)
      dateEl.textContent = `${now.getMonth() + 1}/${now.getDate()}(${
        DOW[now.getDay()]
      })`;
    if (digEl)
      digEl.textContent = `${p(now.getHours())}:${p(now.getMinutes())}:${p(
        now.getSeconds()
      )}`;

    const s = now.getSeconds();
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;
    const rot = (id, deg) => {
      const n = document.getElementById(id);
      if (n) n.setAttribute("transform", `rotate(${deg} 32 32)`);
    };
    rot("hand-sec", s * 6);
    rot("hand-min", m * 6);
    rot("hand-hour", h * 30);
  }

  function parseCsv(csv) {
    const rows = [];
    let row = [],
      cell = "",
      q = false;
    for (let i = 0; i < csv.length; i++) {
      const c = csv[i],
        n = csv[i + 1];
      if (q) {
        if (c === '"' && n === '"') {
          cell += '"';
          i++;
        } else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ",") {
        row.push(cell);
        cell = "";
      } else if (c === "\r" && n === "\n") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
        i++;
      } else if (c === "\n" || c === "\r") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else cell += c;
    }
    if (cell !== "" || row.length) {
      row.push(cell);
      rows.push(row);
    }
    return rows;
  }

  function expandWeatherVariants(name) {
    const s = String(name || "").trim();
    const set = new Set([s]);
    if (s.includes("曇り")) set.add(s.replace(/曇り/g, "くもり"));
    if (s.includes("くもり")) set.add(s.replace(/くもり/g, "曇り"));
    if (s.includes("時々")) set.add(s.replace(/時々/g, "のち"));
    if (s.includes("のち")) set.add(s.replace(/のち/g, "時々"));
    if (s.startsWith("晴れ時々")) set.add(s.replace(/^晴れ時々/, "晴時々"));
    if (s.startsWith("くもり時々")) set.add(s.replace(/^くもり時々/, "曇時々"));
    return [...set].filter(Boolean);
  }

  function resolveAssetUrl(keys) {
    for (const k of keys) {
      for (const v of expandWeatherVariants(k)) {
        const nk = normAssetKey(v);
        if (nk && assetMap.has(nk)) return assetMap.get(nk);
      }
    }
    for (const k of keys) {
      const nk = normAssetKey(k);
      if (!nk || nk.length < 2) continue;
      for (const [mapKey, url] of assetMap.entries()) {
        if (mapKey.includes(nk) || nk.includes(mapKey)) return url;
      }
    }
    return "";
  }

  async function updateAssets() {
    try {
      const res = await fetch(bustUrl(ASSETS_CSV_URL), { cache: "no-store" });
      if (!res.ok) return;
      const rows = parseCsv(await res.text());
      const map = new Map();
      const nameSet = new Set([
        "晴れ",
        "快晴",
        "くもり",
        "曇り",
        "雨",
        "小雨",
        "大雨",
        "雪",
        "大雪",
        "雷雨",
        "晴れ時々くもり",
        "晴れ時々曇り",
        "晴時々曇",
        "くもり時々晴れ",
        "曇り時々晴れ",
        "曇時々晴",
        "晴れのち雨",
        "晴れ時々雨"
      ]);
      for (const r of rows) {
        const url = (r[1] || "").trim();
        if (!/^https?:\/\//i.test(url)) continue;
        const rawJa = (r[0] || "").trim();
        const kJa = normAssetKey(rawJa);
        const kEn = normAssetKey(r[2]);
        if (kJa) {
          map.set(kJa, url);
          if (rawJa.length >= 1 && !/校章|emblem/i.test(rawJa)) {
            expandWeatherVariants(rawJa).forEach((v) => nameSet.add(v));
          }
        }
        if (kEn) map.set(kEn, url);
      }
      if (map.size) {
        assetMap = map;
        weatherNameList = [...nameSet].sort((a, b) => b.length - a.length);
        applyEmblemBySeverity();
      }
    } catch {}
  }

  function replacePngTokensWithIcons(rawText) {
    const text = String(rawText ?? "");

    let out = text.replace(
      /(["“”])([^"“”\r\n]+?\.(?:png|pmg|jpe?g|webp|gif|svg))\1/gi,
      (_full, _quote, fileName) => {
        const trimmed = String(fileName || "").trim();
        const baseName = trimmed.replace(
          /\.(?:png|pmg|jpe?g|webp|gif|svg)$/i,
          ""
        );
        const url = resolveAssetUrl([trimmed, baseName]);
        if (!url) return trimmed;
        return `<img src="${esc(url)}" alt="${esc(
          baseName
        )}" class="scroll-wx-icon" referrerpolicy="no-referrer" />`;
      }
    );

    out = out.replace(
      /(^|[^\w./-])([^\s"“”「」『』【】［］\[\]／/・、,]+)\.(png|pmg|jpe?g|webp|gif|svg)(?=$|[^\w./-])/gi,
      (full, prefix, baseName, ext) => {
        if (full.includes("<img ")) return full;
        const url = resolveAssetUrl([`${baseName}.${ext}`, baseName]);
        if (!url) return `${prefix}${baseName}`;
        return `${prefix}<img src="${esc(url)}" alt="${esc(
          baseName
        )}" class="scroll-wx-icon" referrerpolicy="no-referrer" />`;
      }
    );

    return out;
  }

  function stripQuotesAroundIcons(html) {
    return String(html ?? "")
      .replace(/["“”]\s*(<img\b[^>]*>)\s*["“”]/g, "$1")
      .replace(/(<img\b[^>]*>)\s*["“”]/g, "$1")
      .replace(/["“”]\s*(<img\b[^>]*>)/g, "$1")
      .replace(/["“”]{2}/g, "");
  }

  function escapeOutsideImgs(html) {
    return String(html ?? "")
      .split(/(<img\b[^>]*>)/g)
      .map((part) => (/^<img\b[^>]*>$/i.test(part) ? part : esc(part)))
      .join("");
  }

  function highlightTemperatures(html) {
    return html
      .replace(
        /(最高気温[^0-9\-+]*?)([+-]?\d+(?:\.\d+)?(?:℃|°C|度)?)/g,
        '$1<span class="temp-hi">$2</span>'
      )
      .replace(
        /(最低気温[^0-9\-+]*?)([+-]?\d+(?:\.\d+)?(?:℃|°C|度)?)/g,
        '$1<span class="temp-lo">$2</span>'
      );
  }

  function replaceWeatherIconInContent(title, rawText) {
    const escapedNames = weatherNameList.map((n) =>
      n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    );
    const isDayWeather = /^(きょう|今日)の天気$|^あすの天気$|^明日の天気$/.test(
      title
    );
    const isSlotOrWeekly = /放課後の天気|週間天気|曜日|時間帯/.test(title);

    let html = replacePngTokensWithIcons(rawText);
    if (escapedNames.length && !html.includes("<img ")) {
      if (isSlotOrWeekly) {
        const m = rawText.match(
          new RegExp(
            `(【[^】]+】\\s*)(["“”「」『』［］【】\\[])(${escapedNames.join(
              "|"
            )})(["“”「」『』［］【】\\]])`,
            "u"
          )
        );
        if (m && m.index !== undefined) {
          const iconUrl = resolveAssetUrl([m[3]]);
          if (iconUrl) {
            const before = rawText.slice(0, m.index);
            const after = replacePngTokensWithIcons(
              rawText.slice(m.index + m[0].length)
            );
            html = `${before}${m[1]}<img src="${esc(iconUrl)}" alt="${esc(
              m[3]
            )}" class="scroll-wx-icon" referrerpolicy="no-referrer" />${after}`;
          }
        }
      } else if (isDayWeather) {
        const m = rawText.match(
          new RegExp(
            `(["“”「」『』［］【】\\[])?(${escapedNames.join(
              "|"
            )})(["“”「」『』［］【】\\]])?`,
            "u"
          )
        );
        if (m && m.index !== undefined) {
          const iconUrl = resolveAssetUrl([m[2]]);
          if (iconUrl) {
            const before = rawText.slice(0, m.index);
            const after = replacePngTokensWithIcons(
              rawText.slice(m.index + m[0].length)
            );
            html = `${before}<img src="${esc(iconUrl)}" alt="${esc(
              m[2]
            )}" class="scroll-wx-icon" referrerpolicy="no-referrer" />${after}`;
          }
        }
      }
    }
    return highlightTemperatures(escapeOutsideImgs(html));
  }

  function isNoWarningFixedText(rawText) {
    const n = normWarningPhrase(rawText);
    return (
      n === normWarningPhrase(NO_WARNING_EXACT) ||
      n === normWarningPhrase(NO_WARNING_WITH_TITLE_EXACT)
    );
  }

  function formatWarningsHtml(rawText) {
    const base = escapeOutsideImgs(replacePngTokensWithIcons(rawText));
    if (isNoWarningFixedText(rawText)) return base;
    return base
      .replace(
        /([^\s／/・、,。]+特別警報)/g,
        '<span class="warn-marker warn-marker--special">$1</span>'
      )
      .replace(
        /([^\s／/・、,。]+危険警報)/g,
        '<span class="warn-marker warn-marker--danger">$1</span>'
      )
      .replace(
        /([^\s／/・、,。]+(?<!注意)警報)/g,
        '<span class="warn-marker warn-marker--warning">$1</span>'
      )
      .replace(
        /([^\s／/・、,。]+注意報)/g,
        '<span class="warn-marker warn-marker--advisory">$1</span>'
      );
  }

  function formatTrainsHtml(rawText) {
    let out = escapeOutsideImgs(replacePngTokensWithIcons(rawText));
    const entries = [...trainStatusStyles.entries()];
    if (!entries.length) {
      entries.push(["運休", { bg: BAND_COLORS.red, fg: "#ffffff" }]);
      entries.push(["見合わせ", { bg: BAND_COLORS.red, fg: "#ffffff" }]);
      entries.push(["遅延", { bg: BAND_COLORS.yellow, fg: "#11161d" }]);
      entries.push(["平常運転", { bg: "#16a34a", fg: "#ffffff" }]);
    }
    for (const [statusText, style] of entries) {
      const re = new RegExp(
        statusText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "g"
      );
      out = out.replace(
        re,
        `<span class="train-marker" style="background:${esc(
          style.bg
        )};color:${esc(style.fg)};">${esc(statusText)}</span>`
      );
    }
    return out;
  }

  function formatOpinionHtml(rawText) {
    return escapeOutsideImgs(replacePngTokensWithIcons(rawText)).replace(
      /【([^】]+)】/g,
      '<span class="opinion-marker">$1</span>'
    );
  }

  function buildScrollItemHtml(item) {
    const title = String(item.title || "").trim();
    const raw = String(item.content || "");
    let html = "";
    if (/気象警報・注意報/.test(title)) html = formatWarningsHtml(raw);
    else if (/鉄道運行情報/.test(title)) html = formatTrainsHtml(raw);
    else if (/見解/.test(title)) html = formatOpinionHtml(raw);
    else html = replaceWeatherIconInContent(title, raw);
    return stripQuotesAroundIcons(html);
  }

  function parseInputPanelMeta(inputCsvText, slot) {
    const rows = parseCsv(inputCsvText);
    let inWarn = false,
      inTrain = false;
    const names = [];
    const railRows = [];
    const nextTrainStyles = new Map();

    for (const r of rows) {
      const joined = r.join(" ");
      if (/③.*気象警報・注意報/.test(joined)) {
        inWarn = true;
        inTrain = false;
        continue;
      }
      if (/④.*鉄道運行情報/.test(joined)) {
        inTrain = true;
        inWarn = false;
        continue;
      }
      if (/^①|^②|^⑤|^⑥|^⑦|^⑧|^⑨|^⑩/.test(joined)) {
        inWarn = false;
        inTrain = false;
        continue;
      }

      if (inWarn) {
        const area = (r[0] || "").trim(),
          name = (r[1] || "").trim(),
          status = (r[2] || "").trim();
        if (!area || /^地域$/.test(area) || !name) continue;
        if (/解除/.test(status)) continue;
        if (/仙台|東部|若林|聖和/.test(area)) names.push(name);
      }
      if (inTrain) {
        const line = (r[0] || "").trim();
        const status = (r[1] || "").trim();
        if (!status || /^運行状況$/.test(status)) continue;
        railRows.push({ line, status });
        let bg = "#e0f2fe",
          fg = BAND_COLORS.blue;
        if (/運休|見合|不通/.test(status)) {
          bg = BAND_COLORS.red;
          fg = "#ffffff";
        } else if (/遅延|遅れ|乱れ/.test(status)) {
          bg = BAND_COLORS.yellow;
          fg = "#11161d";
        } else if (/平常|通常|定刻/.test(status)) {
          bg = "#16a34a";
          fg = "#ffffff";
        }
        nextTrainStyles.set(status, { bg, fg });
      }
    }

    if (nextTrainStyles.size) trainStatusStyles = nextTrainStyles;

    return combineSeverity(
      judgeWeatherWarningRule(names),
      judgeRailRule(railRows)
    );
  }

function buildPageSlots(index, items = cycleItems) {
    if (inEmergencyMode) {
      const headTitle = items[0]?.title || "緊急・臨時情報";
      return [headTitle, "", "", "", ""];
    }
    const pageStart = Math.floor(index / TAB_COUNT) * TAB_COUNT;
    return Array.from({ length: TAB_COUNT }, (_, i) =>
      pageStart + i < items.length ? items[pageStart + i].title : ""
    );
  }

  function renderTabs() {
    const wrap = document.getElementById("footer-tabs");
    if (!wrap) return;
    wrap.innerHTML = tabSlots
      .map((title, i) => {
        const isBlank = !title;
        const cls = [
          "f-tab",
          !isBlank && i === activeSlot ? "is-active" : "",
          isBlank ? "is-blank" : ""
        ]
          .filter(Boolean)
          .join(" ");
        return `<div class="${cls}" data-slot="${i}"><span class="f-tab-label">${esc(
          title
        )}</span></div>`;
      })
      .join("");
  }

  function spawnContent(index, slotIdx) {
    const track = document.getElementById("scroll-track");
    if (!track || !cycleItems.length) return;
    track.innerHTML = "";
    const el = document.createElement("div");
    el.className = "content-item";
    el.innerHTML = buildScrollItemHtml(cycleItems[index]);
    track.appendChild(el);
    const startX = (track.clientWidth || 1920) + 24;
    el.style.transform = `translate3d(${startX}px, -50%, 0)`;
    currentStream = {
      index,
      slot: slotIdx,
      el,
      x: startX,
      width: el.offsetWidth || 0
    };
  }

  function startImmediateCycle(items) {
    cycleItems = items;
    pendingNormalItems = null;
    currentStream = null;
    transitioning = false;
    currentIndex = 0;
    activeSlot = 0;
    tabSlots = buildPageSlots(0, items);
    renderTabs();
    spawnContent(0, 0);
  }

  function applyLiveScrollItems(
    list,
    panelData = null,
    overrideMs = PANEL_OVERRIDE_MS
  ) {
    const urgentList = Array.isArray(panelData?.urgent)
      ? panelData.urgent
          .map((u) => ({
            title: String(u?.title || "緊急・臨時情報").trim(),
            content: String(u?.content || "").trim()
          }))
          .filter((u) => !isEmptyNotice(u.content))
      : [];

    if (urgentList.length) {
      panelOverrideUntil = Date.now() + overrideMs;
      inEmergencyMode = true;
      lastEmergencySig = JSON.stringify(urgentList);
      autoSeverity = judgePanelSeverity(panelData);
      applySeverityColor();
      startImmediateCycle(urgentList);
      return true;
    }

    if (!Array.isArray(list) || !list.length) return false;
    const normalized = list
      .map((it) => ({
        title: String(it?.title || it?.tag || "INFO").trim(),
        content: String(it?.content || it?.text || "").trim()
      }))
      .filter((x) => x.title && !isEmptyNotice(x.content));
    if (!normalized.length) return false;

    panelOverrideUntil = Date.now() + overrideMs;
    inEmergencyMode = false;
    lastEmergencySig = "";
    lastNormalSig = `panel::${JSON.stringify(normalized)}`;

    if (panelData) {
      autoSeverity = judgePanelSeverity(panelData);
      applySeverityColor();
    }

    try {
      localStorage.setItem(SCROLL_CACHE_KEY, JSON.stringify(normalized));
    } catch {}

    startImmediateCycle(normalized);
    return true;
  }

  async function monitorSheet() {
    if (isFetching) return;
    if (Date.now() < panelOverrideUntil) return;
    isFetching = true;
    try {
      const [sheetRes, inputRes] = await Promise.all([
        fetch(bustUrl(SHEET_CSV_URL), { cache: "no-store" }),
        fetch(bustUrl(INPUT_CSV_URL), { cache: "no-store" }).catch(() => null)
      ]);
      if (!sheetRes.ok) throw new Error(String(sheetRes.status));
      const rows = parseCsv(await sheetRes.text()).slice(1);
      const slot = normSlot(getSlotKey(new Date()));

      const emergencyRows = rows.filter(
        (r) => /緊急|臨時/.test((r[1] || "").trim()) && !isEmptyNotice(r[2])
      );
      const slotEmergency = emergencyRows.filter(
        (r) => normSlot(r[0]) === slot
      );
      const activeEmergency = (
        slotEmergency.length ? slotEmergency : emergencyRows
      ).map((r) => ({
        title: (r[1] || "緊急・臨時情報").trim(),
        content: (r[2] || "").trim()
      }));

      let slotRows = rows.filter(
        (r) => normSlot(r[0]) === slot && !/緊急|臨時/.test((r[1] || "").trim())
      );
      if (!slotRows.length)
        slotRows = rows.filter((r) => !/緊急|臨時/.test((r[1] || "").trim()));
      let normalItems = slotRows
        .map((r) => ({
          title: (r[1] || "").trim(),
          content: (r[2] || "").trim()
        }))
        .filter((x) => x.title && !isEmptyNotice(x.content));
      if (!normalItems.length)
        normalItems = [{ title: "INFO", content: "表示データを確認中" }];

      const warnRow = rows
        .filter((r) => normSlot(r[0]) === slot)
        .find((r) => (r[1] || "").trim() === "気象警報・注意報");
      const railRow = rows
        .filter((r) => normSlot(r[0]) === slot)
        .find((r) => (r[1] || "").trim() === "鉄道運行情報");

      let warnSev = "normal";
      if (warnRow) {
        const warnText = (warnRow[2] || "").trim();
        if (warnText === NO_WARNING_EXACT || isNoWarningFixedText(warnText)) {
          warnSev = "normal";
        } else if (inputRes && inputRes.ok) {
          warnSev = parseInputPanelMeta(await inputRes.text(), slot);
        } else {
          warnSev = judgeWeatherWarningRule(warnText);
        }
      }
      const railSev = railRow ? judgeRailRule((railRow[2] || "").trim()) : "normal";

      if (activeEmergency.length) {
        const emergencyText = activeEmergency
          .map((x) => `${x.title} ${x.content}`)
          .join(" ");
        autoSeverity = combineSeverity(warnSev, railSev, judgeEmergencySeverity(emergencyText));
        applySeverityColor();
        const sig = JSON.stringify(activeEmergency);
        if (!inEmergencyMode || sig !== lastEmergencySig) {
          inEmergencyMode = true;
          lastEmergencySig = sig;
          startImmediateCycle(activeEmergency);
        }
        return;
      }

      autoSeverity = combineSeverity(warnSev, railSev);
      applySeverityColor();

      try {
        localStorage.setItem(SCROLL_CACHE_KEY, JSON.stringify(normalItems));
      } catch {}

      const normalSig = `${slot}::${JSON.stringify(normalItems)}`;
      if (inEmergencyMode || !cycleItems.length) {
        inEmergencyMode = false;
        lastEmergencySig = "";
        lastNormalSig = normalSig;
        startImmediateCycle(normalItems);
        return;
      }
      if (normalSig !== lastNormalSig) {
        lastNormalSig = normalSig;
        pendingNormalItems = normalItems;
      }
    } catch {
      if (!cycleItems.length) {
        try {
          const cached = JSON.parse(
            localStorage.getItem(SCROLL_CACHE_KEY) || "null"
          );
          if (Array.isArray(cached) && cached.length) {
            startImmediateCycle(cached);
          }
        } catch {}
      }
    } finally {
      isFetching = false;
    }
  }

  async function advanceAfterComplete(finishedIndex) {
    if (transitioning) return;
    transitioning = true;
    const track = document.getElementById("scroll-track");
    if (track) track.innerHTML = "";
    currentStream = null;
    if (pendingNormalItems && !inEmergencyMode) {
      cycleItems = pendingNormalItems;
      pendingNormalItems = null;
    }
    if (finishedIndex >= cycleItems.length - 1) {
      const wrap = document.getElementById("scroll-wrap");
      const tabs = document.querySelectorAll("#footer-tabs .f-tab");
      wrap?.classList.add("is-batch-fading");
      tabs.forEach((t) => t.classList.add("is-fading"));
      await sleep(280);
      currentIndex = 0;
      activeSlot = 0;
      tabSlots = buildPageSlots(0);
      renderTabs();
      wrap?.classList.remove("is-batch-fading");
      spawnContent(0, 0);
      transitioning = false;
      return;
    }
    const nextIndex = finishedIndex + 1;
    const nextSlot = nextIndex % TAB_COUNT;
    const nextSlots = buildPageSlots(nextIndex);
    if (nextSlots.some((t, i) => t !== tabSlots[i])) {
      document
        .querySelectorAll("#footer-tabs .f-tab")
        .forEach((t) => t.classList.add("is-fading"));
      await sleep(200);
      tabSlots = nextSlots;
    }
    activeSlot = nextSlot;
    renderTabs();
    currentIndex = nextIndex;
    spawnContent(nextIndex, nextSlot);
    transitioning = false;
  }

  function stepAnimation(nowMs) {
    if (!lastFrameMs) lastFrameMs = nowMs;
    const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
    lastFrameMs = nowMs;
    if (currentStream && !transitioning) {
      currentStream.x -= SCROLL_SPEED * dt;
      currentStream.el.style.transform = `translate3d(${currentStream.x}px, -50%, 0)`;
      const width = currentStream.width || currentStream.el.offsetWidth || 0;
      if (currentStream.x + width <= -8)
        advanceAfterComplete(currentStream.index);
    }
    requestAnimationFrame(stepAnimation);
  }

  try {
    const bc = new BroadcastChannel(SCROLL_BC_NAME);
    bc.onmessage = (ev) => {
      const d = ev?.data;
      if (!d) return;
      if (d.type === "panelData" && Array.isArray(d.items)) {
        applyLiveScrollItems(d.items, d.data || null);
        return;
      }
      if (Array.isArray(d.items)) {
        applyLiveScrollItems(d.items, d.data || null);
      }
    };
  } catch {}

window.addEventListener("storage", (ev) => {
  if ((ev.key === SCROLL_CACHE_KEY || ev.key === PANEL_DATA_KEY) && ev.newValue) {
    try {
      let list = null;
      let panelData = null;
      if (ev.key === SCROLL_CACHE_KEY) {
        list = JSON.parse(ev.newValue);
        panelData = JSON.parse(localStorage.getItem(PANEL_DATA_KEY) || "null");
      } else {
        panelData = JSON.parse(ev.newValue);
        list = JSON.parse(localStorage.getItem(SCROLL_CACHE_KEY) || "null");
      }
      if (Array.isArray(list) && list.length) {
        applyLiveScrollItems(list, panelData);
      }
    } catch {}
  }
});

  syncDebugMode();
  syncUrlOptions();
  fitStages();
  window.addEventListener("resize", fitStages);
  const fitObserver = new ResizeObserver(fitStages);
  const stageFitEl = document.getElementById("stage-fit");
  if (stageFitEl) fitObserver.observe(stageFitEl);

  initColorButtons();
  renderCalendar();
  renderFortune();
  initTicks();
  updateClocks();
  requestAnimationFrame(stepAnimation);

  updateAssets();
  monitorSheet();
  fetchFortuneJson();

  setInterval(updateClocks, CLOCK_INTERVAL_MS);
  setInterval(renderCalendar, 60 * 1000);
  setInterval(updateAssets, 10 * 60 * 1000);
  setInterval(monitorSheet, MONITOR_INTERVAL_MS);
  setInterval(fetchFortuneJson, 10 * 60 * 1000);
  setInterval(() => {
    const len = (remoteFortuneRanking || ZODIAC_DATA).length;
    fortuneIndex = (fortuneIndex + 1) % len;
    renderFortune();
  }, 15000);
})();

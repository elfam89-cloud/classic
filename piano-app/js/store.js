// 연습 기록과 설정 저장소.
// 지금은 이 기기 안(localStorage)에만 저장한다. 기기를 바꾸면 기록이 따라오지 않는다.
// 회원 기능이 붙는 단계에서 서버 저장으로 바꾼다.

const STORAGE_KEY = 'dasi-piano:v1';
const HISTORY_LIMIT = 400;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export const DEFAULT_SETTINGS = {
  onboarded: false,
  level: null, // 'beyer' | 'czerny100' | 'czerny30' | 'forgot'
  piano: null, // 'digital' | 'acoustic' | 'none'
  goalMinutes: 15,
  metronome: true,
  hints: true,
  keyNames: true,
  largeScore: false,
};

let state = null;
let dirty = false;
const listeners = new Set();

function load() {
  if (state) return state;
  state = { days: {}, pieces: {}, history: [], settings: { ...DEFAULT_SETTINGS } };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      state.days = saved.days || {};
      state.pieces = saved.pieces || {};
      state.history = Array.isArray(saved.history) ? saved.history : [];
      state.settings = { ...DEFAULT_SETTINGS, ...(saved.settings || {}) };
    }
  } catch {
    // 저장소를 쓸 수 없는 환경에서는 이번 방문 동안만 기억한다.
  }
  return state;
}

function persist() {
  dirty = false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 위와 같음
  }
  for (const listener of [...listeners]) listener();
}

export function dayKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function today() {
  const s = load();
  const key = dayKey();
  if (!s.days[key]) s.days[key] = { seconds: 0, runs: 0 };
  return s.days[key];
}

function practiced(day) {
  return !!day && (day.seconds >= 30 || day.runs >= 1);
}

function shifted(base, days) {
  const date = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return date;
}

function dayInfo(date) {
  const day = load().days[dayKey(date)];
  return {
    key: dayKey(date),
    date,
    day: date.getDate(),
    weekday: WEEKDAYS[date.getDay()],
    seconds: day ? Math.floor(day.seconds) : 0,
    runs: day ? day.runs : 0,
    practiced: practiced(day),
    today: dayKey(date) === dayKey(),
    future: date > new Date(),
  };
}

export const store = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  // ── 설정 ──

  get settings() {
    return load().settings;
  },

  set(patch) {
    Object.assign(load().settings, patch);
    persist();
  },

  /** 연습 기록만 지운다. 설정은 남긴다. */
  clearRecords() {
    const s = load();
    s.days = {};
    s.pieces = {};
    s.history = [];
    persist();
  },

  // ── 연습 시간 ──

  /** 실제로 건반을 친 시간을 더한다. 저장은 flush()에서 모아서 한다. */
  addSeconds(seconds) {
    today().seconds += seconds;
    dirty = true;
  },

  flush() {
    if (dirty) persist();
  },

  todaySeconds() {
    return Math.floor(today().seconds);
  },

  /** 오늘까지 이어진 연습 일수. 오늘 아직 안 쳤으면 어제까지를 센다. */
  streak() {
    const s = load();
    const now = new Date();
    let count = 0;
    let offset = practiced(s.days[dayKey(now)]) ? 0 : 1;
    while (practiced(s.days[dayKey(shifted(now, -offset))])) {
      count += 1;
      offset += 1;
    }
    return count;
  },

  /** 이번 주(월~일). weeksAgo = 1 이면 지난주 */
  week(weeksAgo = 0) {
    const now = new Date();
    const monday = shifted(now, -((now.getDay() + 6) % 7) - weeksAgo * 7);
    return Array.from({ length: 7 }, (_, i) => dayInfo(shifted(monday, i)));
  },

  /** 한 달. 앞쪽 빈칸(월요일 시작)은 null */
  month(year, month) {
    const first = new Date(year, month, 1);
    const blanks = (first.getDay() + 6) % 7;
    const length = new Date(year, month + 1, 0).getDate();
    return [...Array(blanks).fill(null), ...Array.from({ length }, (_, i) => dayInfo(new Date(year, month, i + 1)))];
  },

  // ── 곡과 단계 ──

  /** 한 번의 연주 결과를 기록한다. stepId가 없으면 자유 연습(단계 통과로 세지 않는다). */
  recordRun(pieceId, { stepId = null, mode, hands, speed, score, pitch, rhythm = null, passed, range = null }) {
    const s = load();
    const piece = s.pieces[pieceId] || (s.pieces[pieceId] = { runs: 0, best: null });
    if (!piece.steps) piece.steps = {};
    piece.runs += 1;
    piece.last = Date.now();
    if (mode === 'tempo' && !range) piece.best = Math.max(piece.best ?? 0, score);

    let firstPass = false;
    if (stepId && !range) {
      const step = piece.steps[stepId] || (piece.steps[stepId] = { runs: 0, best: null, passed: false });
      firstPass = passed && !step.passed;
      step.runs += 1;
      step.best = Math.max(step.best ?? 0, score);
      step.passed = step.passed || passed;
    }
    today().runs += 1;
    s.history.unshift({ at: Date.now(), pieceId, stepId, mode, hands, speed, score, pitch, rhythm, passed, range });
    s.history.length = Math.min(s.history.length, HISTORY_LIMIT);
    persist();
    return { firstPass };
  },

  piece(pieceId) {
    const saved = load().pieces[pieceId];
    return { runs: 0, best: null, last: null, ...saved, steps: saved?.steps || {} };
  },

  /** 곡의 진행 상태: 끝낸 단계 수, 다음 단계, 완성 여부 */
  progress(piece) {
    const { steps, runs, best, last } = this.piece(piece.id);
    const done = piece.steps.filter((step) => steps[step.id]?.passed).length;
    const next = piece.steps.find((step) => !steps[step.id]?.passed) || null;
    return { done, total: piece.steps.length, next, complete: !next, started: runs > 0, best, last };
  },

  history() {
    return load().history;
  },

  /** 그날 친 기록. 최근 것이 앞 */
  runsOn(key) {
    return load().history.filter((run) => dayKey(new Date(run.at)) === key);
  },

  /** 그날을 대표하는 표지: 마지막으로 친 곡의 표지 */
  coverOf(key, findPiece) {
    const run = this.runsOn(key)[0];
    return run ? findPiece(run.pieceId)?.cover || null : null;
  },
};

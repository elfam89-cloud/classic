// 연습 기록 저장소.
// 프로토타입에서는 이 브라우저 안(localStorage)에만 저장한다. 기기를 바꾸면 기록이 따라오지 않는다.
// 회원 기능이 붙는 단계에서 서버 저장으로 바꾼다.

const STORAGE_KEY = 'dasi-piano:v1';
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const MAX_GRAPES = 10;

let state = null;
let dirty = false;
const listeners = new Set();

function load() {
  if (state) return state;
  state = { days: {}, pieces: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      state.days = saved.days || {};
      state.pieces = saved.pieces || {};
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

function daysAgo(n) {
  const date = new Date();
  date.setDate(date.getDate() - n);
  return date;
}

export const store = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /** 실제로 건반을 친 시간을 더한다. 저장은 flush()에서 모아서 한다. */
  addSeconds(seconds) {
    today().seconds += seconds;
    dirty = true;
  },

  flush() {
    if (dirty) persist();
  },

  /** 한 번의 연주 결과를 기록한다. 통과하면 포도알이 하나 늘어난다. */
  recordRun(pieceId, { score, mode, passed }) {
    const s = load();
    const piece = s.pieces[pieceId] || (s.pieces[pieceId] = { runs: 0, best: null, grapes: 0 });
    const grapesBefore = piece.grapes;
    piece.runs += 1;
    if (mode === 'tempo') piece.best = Math.max(piece.best ?? 0, score);
    if (passed) piece.grapes = Math.min(MAX_GRAPES, piece.grapes + 1);
    today().runs += 1;
    persist();
    return { grapesBefore, grapesAfter: piece.grapes };
  },

  piece(pieceId) {
    return load().pieces[pieceId] || { runs: 0, best: null, grapes: 0 };
  },

  todaySeconds() {
    return Math.floor(today().seconds);
  },

  /** 오늘까지 이어진 연습 일수. 오늘 아직 안 쳤으면 어제까지를 센다. */
  streak() {
    const s = load();
    let count = 0;
    let offset = practiced(s.days[dayKey()]) ? 0 : 1;
    while (practiced(s.days[dayKey(daysAgo(offset))])) {
      count += 1;
      offset += 1;
    }
    return count;
  },

  /** 오늘을 마지막으로 하는 최근 7일 */
  week() {
    const s = load();
    const result = [];
    for (let offset = 6; offset >= 0; offset--) {
      const date = daysAgo(offset);
      result.push({
        key: dayKey(date),
        weekday: WEEKDAYS[date.getDay()],
        practiced: practiced(s.days[dayKey(date)]),
        today: offset === 0,
      });
    }
    return result;
  },
};

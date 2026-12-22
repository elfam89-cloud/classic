// 악보 표기 문자열을 읽어서 음 정보로 바꾼다. (화면과 무관한 순수 계산)

const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const SOLFEGE = ['도', '도♯', '레', '레♯', '미', '파', '파♯', '솔', '솔♯', '라', '라♯', '시'];

/** 음표 길이(박 수). 4분음표 = 1박 */
export const DUR_BEATS = { w: 4, hd: 3, h: 2, qd: 1.5, q: 1, 8: 0.5 };

const PITCH_RE = /^([a-g])(#|b)?(-?\d)$/;
const TOKEN_RE = /^(r|[a-g][a-g#0-9+\-]*)\/(w|hd|h|qd|q|8)(?::([1-5]))?$/;

/** "c4" → 60 (MIDI 번호). 가온 도 = c4 = 60 */
export function pitchToMidi(name) {
  const m = PITCH_RE.exec(name);
  if (!m) throw new Error(`음 이름을 읽을 수 없어요: "${name}"`);
  const accidental = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return 12 * (Number(m[3]) + 1) + STEP[m[1]] + accidental;
}

/** "f#4" → { letter: 'f', accidental: '#', octave: 4 } */
export function splitPitch(name) {
  const m = PITCH_RE.exec(name);
  if (!m) throw new Error(`음 이름을 읽을 수 없어요: "${name}"`);
  return { letter: m[1], accidental: m[2] || '', octave: Number(m[3]) };
}

export function midiToSolfege(pitch) {
  return SOLFEGE[((pitch % 12) + 12) % 12];
}

/** 몇 번째 마디인지(0부터 센 번호). 「3마디」는 '마디 세 개'로도 읽히므로 차례는 항상 이렇게 부른다. */
export const barName = (index) => (index ? `${index + 1}번째 마디` : '첫 번째 마디');

/** 구간 연습의 이름. 예: 「첫 마디만」, 「2~3마디만」 */
export const rangeName = ({ from, to }) => (from < to ? `${from + 1}~${to + 1}마디만` : from ? `${from + 1}번째 마디만` : '첫 마디만');

export function isBlackKey(pitch) {
  return [1, 3, 6, 8, 10].includes(((pitch % 12) + 12) % 12);
}

/** 마디 문자열 하나를 음표 목록으로 바꾼다. */
export function parseMeasure(text) {
  return text
    .trim()
    .split(/\s+/)
    .map((token) => {
      const m = TOKEN_RE.exec(token);
      if (!m) throw new Error(`악보 표기를 읽을 수 없어요: "${token}"`);
      const rest = m[1] === 'r';
      const names = rest ? [] : m[1].split('+');
      return {
        names,
        pitches: names.map(pitchToMidi),
        dur: m[2],
        beats: DUR_BEATS[m[2]],
        rest,
        finger: m[3] || null,
      };
    });
}

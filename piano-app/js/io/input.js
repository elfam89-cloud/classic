// 건반 입력이 지나가는 통로.
// 디지털피아노(MIDI), 화면 건반, 컴퓨터 자판이 모두 같은 모양의 신호를 여기로 보낸다.
//   { type: 'on' | 'off', pitch: MIDI 번호, source: 'midi' | 'screen' | 'kbd', time: 밀리초, velocity?: 0~1 }

const listeners = new Set();

export const input = {
  /** 입력을 받는 함수를 등록한다. 돌려주는 함수를 부르면 해제된다. */
  on(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  emit(event) {
    const full = { time: performance.now(), velocity: 0.8, ...event };
    for (const listener of [...listeners]) listener(full);
  },
};

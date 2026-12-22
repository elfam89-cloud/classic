// 디지털피아노 연결 (Web MIDI).
// 크롬·엣지(컴퓨터, 안드로이드)에서 동작한다. 아이폰·아이패드의 브라우저는 이 기능이 없다.

import { input } from './input.js';

let access = null;

export function midiSupported() {
  return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
}

/**
 * 피아노 연결을 요청한다. 연결된 기기 이름이 바뀔 때마다 onDevices를 부른다.
 * 브라우저나 사용자가 거절하면 오류를 던진다.
 */
export async function connectMidi(onDevices) {
  // 연결하기를 여러 번 눌러도 통로는 하나만 연다. 여러 개면 한 번 친 음이 두 번 들어온다.
  access ||= await navigator.requestMIDIAccess();
  const held = new Set();

  const onMessage = (e) => {
    const [status, pitch, velocity] = e.data;
    const command = status & 0xf0;
    if (command === 0x90 && velocity > 0) {
      held.add(pitch);
      input.emit({ type: 'on', pitch, source: 'midi', time: e.timeStamp, velocity: velocity / 127 });
    } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
      held.delete(pitch);
      input.emit({ type: 'off', pitch, source: 'midi', time: e.timeStamp });
    }
  };

  const refresh = () => {
    const names = [];
    for (const port of access.inputs.values()) {
      port.onmidimessage = onMessage;
      if (port.state !== 'disconnected') names.push(port.name || '이름 없는 기기');
    }
    onDevices(names);
  };

  access.onstatechange = (e) => {
    // 치는 도중에 케이블이 빠지면 '뗐다'는 신호가 오지 않으므로 대신 보낸다.
    if (e.port?.state === 'disconnected') {
      for (const pitch of held) input.emit({ type: 'off', pitch, source: 'midi' });
      held.clear();
    }
    refresh();
  };
  refresh();
}

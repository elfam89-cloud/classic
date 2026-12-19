// 디지털피아노 연결 (Web MIDI).
// 크롬·엣지(컴퓨터, 안드로이드)에서 동작한다. 아이폰·아이패드의 브라우저는 이 기능이 없다.

import { input } from './input.js';

export function midiSupported() {
  return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
}

/**
 * 피아노 연결을 요청한다. 연결된 기기 이름이 바뀔 때마다 onDevices를 부른다.
 * 브라우저나 사용자가 거절하면 오류를 던진다.
 */
export async function connectMidi(onDevices) {
  const access = await navigator.requestMIDIAccess();

  const onMessage = (e) => {
    const [status, pitch, velocity] = e.data;
    const command = status & 0xf0;
    if (command === 0x90 && velocity > 0) {
      input.emit({ type: 'on', pitch, source: 'midi', time: e.timeStamp, velocity: velocity / 127 });
    } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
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

  access.onstatechange = refresh;
  refresh();
}

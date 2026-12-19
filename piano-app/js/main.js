// 앱의 시작점: 화면 전환, 피아노 연결, 연습 시간 기록.

import { html, render, useState, useEffect } from './lib.js';
import { findPiece } from './data/pieces.js';
import { input } from './io/input.js';
import { attachKeyboard } from './io/keys.js';
import { midiSupported, connectMidi } from './io/midi.js';
import { synth } from './io/synth.js';
import { store } from './store.js';
import { Home } from './ui/Home.js';
import { Practice } from './ui/Practice.js';

// 건반과 건반 사이가 이 시간보다 길면 쉬는 중으로 보고 연습 시간에 넣지 않는다.
const IDLE_GAP_MS = 10_000;

// 지금 열려 있는 곡. 미리보기 페이지가 새 버전으로 바뀔 때 같은 곡으로 돌아오기 위해 기억해 둔다.
let openPieceId = null;

function App({ startPiece }) {
  const [pieceId, setPieceId] = useState(startPiece || null);
  const [midi, setMidi] = useState({ status: midiSupported() ? 'idle' : 'unsupported', devices: [] });
  const [, redraw] = useState(0);

  useEffect(() => store.subscribe(() => redraw((n) => n + 1)), []);
  useEffect(() => attachKeyboard(), []);
  useEffect(() => {
    openPieceId = pieceId;
  }, [pieceId]);

  useEffect(() => {
    let lastNote = 0;
    const off = input.on((event) => {
      // 디지털피아노는 스스로 소리를 내므로, 화면 건반과 자판으로 친 음만 앱이 울린다.
      if (event.source !== 'midi') {
        if (event.type === 'on') synth.noteOn(event.pitch, event.velocity);
        else synth.noteOff(event.pitch);
      }
      if (event.type === 'on') {
        const now = performance.now();
        if (lastNote && now - lastNote < IDLE_GAP_MS) store.addSeconds((now - lastNote) / 1000);
        lastNote = now;
      }
    });
    const saver = setInterval(() => store.flush(), 5000);
    return () => {
      off();
      clearInterval(saver);
    };
  }, []);

  const connect = async () => {
    setMidi({ status: 'asking', devices: [] });
    try {
      await connectMidi((devices) => setMidi({ status: devices.length ? 'connected' : 'empty', devices }));
    } catch {
      setMidi({ status: 'blocked', devices: [] });
    }
  };

  const piece = pieceId && findPiece(pieceId);
  const goHome = () => {
    store.flush();
    setPieceId(null);
  };

  if (piece) return html`<${Practice} key=${piece.id} piece=${piece} midi=${midi} onConnect=${connect} onBack=${goHome} />`;
  return html`<${Home} midi=${midi} onConnect=${connect} onOpen=${setPieceId} />`;
}

// 폰과 태블릿은 화면을 한 번 누른 뒤에야 소리를 낼 수 있다. 첫 터치에서 소리 장치를 미리 켜 둔다.
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
  window.addEventListener(type, () => synth.ensure(), { once: true, passive: true });
}

// 자동 점검에서 건반 입력을 흉내 내기 위한 통로
window.__dasi = { input };

function start(saved) {
  render(html`<${App} startPiece=${saved?.pieceId} />`, document.getElementById('app'));
}

// claude.ai 미리보기 안에서는 새 버전이 올라오면 화면이 새로 열린다. 그때 보던 곡을 이어서 보여 준다.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ pieceId: openPieceId }));
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});

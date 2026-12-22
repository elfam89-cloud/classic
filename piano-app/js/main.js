// 앱의 시작점: 화면 이동, 피아노 연결, 연습 시간 기록.

import { html, render, useState, useEffect, useLayoutEffect, useRef } from './lib.js';
import { findPiece } from './data/pieces.js';
import { input } from './io/input.js';
import { attachKeyboard } from './io/keys.js';
import { midiSupported, connectMidi } from './io/midi.js';
import { synth } from './io/synth.js';
import { store } from './store.js';
import { Shell } from './ui/Shell.js';
import { HomeTab, upcoming } from './ui/Home.js';
import { BooksTab } from './ui/Books.js';
import { RecordsTab } from './ui/Records.js';
import { SettingsTab } from './ui/Settings.js';
import { PiecePage } from './ui/Piece.js';
import { Practice } from './ui/Practice.js';
import { Onboarding } from './ui/Onboarding.js';
import { ConnectSheet } from './ui/Connect.js';

// 건반과 건반 사이가 이 시간보다 길면 쉬는 중으로 보고 연습 시간에 넣지 않는다.
const IDLE_GAP_MS = 10_000;
const HOME = { tab: 'home', course: 'first', stack: [] };

// 지금 화면의 위치. 미리보기 페이지가 새 버전으로 바뀔 때 같은 곳으로 돌아오기 위해 기억해 둔다.
let place = HOME;

function App({ saved }) {
  // stack = 탭 위에 쌓인 화면들. { name: 'piece', id } 또는 { name: 'practice', id, step, listen }
  const [nav, setNav] = useState({ ...HOME, ...saved });
  const [midi, setMidi] = useState({ status: midiSupported() ? 'idle' : 'unsupported', devices: [] });
  const [connecting, setConnecting] = useState(false);
  const [, redraw] = useState(0);
  const scrolls = useRef({});

  const top = nav.stack[nav.stack.length - 1];
  const key = top ? `${nav.stack.length}:${top.name}:${top.id}` : `tab:${nav.tab}:${nav.course}`;
  const keyNow = useRef(key);

  useEffect(() => store.subscribe(() => redraw((n) => n + 1)), []);
  useEffect(() => attachKeyboard(), []);
  useEffect(() => {
    place = nav;
  }, [nav]);

  // 화면마다 스크롤 위치를 기억했다가 돌아오면 되돌린다.
  useLayoutEffect(() => {
    keyNow.current = key;
    window.scrollTo(0, scrolls.current[key] || 0);
  }, [key]);
  const go = (change) => {
    scrolls.current[keyNow.current] = window.scrollY;
    store.flush();
    setNav((prev) => ({ ...prev, ...(typeof change === 'function' ? change(prev) : change) }));
  };
  const push = (screen) => {
    if (screen.name === 'piece') delete scrolls.current[`${nav.stack.length + 1}:piece:${screen.id}`];
    go((prev) => ({ stack: [...prev.stack, screen] }));
  };
  const back = () => go((prev) => ({ stack: prev.stack.slice(0, -1) }));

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
    const onHide = () => document.visibilityState === 'hidden' && store.flush();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      off();
      clearInterval(saver);
      document.removeEventListener('visibilitychange', onHide);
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

  const openPiece = (id) => push({ name: 'piece', id });
  const startStep = (id, step) => push({ name: 'practice', id, step });
  const listen = (id) => push({ name: 'practice', id, step: store.progress(findPiece(id)).next?.id, listen: true });
  const openConnect = () => setConnecting(true);

  if (!store.settings.onboarded) {
    return html`<${Onboarding} onDone=${(start) => go(start ? { tab: 'home', stack: [{ name: 'piece', id: upcoming(1)[0].piece.id }] } : HOME)} />`;
  }

  let screen;
  const piece = top && findPiece(top.id);
  if (piece && top.name === 'practice') {
    const nextPiece = upcoming(2).map((e) => e.piece).find((p) => p.id !== piece.id) || null;
    screen = html`<${Practice}
      key=${`${piece.id}:${nav.stack.length}`}
      piece=${piece}
      stepId=${top.step}
      listen=${top.listen}
      midi=${midi}
      nextPiece=${nextPiece}
      onClose=${back}
      onNextPiece=${(id) => go({ stack: [{ name: 'piece', id }] })}
    />`;
  } else if (piece) {
    screen = html`<${PiecePage} key=${piece.id} piece=${piece} onBack=${back} onStart=${startStep} onListen=${listen} />`;
  } else {
    const tabs = {
      home: () => html`<${HomeTab}
        midi=${midi}
        onConnect=${openConnect}
        onOpen=${openPiece}
        onStart=${startStep}
        onBook=${(course) => go({ tab: 'books', course })}
        onRecords=${() => go({ tab: 'records' })}
      />`,
      books: () => html`<${BooksTab} courseId=${nav.course} onCourse=${(course) => go({ course })} onOpen=${openPiece} onStart=${startStep} />`,
      records: () => html`<${RecordsTab} onOpen=${openPiece} onPlay=${() => openPiece(upcoming(1)[0].piece.id)} />`,
      settings: () => html`<${SettingsTab} midi=${midi} onConnect=${openConnect} />`,
    };
    screen = html`<${Shell} tab=${nav.tab} onTab=${(tab) => go({ tab })}>${(tabs[nav.tab] || tabs.home)()}<//>`;
  }

  return html`${screen}${connecting && html`<${ConnectSheet} midi=${midi} onConnect=${connect} onClose=${() => setConnecting(false)} />`}`;
}

// 폰과 태블릿은 화면을 한 번 누른 뒤에야 소리를 낼 수 있다. 첫 터치에서 소리 장치를 미리 켜 둔다.
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
  window.addEventListener(type, () => synth.ensure(), { once: true, passive: true });
}

// 자동 점검에서 건반 입력을 흉내 내기 위한 통로
window.__dasi = { input, store };

function start(saved) {
  render(html`<${App} saved=${saved?.place} />`, document.getElementById('app'));
}

// claude.ai 미리보기 안에서는 새 버전이 올라오면 화면이 새로 열린다. 그때 보던 곳을 이어서 보여 준다.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ place }));
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});

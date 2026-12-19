// 앱이 내는 소리: 화면 건반 소리, 모범 연주, 반대 손 반주, 메트로놈.
// 디지털피아노로 칠 때는 피아노가 직접 소리를 내므로 앱은 그 음을 따로 울리지 않는다.

class Synth {
  constructor() {
    this.ctx = null;
    this.out = null;
    this.live = new Map(); // 지금 누르고 있는 음
    this.voices = new Set(); // 울리는 중이거나 예약된 모든 소리
  }

  /** 소리 장치를 켠다. 브라우저 규칙상 사용자가 누른 직후에만 켤 수 있다. */
  ensure() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return false;
      }
      // 아이폰은 무음 스위치가 켜져 있으면 웹 소리를 끈다. 악기 앱이므로 "재생" 종류로 알려 준다(지원하는 기기에서만).
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
      } catch {
        // 지원하지 않는 기기
      }
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.6;
      const limiter = this.ctx.createDynamicsCompressor();
      this.out.connect(limiter);
      limiter.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  /** 소리 장치의 현재 시각(초) */
  get now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  /** 예약한 소리가 실제로 들리기까지 걸리는 시간(초) */
  get latency() {
    return this.ctx ? (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0) : 0;
  }

  _voice(pitch, when, velocity, decay) {
    const ctx = this.ctx;
    const freq = 440 * 2 ** ((pitch - 69) / 12);
    const env = ctx.createGain();
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = Math.min(7000, freq * 6);
    tone.connect(env);
    env.connect(this.out);

    const oscs = [
      ['triangle', 1, 0.9],
      ['sine', 2, 0.26],
      ['sine', 3, 0.09],
    ].map(([type, multiple, level]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq * multiple;
      gain.gain.value = level;
      osc.connect(gain);
      gain.connect(tone);
      osc.start(when);
      return osc;
    });

    const peak = 0.5 * velocity;
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(peak, when + 0.008);
    env.gain.setTargetAtTime(peak * decay.level, when + 0.008, decay.time);

    const voice = { oscs, env };
    this.voices.add(voice);
    oscs[0].onended = () => {
      this.voices.delete(voice);
      env.disconnect();
    };
    return voice;
  }

  _release(voice, when) {
    voice.env.gain.setTargetAtTime(0.0001, when, 0.06);
    for (const osc of voice.oscs) osc.stop(when + 0.5);
  }

  /** 건반을 누르는 동안 울리는 소리 */
  noteOn(pitch, velocity = 0.8) {
    if (!this.ensure()) return;
    this.noteOff(pitch);
    this.live.set(pitch, this._voice(pitch, this.ctx.currentTime, velocity, { level: 0.0001, time: 1.1 }));
  }

  noteOff(pitch) {
    const voice = this.live.get(pitch);
    if (!voice) return;
    this.live.delete(pitch);
    this._release(voice, this.ctx.currentTime);
  }

  /** 정해진 시각에 정해진 길이만큼 울리는 소리 (모범 연주, 반주) */
  play(pitch, when, seconds, velocity = 0.7) {
    if (!this.ctx) return;
    const voice = this._voice(pitch, when, velocity, { level: 0.3, time: 0.35 });
    this._release(voice, when + seconds);
  }

  /** 메트로놈 한 번. accent = 마디의 첫 박 */
  click(when, accent = false) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = accent ? 1650 : 1100;
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(accent ? 0.22 : 0.14, when + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    osc.connect(env);
    env.connect(this.out);
    osc.start(when);
    osc.stop(when + 0.07);
    const voice = { oscs: [osc], env };
    this.voices.add(voice);
    osc.onended = () => {
      this.voices.delete(voice);
      env.disconnect();
    };
  }

  /** 울리는 소리와 예약된 소리를 모두 끈다. */
  stopAll() {
    for (const voice of this.voices) {
      try {
        voice.env.gain.cancelScheduledValues(0);
        voice.env.gain.value = 0;
        for (const osc of voice.oscs) osc.stop();
      } catch {
        // 이미 끝난 소리는 무시
      }
    }
    this.voices.clear();
    this.live.clear();
  }
}

export const synth = new Synth();

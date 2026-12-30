import { Store, readLocal, writeLocal } from "./store";

/** 全部现场合成，不用下载音频文件 */
class Sound extends Store {
  on = readLocal("sound", true);
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private lastTurn = 0;

  constructor() {
    super();
    // 浏览器只允许在用户操作之后出声
    const unlock = () => {
      if (!this.on) return;
      this.ctx ??= new AudioContext();
      if (this.ctx.state === "suspended") void this.ctx.resume();
    };
    addEventListener("pointerdown", unlock, true);
    addEventListener("keydown", unlock, true);
  }

  toggle() {
    this.on = !this.on;
    writeLocal("sound", this.on);
    if (this.on) { this.ctx ??= new AudioContext(); this.turn(); }
    this.emit();
  }

  private get ready() {
    return this.on && this.ctx?.state === "running" ? this.ctx : null;
  }

  /** 塑料块卡到位的“咔” */
  turn() {
    const ctx = this.ready;
    if (!ctx) return;
    // 打乱时转得很快，太密的声音会糊成一片
    if (ctx.currentTime - this.lastTurn < 0.045) return;
    this.lastTurn = ctx.currentTime;
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.06, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 6);
    }
    const src = ctx.createBufferSource();
    const band = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = this.noise;
    band.type = "bandpass";
    band.frequency.value = 1500 + Math.random() * 700;
    band.Q.value = 1.2;
    gain.gain.value = 0.5;
    src.connect(band).connect(gain).connect(ctx.destination);
    src.start();
    this.tone(170 + Math.random() * 30, 0, 0.05, 0.16, "sine");
  }

  /** 答对、做对 */
  right() { this.tone(740, 0, 0.12, 0.1); }
  wrong() { this.tone(200, 0, 0.14, 0.12, "sine"); this.tone(160, 0.09, 0.16, 0.12, "sine"); }

  /** 贴上一张贴纸 */
  sticker() { this.tone(660, 0, 0.09, 0.12); this.tone(990, 0.08, 0.16, 0.12); }

  /** 复原 */
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.1, i === 3 ? 0.5 : 0.14, 0.14)); }

  private tone(freq: number, delay: number, length: number, volume: number, type: OscillatorType = "triangle") {
    const ctx = this.ready;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + length);
  }
}
export const sound = new Sound();

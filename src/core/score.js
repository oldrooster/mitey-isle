// The background music: one long loop per area, streamed in short pieces so an iPad never holds a whole track.
// Pieces overlap by LAP either side and are blended over FADE inside the overlap, where both hold the very same sound.
import TRACKS from './tracks.json';
const LAP = .15, FADE = .03, BASE = import.meta.env.BASE_URL + 'music/', V = { cove: 4, plains: 2, peaks: 2, canyon: 2, dunes: 2, swamp: 2, jungle: 2, reef: 2, temple: 2, mine: 2 }, /* raise a track's number when it is replaced */ EASE = 2.6;
export class Score {
  constructor(ctx, out) { this.ctx = ctx; this.low = ctx.createBiquadFilter(); this.low.type = 'lowpass'; this.low.frequency.value = 18000; this.low.Q.value = .3; this.low.connect(out); this.decks = []; this.at = {}; this.held = 0; this.fails = 0; }
  get playing() { return this.decks.some(d => !d.off && d.live); }
  // name = the track this place wants; quick = change at once (walking into a dungeon), not after a few seconds (area borders)
  want(name, dt, quick, muffle) {
    this.low.frequency.setTargetAtTime(muffle ? 520 : 18000, this.ctx.currentTime, .35); if (!TRACKS[name]) name = null;
    if (name !== this.ask) { this.ask = name; this.held = 0; } this.held += dt; const cur = this.decks.find(d => !d.off);
    if (name && cur?.name !== name && (!cur || this.held > (quick ? .4 : 4)) && !(this.wait > this.ctx.currentTime)) { if (cur) this.stop(cur); this.begin(name); } this.tick();
  }
  begin(name) { const c = this.ctx, g = c.createGain(), cuts = TRACKS[name], len = cuts.at(-1); g.gain.value = 0; g.connect(this.low); let k = 0; const back = this.at[name] || 0; while (k < cuts.length - 2 && cuts[k + 1] <= back + 1) k++; this.decks.push({ name, g, cuts, len, k, from: k, t: 0, buf: new Map(), src: new Set(), live: false, off: 0 }); }
  stop(d) { const t = this.ctx.currentTime; d.off = t + EASE + .4; if (d.live) this.at[d.name] = this.spot(d); d.g.gain.cancelScheduledValues(t); d.g.gain.setValueAtTime(d.g.gain.value, t); d.g.gain.linearRampToValueAtTime(0, t + EASE); } // remembered, so coming back carries on
  spot(d) { return (((this.ctx.currentTime - d.zero) % d.len) + d.len) % d.len; }
  load(d, k) { if (d.buf.has(k)) return; d.buf.set(k, null); fetch(`${BASE}${d.name}/${k}.mp3?v=${V[d.name] || 1}`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).then(b => { if (d.buf.has(k)) d.buf.set(k, b); this.fails = 0; }).catch(() => { d.buf.delete(k); this.wait = this.ctx.currentTime + Math.min(60, 4 * ++this.fails); if (!d.live && this.decks.includes(d)) this.drop(d); }); }
  drop(d) { for (const s of d.src) try { s.stop(); } catch { /* not started */ } d.g.disconnect(); d.src.clear(); d.buf.clear(); this.decks.splice(this.decks.indexOf(d), 1); }
  tick() {
    const t = this.ctx.currentTime;
    for (const d of [...this.decks]) {
      if (d.off) { if (t > d.off) this.drop(d); continue; } const n = d.cuts.length - 1;
      if (!d.live) { this.load(d, d.k); const b = d.buf.get(d.k); if (!b) continue; d.live = true; d.t = t + .1; d.zero = d.t - d.cuts[d.k]; d.g.gain.setValueAtTime(0, t); d.g.gain.linearRampToValueAtTime(1, t + EASE); this.play(d, b); continue; }
      const left = d.t - t; if (left < 12 && !(this.wait > t)) this.load(d, d.k); // d.t = when piece d.k is due
      const b = d.buf.get(d.k); if (!b || left > 6) continue; if (left < .2) { d.zero += t + .3 - d.t; d.t = t + .3; } this.play(d, b); // late (a slow network): carry on from where it stopped
    }
  }
  play(d, b) { const c = this.ctx, s = c.createBufferSource(), e = c.createGain(), k = d.k, L = d.cuts[k + 1] - d.cuts[k], t = d.t, h = FADE / 2; s.buffer = b; s.connect(e).connect(d.g); e.gain.setValueAtTime(0, t - h); e.gain.linearRampToValueAtTime(1, t + h); e.gain.setValueAtTime(1, t + L - h); e.gain.linearRampToValueAtTime(0, t + L + h); s.start(t - h, LAP - h); s.stop(t + L + h + .01); d.src.add(s); s.onended = () => { d.src.delete(s); s.disconnect(); e.disconnect(); }; d.buf.delete(k); d.t = t + L; d.k = (k + 1) % (d.cuts.length - 1); }
}

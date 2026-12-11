/* ==========================================================================
   Soundtrack: "Below the Styx", an original piece synthesised with the Web Audio API.
   D minor, 60 BPM, 28 bars (1:52), rendered once offline at 22 kHz (that DOS-era
   sound card feel) and wrapped so the cave reverb tail flows straight into the
   start: a seamless loop.

   A  bars 1–8   drone, wind, drips, a distant music box; the pad creeps in
   B  bars 9–16  celesta melody over dark pads, timpani swells
   C  bars 17–24 chromatic FM-bass ostinato, heavier drums, high celesta answers
   D  bars 25–28 breakdown: the melody returns softly, ends on A major → back to Dm
   ========================================================================== */
(() => {
  const btn = document.getElementById('sound-toggle');
  const SR = 22050, BEAT = 1, BAR = 4 * BEAT, BARS = 28, LOOP = BARS * BAR, TAIL = 7, XF = 3;
  let actx = null, gain = null, buffer = null, source = null, playing = false, busy = false;

  // Deterministic randomness so the track is the same every time
  function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  async function renderSoundtrack() {
    const rand = mulberry32(666);
    const oc = new OfflineAudioContext(2, Math.ceil((LOOP + TAIL) * SR), SR);

    // ---- Buses: dry + cave reverb → glue compressor --------------------
    const comp = oc.createDynamicsCompressor();
    comp.threshold.value = -10; comp.ratio.value = 2.5; comp.attack.value = 0.02; comp.release.value = 0.4;
    comp.connect(oc.destination);
    const dry = oc.createGain(); dry.gain.value = 0.8; dry.connect(comp);
    const verb = oc.createConvolver(); verb.normalize = true; verb.buffer = caveImpulse(oc, 4.2, rand);
    const wet = oc.createGain(); wet.gain.value = 0.9;
    verb.connect(wet); wet.connect(comp);

    // Shared output buses (pan → dry/wet sends), reused by every note with the same
    // settings. Each note then only owns its envelope GainNode, which keeps the render fast.
    const buses = new Map();
    function out(pan = 0, dryAmt = 0.6, wetAmt = 0.6) {
      pan = Math.round(pan * 5) / 5;
      const key = pan + '|' + dryAmt + '|' + wetAmt;
      let bus = buses.get(key);
      if (!bus) {
        bus = oc.createStereoPanner(); bus.pan.value = pan;
        const d = oc.createGain(); d.gain.value = dryAmt;
        const w = oc.createGain(); w.gain.value = wetAmt;
        bus.connect(d); bus.connect(w); d.connect(dry); w.connect(verb);
        buses.set(key, bus);
      }
      const g = oc.createGain();
      g.connect(bus);
      return g;
    }
    // Equal-power fade in at 0 and fade out across the loop point (it gets wrapped onto the start)
    function loopEnvelope(param, level) {
      const N = 64, fin = new Float32Array(N), fout = new Float32Array(N);
      for (let i = 0; i < N; i++) { fin[i] = level * Math.sin((i / (N - 1)) * Math.PI / 2); fout[i] = level * Math.cos((i / (N - 1)) * Math.PI / 2); }
      param.setValueCurveAtTime(fin, 0, XF);
      param.setValueAtTime(level, LOOP);
      param.setValueCurveAtTime(fout, LOOP, XF);
    }
    const noise = (() => {
      const b = oc.createBuffer(1, SR * 2, SR), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1;
      return b;
    })();

    // One shared vibrato for every pad voice (far cheaper than one LFO per oscillator)
    const vibLfo = oc.createOscillator(); vibLfo.frequency.value = 4.5;
    const vibAmt = oc.createGain(); vibAmt.gain.value = 5;
    vibLfo.connect(vibAmt); vibLfo.start(0); vibLfo.stop(LOOP + TAIL);

    // Section dynamics for the drone (ends where it starts, so the loop is level)
    const droneSwell = oc.createGain();
    droneSwell.gain.setValueAtTime(0.75, 0);
    droneSwell.gain.linearRampToValueAtTime(0.75, 6 * BAR);
    droneSwell.gain.linearRampToValueAtTime(0.95, 9 * BAR);
    droneSwell.gain.linearRampToValueAtTime(1.25, 17 * BAR);
    droneSwell.gain.setValueAtTime(1.25, 23.5 * BAR);
    droneSwell.gain.linearRampToValueAtTime(0.85, 25 * BAR);
    droneSwell.gain.linearRampToValueAtTime(0.75, LOOP);

    // ---- Instruments ----------------------------------------------------
    function drone() {
      const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 230; lp.Q.value = 2.5;
      const lfo = oc.createOscillator(); lfo.frequency.value = 1 / 16; // one sweep per 4 bars: loop-friendly
      const lfoAmt = oc.createGain(); lfoAmt.gain.value = 90;
      lfo.connect(lfoAmt); lfoAmt.connect(lp.frequency);
      const g = out(0, 0.7, 0.5); loopEnvelope(g.gain, 0.13);
      lp.connect(droneSwell); droneSwell.connect(g);
      for (const [m, det] of [[38, -6], [38, 6], [45, -3], [45, 4]]) {
        const o = oc.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det;
        o.connect(lp); o.start(0); o.stop(LOOP + XF);
      }
      const sub = oc.createOscillator(); sub.frequency.value = hz(26);
      const sg = out(0, 0.9, 0.1); loopEnvelope(sg.gain, 0.2);
      sub.connect(sg); sub.start(0); sub.stop(LOOP + XF);
      lfo.start(0); lfo.stop(LOOP + XF);
    }

    function wind() {
      const src = oc.createBufferSource(); src.buffer = noise; src.loop = true;
      const bp = oc.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6;
      // Slow random walk for the howl, returning to its start value at the loop point
      const N = 256, curve = new Float32Array(N); let v = 0;
      for (let i = 0; i < N; i++) { v += (rand() - 0.5) * 0.35; v *= 0.97; curve[i] = 420 + 260 * Math.tanh(v) * Math.sin(Math.PI * i / (N - 1)); }
      bp.frequency.setValueCurveAtTime(curve, 0, LOOP);
      const g = out(0, 0.4, 0.8); loopEnvelope(g.gain, 0.11);
      src.connect(bp); bp.connect(g); src.start(0); src.stop(LOOP + XF);
    }

    function celesta(t, m, vel = 0.25, pan = 0) {
      const g = out(pan, 0.45, 0.85), f = hz(m);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 3.2);
      for (const [mult, amp, dec] of [[1, 1, 3.2], [2, 0.18, 1.2], [4.02, 0.36, 0.35]]) {
        const o = oc.createOscillator(); o.frequency.value = f * mult;
        const a = oc.createGain();
        a.gain.setValueAtTime(amp, t); a.gain.exponentialRampToValueAtTime(0.0005, t + dec);
        o.connect(a); a.connect(g); o.start(t); o.stop(t + 3.3);
      }
    }

    function pad(t, dur, notes, vel = 0.05, bright = 700) {
      const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1;
      lp.frequency.setValueAtTime(bright * 0.5, t);
      lp.frequency.linearRampToValueAtTime(bright, t + dur * 0.6);
      lp.frequency.linearRampToValueAtTime(bright * 0.6, t + dur + 2);
      const g = out(0, 0.45, 0.75);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + 1.6);
      g.gain.setValueAtTime(vel, t + dur);
      g.gain.linearRampToValueAtTime(0, t + dur + 2);
      lp.connect(g);
      notes.forEach((m, i) => {
        for (const det of [-8, 8]) {
          const o = oc.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det + (i - 1) * 2;
          vibAmt.connect(o.detune);
          o.connect(lp); o.start(t); o.stop(t + dur + 2.05);
        }
      });
    }

    // Two-operator FM bass, OPL style
    function fmBass(t, m, dur, vel = 0.2) {
      const f = hz(m);
      const car = oc.createOscillator(); car.frequency.value = f;
      const mod = oc.createOscillator(); mod.frequency.value = f * 2;
      const idx = oc.createGain();
      idx.gain.setValueAtTime(f * 3.2, t); idx.gain.exponentialRampToValueAtTime(f * 0.6, t + 0.35);
      mod.connect(idx); idx.connect(car.frequency);
      const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650;
      const g = out(0, 0.8, 0.3);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + 0.012);
      g.gain.exponentialRampToValueAtTime(vel * 0.55, t + 0.25);
      g.gain.setValueAtTime(vel * 0.55, t + dur - 0.06);
      g.gain.linearRampToValueAtTime(0, t + dur);
      car.connect(lp); lp.connect(g);
      car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
    }

    function timpani(t, m, vel = 0.5) {
      const f = hz(m);
      const o = oc.createOscillator();
      o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.12);
      const g = out(0, 0.65, 0.7);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
      o.connect(g); o.start(t); o.stop(t + 2.3);
      const n = oc.createBufferSource(); n.buffer = noise;
      const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
      const ng = out(0, 0.5, 0.8);
      ng.gain.setValueAtTime(vel * 0.7, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      n.connect(lp); lp.connect(ng); n.start(t, rand()); n.stop(t + 0.4);
    }

    function drip(t, pan, vel) {
      const k = 0.8 + rand() * 0.7;
      const o = oc.createOscillator();
      o.frequency.setValueAtTime(950 * k, t); o.frequency.exponentialRampToValueAtTime(2100 * k, t + 0.045);
      const g = out(pan, 0.25, 1.0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.13);
      o.connect(g); o.start(t); o.stop(t + 0.15);
    }

    // ---- Score ------------------------------------------------------------
    const CH = {
      Dm: { pad: [50, 53, 57], root: 38 }, Bb: { pad: [50, 53, 58], root: 46 },
      Gm: { pad: [50, 55, 58], root: 43 }, A:  { pad: [49, 52, 57], root: 45 },
      Eb: { pad: [51, 55, 58], root: 39 },
    };
    const PROG = [
      'Dm','Dm','Bb','A', 'Dm','Dm','Gm','A',   // A
      'Dm','Bb','Gm','A', 'Dm','Bb','Eb','A',   // B
      'Dm','Dm','Bb','Bb','Gm','Eb','A','A',    // C
      'Dm','Bb','Eb','A',                       // D
    ];
    // Celesta melody: [beat, midi, (velocity scale)]
    const MELODY = {
      8:  [[0,81],[1,77],[1.5,74],[2,81],[3,82]],
      9:  [[0,81],[1.5,77],[2,74]],
      10: [[0,79],[1,82],[2,86],[3,82]],
      11: [[0,81],[1,73],[2,76],[3,79]],
      12: [[0,81],[1,77],[1.5,74],[2,81],[3,86]],
      13: [[0,89],[1.5,86],[2,82]],
      14: [[0,79],[1,82],[2,87],[3,86]],
      15: [[0,85],[2,81]],
      // high answers over the ostinato
      16: [[1.5,93],[3,89]], 17: [[1.5,93],[3,94]], 18: [[1.5,94],[3,89]], 19: [[2,86]],
      20: [[1.5,91],[3,94]], 21: [[1.5,91],[3,99]], 22: [[1.5,97],[3,93]], 23: [[2,88]],
      // breakdown: the motif returns, quieter
      24: [[0,81,.7],[1,77,.7],[1.5,74,.7],[2,81,.7],[3,82,.7]],
      25: [[0,81,.65],[1.5,77,.6],[2,74,.6]],
      26: [[0,79,.6],[1,82,.6],[2,87,.6],[3,86,.55]],
      27: [[0,85,.55],[2,81,.5],[3,76,.4]],
      // distant music box in the intro
      2: [[2,74,.35]], 5: [[0,81,.35],[2,77,.3]], 6: [[1,74,.3],[3,82,.35]],
    };

    drone(); wind();
    PROG.forEach((name, bar) => {
      const t = bar * BAR, ch = CH[name];
      const sec = bar < 8 ? 'A' : bar < 16 ? 'B' : bar < 24 ? 'C' : 'D';

      // Pads (they swell in through the intro)
      if (sec === 'A' && bar >= 4) pad(t, BAR, ch.pad, 0.028 + (bar - 4) * 0.006, 500);
      if (sec === 'B') pad(t, BAR, ch.pad, 0.05, 750);
      if (sec === 'C') pad(t, BAR, ch.pad.concat(ch.pad[0] + 12), 0.055, 1000);
      if (sec === 'D') pad(t, BAR, ch.pad, 0.042, 600);

      // Bass
      if (sec === 'B') fmBass(t, ch.root, BAR * 0.95, 0.12);
      if (sec === 'C') {
        const r = ch.root - 12 >= 30 ? ch.root - 12 : ch.root;
        [0, 0, 1, 0, 0, 0, 3, 1].forEach((iv, i) => fmBass(t + i * 0.5, r + iv, 0.45, i % 4 === 0 ? 0.24 : 0.17));
      }
      if (sec === 'D' && bar < 27) fmBass(t, ch.root, BAR * 0.9, 0.09);

      // Drums
      if (sec === 'A' && (bar === 3 || bar === 7)) timpani(t, 38, 0.38);
      if (sec === 'B' && bar % 4 === 0) timpani(t, 38, 0.45);
      if (sec === 'B' && bar === 15) { timpani(t + 2, 45, 0.3); timpani(t + 3, 45, 0.4); }
      if (sec === 'C') { timpani(t, ch.root - 12 < 33 ? ch.root : ch.root - 12, 0.55); timpani(t + 2, 38, 0.35); }
      if (bar === 27) { timpani(t + 2, 45, 0.28); timpani(t + 3, 45, 0.36); timpani(t + 3.5, 45, 0.44); }

      // Melody
      for (const [b, m, v = 1] of MELODY[bar] || []) {
        celesta(t + b * BEAT, m, (sec === 'C' ? 0.16 : 0.24) * v, (rand() - 0.5) * 0.5);
      }
    });

    // Cave drips, scattered, never right at the loop point
    for (let t = 0.7; t < LOOP - 0.5; t += 1.2 + rand() * 2.8) drip(t, rand() * 1.6 - 0.8, 0.05 + rand() * 0.06);

    // ---- Render and fold the tail onto the start → seamless loop ------------
    const r = await oc.startRendering();
    const n = Math.round(LOOP * SR), tail = r.length - n;
    const loopBuf = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: SR });
    let peak = 0;
    const chans = [0, 1].map(c => {
      const src = r.getChannelData(c), d = new Float32Array(n);
      d.set(src.subarray(0, n));
      for (let i = 0; i < tail; i++) d[i] += src[n + i];
      for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
      return d;
    });
    const norm = peak > 0 ? 0.89 / peak : 1; // ≈ -1 dBFS
    chans.forEach((d, c) => { for (let i = 0; i < n; i++) d[i] *= norm; loopBuf.copyToChannel(d, c); });
    return loopBuf;
  }

  // Dark, long cave impulse response: early reflections + a tail that loses its highs
  function caveImpulse(oc, seconds, rand) {
    const len = Math.floor(seconds * SR), ir = oc.createBuffer(2, len, SR);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let y = 0;
      const pre = Math.floor(0.035 * SR);
      for (let i = pre; i < len; i++) {
        const t = (i - pre) / SR;
        const k = 0.55 * Math.exp(-t * 1.6) + 0.05; // darker as it decays
        y += k * ((rand() * 2 - 1) - y);
        d[i] = y * Math.exp(-t * 6.9 / seconds) * 2.2;
      }
      for (const [tt, a] of [[0.051, 0.5], [0.083, 0.35], [0.127, 0.3], [0.171, 0.22]]) d[Math.floor((tt + c * 0.007) * SR)] += a;
    }
    return ir;
  }

  // ---- Toggle -------------------------------------------------------------
  function setUI(on) {
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Mute soundtrack' : 'Play soundtrack');
  }

  // Render ahead of time once the page is idle (offline rendering runs off the main thread),
  // so the music is usually ready before anyone clicks. Hover/focus start it early if needed.
  let renderPromise = null;
  const ensureRendered = () => {
    if (!renderPromise) {
      const t0 = performance.now();
      renderPromise = renderSoundtrack().then(b => { buffer = b; btn.dataset.renderMs = Math.round(performance.now() - t0); return b; });
      renderPromise.catch(() => { renderPromise = null; }); // allow a retry after a failure
    }
    return renderPromise;
  };
  const idle = window.requestIdleCallback || (cb => setTimeout(cb, 1500));
  window.addEventListener('load', () => idle(() => ensureRendered(), { timeout: 4000 }));
  btn.addEventListener('pointerenter', ensureRendered, { once: true });
  btn.addEventListener('focus', ensureRendered, { once: true });

  // The live AudioContext exists ONLY while music is audible (plus the fade-out).
  // Stopping closes it, which releases the OS audio stream and the audio thread entirely;
  // a suspended context can keep the output stream open.
  let offset = 0;      // loop position (s) to resume from
  let startedAt = 0;   // actx.currentTime when the current source started
  let stopTimer = 0;

  function makeContext() {
    // Run the graph at the buffer's own 22 kHz rate (no per-sample resampling in the graph)
    // and ask for large output buffers: fewer audio-thread wake-ups, lower CPU.
    const AC = window.AudioContext || window.webkitAudioContext;
    try { return new AC({ sampleRate: SR, latencyHint: 'playback' }); }
    catch { return new AC(); }
  }

  function teardown() {
    clearTimeout(stopTimer); stopTimer = 0;
    if (!actx) return;
    const ctx = actx;
    if (source) {
      offset = (offset + ctx.currentTime - startedAt) % buffer.duration;
      try { source.stop(); } catch {}
      source.disconnect();
      source = null;
    }
    gain.disconnect();
    actx = null; gain = null;
    ctx.close().catch(() => {});
  }

  async function toggle() {
    if (busy) return;
    if (!playing) {
      busy = true; btn.setAttribute('aria-busy', 'true');
      clearTimeout(stopTimer); stopTimer = 0; // a pending stop must not kill this play
      try {
        if (!actx) {
          actx = makeContext();
          gain = actx.createGain(); gain.gain.value = 0; gain.connect(actx.destination);
        }
        const ctx = actx;
        await ctx.resume(); // must happen inside the click
        if (!buffer) await ensureRendered();
        if (ctx !== actx) return; // page was hidden / torn down while we waited
        if (!source) {
          source = ctx.createBufferSource();
          source.buffer = buffer; source.loop = true;
          source.connect(gain);
          startedAt = ctx.currentTime;
          source.start(startedAt, offset);
        }
        const now = ctx.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0.7, now + 2);
        playing = true; setUI(true);
      } catch (err) {
        console.error('Soundtrack failed', err);
        playing = false; setUI(false);
        teardown();
      } finally {
        busy = false; btn.removeAttribute('aria-busy');
      }
    } else {
      playing = false; setUI(false);
      const now = actx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.6);
      clearTimeout(stopTimer);
      stopTimer = setTimeout(() => { if (!playing) teardown(); }, 700);
    }
  }
  btn.addEventListener('click', toggle);

  // Leaving the page (close, navigate, or going into the back/forward cache):
  // drop the audio stream immediately instead of relying on the browser to reap it.
  window.addEventListener('pagehide', () => { playing = false; setUI(false); teardown(); });
})();
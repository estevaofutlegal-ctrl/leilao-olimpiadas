// Sons criados na hora pelo navegador, sem arquivos de audio.
const Som = (() => {
  let ctx, ligado = true;
  try { ligado = localStorage.leilaoSom !== '0'; } catch {}
  const abrir = () => { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); } if (ctx && ctx.state === 'suspended') ctx.resume(); };
  addEventListener('pointerdown', abrir); addEventListener('keydown', abrir);
  function nota(f, em, dur, vol = .12, tipo = 'triangle', ate) {
    const t = ctx.currentTime + em, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + .02);
  }
  function ruido(em, dur, vol, freq, sobe) {
    const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const x = i / n; d[i] = (Math.random() * 2 - 1) * (sobe ? Math.min(1, x * 6) * (1 - x) : (1 - x) ** 2); }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .7; g.gain.value = vol; s.connect(f).connect(g).connect(ctx.destination); s.start(ctx.currentTime + em);
  }
  const batida = em => { nota(190, em, .12, .4, 'triangle', 80); ruido(em, .06, .7, 1400); };
  const apito = (em, dur) => { for (let i = 0; i < dur * 22; i++) nota(i % 2 ? 2350 : 2180, em + i / 22, .06, .05, 'square'); };
  const SONS = {
    carta: () => ruido(0, .13, .4, 2400),
    lance: () => { nota(660, 0, .1, .1); nota(990, .06, .16, .1); },
    rival: () => nota(440, 0, .12, .07),
    passaram: () => { nota(420, 0, .18, .13, 'sawtooth', 300); nota(300, .14, .24, .11, 'sawtooth', 210); },
    martelo: () => { batida(0); batida(.22); },
    meu: () => { batida(0); [659, 784, 1046].forEach((f, i) => nota(f, .22 + i * .1, .4, .12)); },
    apito: () => apito(0, .45), fimjogo: () => { apito(0, .2); apito(.32, .2); apito(.64, .6); },
    gol: () => { ruido(0, 2.4, .55, 900, true); ruido(.05, 2.2, .3, 2100, true); [392, 523, 659, 784].forEach((f, i) => nota(f, i * .09, .5, .09)); },
    uh: () => ruido(0, .9, .32, 600, true),
    chute: () => { nota(140, 0, .14, .4, 'sine', 55); ruido(0, .07, .5, 900); },
    zoa: () => { nota(520, 0, .09, .09, 'square'); nota(390, .1, .16, .09, 'square', 300); },
    tique: () => nota(1000, 0, .05, .05, 'square'),
    vez: () => { nota(587, 0, .3, .13); nota(880, .13, .5, .13); },
    festa: () => { [523, 523, 523, 698, 880, 1046].forEach((f, i) => nota(f, [0, .12, .24, .36, .54, .72][i], .5, .13)); ruido(.3, 3, .45, 1000, true); },
  };
  return {
    toca(k) { if (ligado && ctx && ctx.state === 'running') SONS[k](); },
    get ligado() { return ligado; },
    troca() { ligado = !ligado; try { localStorage.leilaoSom = ligado ? '1' : '0'; } catch {} abrir(); return ligado; },
  };
})();

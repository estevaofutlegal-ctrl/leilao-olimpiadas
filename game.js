// Regras do jogo. Nao sabe nada de internet: recebe jogadas e o relogio, devolve o estado.
const D = require('./public/dados.js');
const FRASES = require('./narra.js');
const LOTE = 16000, MAIS = 3000, VENDIDO = 2800, ESCALA = 30000, CHUTE = 10000, VOO = 1150, REVELA = 2700;
const RITMO = { grupo: 2200, mata: 3200 }, INTERVALO = 6000, ENTRE = 7000, CALMA = 2500;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

class Jogo {
  // times: [{id, nome, time, sigla, cor, cor2, padrao, bot}]
  constructor({ times, jogadores, formato, agora, sorte = Math.random }) {
    this.r = sorte;
    this.js = jogadores.map((j, i) => ({ ...j, id: i }));
    this.ps = times.map(t => ({ ...t, fora: false, moedas: D.MOEDAS, elenco: [], pronto: false, esc: { formacao: '1-2-1', estilo: 'toque', postura: 'equilibrada', vagas: [] } }));
    this.formato = Jogo.formato(times.length, formato);
    this.fase = 'leilao'; this.ev = 0;
    this.reacoes = []; this.l = { fila: this.mistura(this.js.map(j => j.id)), i: -1, n: 0, hist: [], volta: 1 };
    this.proximo(agora);
  }
  static formato(n, pedido) { return n === 2 || ((n === 4 || n === 8) && pedido === 'mata') ? 'mata' : 'grupo'; }
  static falta(n, js) {
    const gol = js.filter(j => j.pos === 'GOL').length, linha = js.length - gol;
    if (gol < n) return `Para ${n} times, a lista precisa de ${n} goleiros. Ela tem ${gol}.`;
    if (linha < n * 4) return `Para ${n} times, a lista precisa de ${n * 4} jogadores de linha. Ela tem ${linha}.`;
    return null;
  }
  pega(a) { return a[Math.floor(this.r() * a.length)]; }
  mistura(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  p(id) { return this.ps.find(p => p.id === id); }
  auto(p) { return p.bot || p.fora; } // quem caiu ou saiu joga no automatico

  /* ---------- leilao ---------- */
  teto(p) { const v = D.ELENCO - p.elenco.length; return v <= 0 ? 0 : Math.max(0, p.moedas - (v - 1)); }
  temGol(p) { return p.elenco.some(j => j.pos === 'GOL'); }
  cabe(p, j) {
    const v = D.ELENCO - p.elenco.length;
    if (v <= 0) return 'Seu time já está completo.';
    if (j.pos === 'GOL') return this.temGol(p) ? 'Você já tem goleiro.' : null;
    return v === 1 && !this.temGol(p) ? 'Sua última vaga é do goleiro.' : null;
  }
  completo(p) { return p.elenco.length >= D.ELENCO; }
  proximo(agora) {
    const l = this.l;
    for (;;) {
      if (this.ps.every(p => this.completo(p))) return this.iniciaEscala(agora);
      if (++l.i >= l.fila.length) {
        const vendidos = new Set(this.ps.flatMap(p => p.elenco.map(j => j.id)));
        l.fila = this.mistura(this.js.filter(j => !vendidos.has(j.id)).map(j => j.id)); l.i = -1;
        if (++l.volta > 2) { this.completa(l.fila); return this.iniciaEscala(agora); }
        continue;
      }
      const j = this.js[l.fila[l.i]], podem = this.ps.filter(p => !this.cabe(p, j));
      if (!podem.length) continue; // ninguem precisa deste jogador
      Object.assign(l, { j, n: l.n + 1, lance: 0, lider: null, passou: new Set(), ids: new Set(), prox: null, dur: podem.length === 1 ? LOTE / 2 : LOTE, vale: {} });
      l.fim = agora + l.dur; l.botEm = agora + 1400 + this.r() * 1400;
      return;
    }
  }
  completa(fila) { // duas voltas sem fechar os times: o resto entra por 1 moeda
    for (const p of this.ps) for (const id of [...fila]) {
      if (this.completo(p)) break;
      const j = this.js[id]; if (this.cabe(p, j)) continue;
      fila.splice(fila.indexOf(id), 1); p.moedas--; p.elenco.push({ ...j, preco: 1 });
      this.l.hist.push({ nome: j.nome, quem: p.id, preco: 1 });
    }
  }
  lance(pid, m, agora) {
    const l = this.l, p = this.p(pid);
    if (this.fase !== 'leilao' || !p) return 'O leilão já acabou.';
    if (m.lote !== l.n || l.prox || agora >= l.fim) return 'Esse lote já fechou.';
    if (l.ids.has(m.id)) return null; // o mesmo clique nunca conta duas vezes
    const teto = this.teto(p), v = m.mais === 'tudo' ? teto : l.lance + m.mais;
    const erro = this.cabe(p, l.j) || (l.lider === pid && 'O maior lance já é seu.') || (l.passou.has(pid) && 'Você passou neste jogador.')
      || (!(m.mais === 'tudo' || [1, 5, 10].includes(m.mais)) && 'Lance inválido.') || ((v > teto || v <= l.lance) && `Seu limite neste jogador é ${teto}.`);
    if (erro) return erro;
    l.ids.add(m.id); this.cobre(p, v, agora); return null;
  }
  cobre(p, v, agora) {
    const l = this.l; l.lance = v; l.lider = p.id;
    l.fim = Math.min(agora + l.dur, l.fim + MAIS);
    l.botEm = agora + 700 + this.r() * 1500;
    this.apressa(agora);
  }
  passa(pid, lote, agora) {
    const l = this.l, p = this.p(pid);
    if (this.fase !== 'leilao' || !p || lote !== l.n || l.prox || l.lider === pid || l.passou.has(pid)) return false;
    l.passou.add(pid); this.apressa(agora); return true;
  }
  // Ninguem mais pode ou quer cobrir: bate o martelo logo.
  apressa(agora) {
    const l = this.l;
    if (this.ps.some(p => p.id !== l.lider && !l.passou.has(p.id) && !this.cabe(p, l.j) && this.teto(p) > l.lance)) return;
    l.fim = Math.min(l.fim, agora + (l.lider ? 1800 : 700));
  }
  vale(p, j) { // quanto um robo aceita pagar
    const l = this.l; if (p.id in l.vale) return l.vale[p.id];
    let v = 0;
    if (!this.cabe(p, j)) {
      const vagas = D.ELENCO - p.elenco.length, media = p.moedas / vagas;
      const quer = D.FORM[p.esc.formacao].slice(1);
      for (const x of p.elenco) { const i = quer.indexOf(x.pos); if (i >= 0) quer.splice(i, 1); }
      const falta = j.pos === 'GOL' ? 1.1 : quer.includes(j.pos) || j.cheio && j.sec.some(s => quer.includes(s)) ? 1.12 : j.sec.some(s => quer.includes(s)) ? .95 : .5;
      v = media * clamp(.3 + (j.ovr - 78) * .125, .12, 1.8) * falta * (.8 + this.r() * .45);
      v = Math.min(this.teto(p), Math.max(1, Math.round(v)));
    }
    return l.vale[p.id] = v;
  }
  robos(agora) {
    const l = this.l; if (agora < l.botEm) return false;
    l.botEm = agora + 700 + this.r() * 1300;
    const vivos = this.ps.filter(p => this.auto(p) && p.id !== l.lider && !l.passou.has(p.id) && !this.cabe(p, l.j));
    const fora = vivos.filter(p => this.vale(p, l.j) <= l.lance), quer = vivos.filter(p => !fora.includes(p));
    for (const p of fora) l.passou.add(p.id);
    if (quer.length) {
      const p = this.pega(quer), v = this.vale(p, l.j), sobra = v - l.lance;
      const mais = !l.lance ? Math.ceil(v * (.15 + this.r() * .3)) : sobra > 12 ? 2 + Math.floor(this.r() * 5) : 1 + Math.floor(this.r() * 2);
      this.cobre(p, Math.min(v, l.lance + Math.max(1, mais)), agora);
    } else if (fora.length) this.apressa(agora);
    return quer.length + fora.length > 0;
  }
  martelo(agora) {
    const l = this.l, p = l.lider && this.p(l.lider);
    if (p) { p.moedas -= l.lance; p.elenco.push({ ...l.j, preco: l.lance }); }
    l.hist.push({ nome: l.j.nome, quem: p ? p.id : null, preco: p ? l.lance : 0 });
    l.prox = agora + VENDIDO;
    if (p) { l.ultima = { nome: l.j.nome, preco: l.lance, quem: p.id }; this.provoca(p, agora); }
  }

  /* ---------- reacoes ---------- */
  reage(pid, q, agora) { // zoar, reclamar ou elogiar a ultima compra
    const p = this.p(pid), u = this.l.ultima;
    if (this.fase !== 'leilao' || !p || !Object.hasOwn(FRASES.reacoes, q) || agora < (p.calado || 0)) return false;
    p.calado = agora + CALMA;
    const txt = this.pega(FRASES.reacoes[q][!u ? 'geral' : u.quem === pid ? 'dono' : 'outro'])
      .replace(/\{(\w)\}/g, (_, x) => ({ j: u.nome, v: u.preco, m: u.preco === 1 ? 'moeda' : 'moedas', t: this.p(u.quem).time }[x]));
    this.reacoes.push({ n: ++this.ev, em: agora, de: pid, para: u && u.quem !== pid ? u.quem : null, q, txt });
    if (this.reacoes.length > 6) this.reacoes.shift();
    // um robo zoado as vezes responde
    if (!p.bot && u && u.quem !== pid && this.p(u.quem).bot && q !== 'boa' && this.r() < .4) this.deixa = { em: agora + 900 + this.r() * 900, pid: u.quem, q: this.pega(['frio', 'rindo', 'palhaco']) };
    return true;
  }
  provoca(dono, agora) { // de vez em quando um robo comenta a compra
    const l = this.l, justo = D.MOEDAS / D.ELENCO * clamp(.3 + (l.j.ovr - 78) * .125, .12, 1.8), x = l.lance / justo;
    const robos = this.ps.filter(p => p.bot && p !== dono); if (!robos.length || this.r() > .35) return;
    const queria = robos.filter(p => l.vale[p.id] > l.lance * .6);
    const q = x > 1.45 ? this.pega(['rindo', 'palhaco']) : queria.length ? this.pega(['bravo', 'triste', 'frio']) : x < .6 && l.lance > 1 ? 'boa' : null;
    if (q) this.deixa = { em: agora + 700 + this.r() * 1300, pid: this.pega(['bravo', 'triste', 'frio'].includes(q) ? queria : robos).id, q };
  }

  /* ---------- escalacao ---------- */
  melhor(p, formacao) {
    const resto = [...p.elenco];
    return D.FORM[formacao].map(pos => { resto.sort((a, b) => D.nota(b, pos) - D.nota(a, pos)); return resto.shift().id; });
  }
  iniciaEscala(agora) {
    this.fase = 'escala'; this.fimEscala = agora + ESCALA;
    for (const p of this.ps) {
      const soma = f => this.melhor(p, f).reduce((s, id, i) => s + D.nota(p.elenco.find(j => j.id === id), D.FORM[f][i]), 0);
      const f = Object.keys(D.FORM).sort((a, b) => soma(b) - soma(a))[0];
      p.esc = { formacao: f, estilo: p.bot ? this.pega(D.ESTILOS) : 'toque', postura: p.bot ? this.pega(D.POSTURAS) : 'equilibrada', vagas: this.melhor(p, f) };
      p.pronto = p.bot;
    }
  }
  escala(pid, m) {
    const p = this.p(pid); if (!p || !['escala', 'copa'].includes(this.fase)) return false;
    const e = { ...p.esc };
    if (D.ESTILOS.includes(m.estilo)) e.estilo = m.estilo;
    if (D.POSTURAS.includes(m.postura)) e.postura = m.postura;
    if (Object.hasOwn(D.FORM, m.formacao) && m.formacao !== e.formacao) { e.formacao = m.formacao; e.vagas = this.melhor(p, m.formacao); }
    if (Array.isArray(m.vagas)) {
      const v = m.vagas, gol = p.elenco.find(j => j.pos === 'GOL');
      if (v.length !== 5 || new Set(v).size !== 5 || v[0] !== gol.id || !v.every(id => p.elenco.some(j => j.id === id))) return false;
      e.vagas = v.slice();
    }
    p.esc = e; if (this.fase === 'escala' && 'pronto' in m) p.pronto = !!m.pronto;
    return true;
  }
  forca(p) {
    const e = p.esc, v = e.vagas.map((id, i) => D.nota(p.elenco.find(j => j.id === id), D.FORM[e.formacao][i]));
    const pos = D.FORM[e.formacao], frente = v.filter((_, i) => i && pos[i] !== 'FIXO'), tras = v.filter((_, i) => pos[i] === 'FIXO');
    const med = a => a.reduce((s, x) => s + x, 0) / a.length;
    let at = med(frente), df = (med(tras) * 2 + v[0] * 1.5) / 3.5;
    const [a, d] = { '1-2-1': [0, 0], '2-1-1': [-3, 3], '1-1-2': [3, -3] }[e.formacao]; at += a; df += d;
    const [a2, d2] = { toque: [1, 1], contra: [-1, 3], pressao: [3, -1] }[e.estilo]; at += a2; df += d2;
    const [a3, d3] = { ofensiva: [4, -4], equilibrada: [0, 0], defensiva: [-4, 4] }[e.postura]; at += a3; df += d3;
    return { at, df, gol: v[0] };
  }
  // contra-ataque ganha da pressao, pressao ganha do toque, toque ganha do contra-ataque
  static vence(x, y) { return { contra: 'pressao', pressao: 'toque', toque: 'contra' }[x] === y; }

  /* ---------- campeonato ---------- */
  iniciaCopa(agora) {
    this.fase = 'copa';
    const ids = this.mistura(this.ps.map(p => p.id));
    this.c = { fase: this.formato, rod: 0, ms: [], prox: null, podio: null };
    if (this.formato === 'grupo') {
      const roda = ids.length % 2 ? [...ids, null] : ids, n = roda.length;
      for (let r = 0; r < n - 1; r++) {
        for (let i = 0; i < n / 2; i++) { const a = roda[i], b = roda[n - 1 - i]; if (a && b) this.partida(r % 2 ? [b, a] : [a, b], r, 'grupo', `Rodada ${r + 1}`); }
        roda.splice(1, 0, roda.pop());
      }
      this.c.rodGrupo = n - 1;
    } else for (let i = 0; i < ids.length; i += 2) this.partida([ids[i], ids[i + 1]], 0, 'mata', { 2: 'Final', 4: 'Semifinal', 8: 'Quartas de final' }[ids.length]);
    this.apita(agora);
  }
  partida([a, b], rod, fase, nome) { this.c.ms.push({ id: this.c.ms.length, a, b, rod, fase, nome, st: 'espera', g: [0, 0], f: [0, 0], cob: [[], []], ev: [], min: 0, i: 0, pen: null, venc: null }); }
  apita(agora) {
    for (const m of this.c.ms) if (m.rod === this.c.rod) {
      m.st = 'vivo'; m.prox = agora + 2500;
      // tiro livre: 15% de chance por partida, tambem podendo repetir, fora os da quinta falta
      // penalti: 10% de chance de ter; se teve, mais 10% de ter outro, e assim por diante. Mais provavel para quem ataca melhor
      const [x, y] = this.poder(m), vagas = this.mistura([3, 5, 7, 9, 11, 15, 17, 19, 21]); m.planoPen = [];
      while (vagas.length && this.r() < .1) m.planoPen.push({ em: vagas.pop(), lado: this.r() < clamp(.5 + (x - y) / 40, .15, .85) ? 0 : 1 });
      m.planoLivre = []; while (vagas.length && this.r() < .15) m.planoLivre.push({ em: vagas.pop(), lado: this.r() < clamp(.5 + (x - y) / 45, .25, .75) ? 0 : 1 });
    }
    this.c.prox = null;
  }
  poder(m) {
    const A = this.p(m.a), B = this.p(m.b), a = this.forca(A), b = this.forca(B);
    return [a.at - b.df + (Jogo.vence(A.esc.estilo, B.esc.estilo) ? 4 : 0), b.at - a.df + (Jogo.vence(B.esc.estilo, A.esc.estilo) ? 4 : 0)];
  }
  fala(m, tipo, txt, lado, extra) { m.ev.push({ n: ++this.ev, min: m.min, tipo, txt, lado, g: [...m.g], ...extra }); }
  narra(m, tipo, lado, extra = {}) {
    const T = this.p(lado ? m.b : m.a), U = this.p(lado ? m.a : m.b), linha = p => p.esc.vagas.slice(1).map(id => p.elenco.find(j => j.id === id));
    const at = linha(T), pos = D.FORM[T.esc.formacao].slice(1);
    // pivo e alas finalizam mais que o fixo
    const urna = at.flatMap((j, i) => Array({ FIXO: 1, ALA: 3, 'PIVÔ': 5 }[pos[i]]).fill(j));
    const a = this.pega(urna), d = this.pega(linha(U)), g = U.elenco.find(j => j.id === U.esc.vagas[0]);
    const txt = this.pega(FRASES[tipo]).replace(/\{(\w)\}/g, (_, x) => ({ a: a.nome, d: d.nome, g: g.nome, t: tipo === 'gol' ? T.time.toUpperCase() : T.time, u: U.time }[x]));
    this.fala(m, tipo, txt + (extra.fim || ''), lado, tipo === 'gol' ? { autor: a.nome, de: T.id, jid: a.id } : {});
  }
  passo(m, agora) {
    if (m.pen) return this.passoPen(m, agora);
    const i = m.i++, ritmo = RITMO[m.fase], A = this.p(m.a), B = this.p(m.b);
    m.prox = agora + ritmo;
    if (i === 0) return this.fala(m, 'apito', `Bola rolando para ${A.time} e ${B.time}!`, null);
    if (i === 12) { m.min = 20; m.prox = agora + INTERVALO; return this.fala(m, 'apito', 'Intervalo! Hora de ajustar a tática.', null); }
    if (i >= 25) {
      m.min = 40;
      if (m.g[0] !== m.g[1] || m.fase === 'grupo') return this.fim(m, m.g[0] === m.g[1] ? null : m.g[0] > m.g[1] ? m.a : m.b, m.g[0] === m.g[1] ? 'Fim de jogo! Tudo igual.' : 'Fim de jogo!');
      this.fala(m, 'apito', 'Empate! A vaga vai ser decidida nos pênaltis.', null);
      return this.chute(m, 0, agora, true);
    }
    m.min = i < 12 ? Math.round(i * 20 / 12) : Math.min(40, 20 + Math.round((i - 12) * 20 / 12));
    const plano = m.planoPen.find(q => q.em === i);
    if (plano) { const l = plano.lado; this.fala(m, 'penalti', `PÊNALTI para o ${this.p(l ? m.b : m.a).time}!`, l); return this.chute(m, l, agora, false); }
    const falta = m.planoLivre.find(q => q.em === i);
    if (falta) { m.f[1 - falta.lado]++; this.narra(m, 'livre', falta.lado, { fim: ` TIRO LIVRE para o ${this.p(falta.lado ? m.b : m.a).time}!` }); return this.chute(m, falta.lado, agora, false, true); }
    const [x, y] = this.poder(m), lado = this.r() < clamp(.5 + (x - y) / 45, .25, .75) ? 0 : 1, dif = lado ? y : x;
    const gol = clamp(.2 + dif / 100, .09, .34), s = this.r();
    if (s < gol) { m.g[lado]++; return this.narra(m, 'gol', lado); }
    if (s < gol + .24) return this.narra(m, 'chance', lado);
    if (s < gol + .46) return this.narra(m, 'defesa', lado);
    if (s < gol + .56) return this.narra(m, 'escanteio', lado);
    const f = ++m.f[1 - lado];
    if (f % 5) return this.narra(m, 'falta', lado, { fim: f % 5 === 4 ? ' Na próxima, tem tiro livre!' : '' });
    this.fala(m, 'livre', `QUINTA FALTA! TIRO LIVRE para o ${this.p(lado ? m.b : m.a).time}!`, lado); this.chute(m, lado, agora, false, true);
  }
  fim(m, venc, txt) { m.st = 'fim'; m.venc = venc; m.pen = null; this.fala(m, 'fim', txt, null); }

  /* ---------- penaltis e tiros livres ---------- */
  // no tiro livre sao so tres lados e ainda tem a barreira
  cantos(k) { return k.livre ? D.LADOS : D.ZONAS; }
  chute(m, lado, agora, disputa, livre = false) {
    const T = this.p(lado ? m.b : m.a), G = this.p(lado ? m.a : m.b), pos = D.FORM[T.esc.formacao];
    const ordem = T.esc.vagas.map((id, i) => ({ j: T.elenco.find(x => x.id === id), n: D.nota(T.elenco.find(x => x.id === id), pos[i]) })).slice(1).sort((a, b) => b.n - a.n);
    const c = ordem[disputa ? m.cob[lado].length % ordem.length : 0], g = G.elenco.find(j => j.id === G.esc.vagas[0]);
    m.pen = { id: ++this.ev, disputa, livre, barra: false, lado, bate: T.id, pega: G.id, j: c.j, nota: c.n, g, esc: {}, fim: agora + CHUTE, vai: false, res: null };
    for (const p of [T, G]) if (this.auto(p)) m.pen.esc[p.id] = this.pega(this.cantos(m.pen));
    m.prox = m.pen.fim; if (Object.keys(m.pen.esc).length === 2) m.prox = agora + 2200;
  }
  zona(pid, mid, z, agora) {
    const m = this.fase === 'copa' && this.c.ms.find(x => x.id === mid), k = m && m.pen;
    if (!k || k.vai || agora >= k.fim || !this.cantos(k).includes(z) || (pid !== k.bate && pid !== k.pega) || k.esc[pid]) return false;
    k.esc[pid] = z; if (Object.keys(k.esc).length === 2) m.prox = Math.min(m.prox, agora + 600);
    return true;
  }
  passoPen(m, agora) {
    const k = m.pen, T = this.p(k.bate), G = this.p(k.pega);
    if (!k.vai) { // as escolhas aparecem e a bola parte; o placar so muda quando ela chega. Quem nao escolheu vai em qualquer canto
      k.esc[k.bate] ||= this.pega(this.cantos(k)); k.esc[k.pega] ||= this.pega(this.cantos(k));
      // a barreira pega de 8% a 32% dos chutes que enganaram o goleiro: quem tem nota maior erra menos
      k.barra = k.livre && k.esc[k.bate] !== k.esc[k.pega] && this.r() < clamp(.2 - (k.nota - 82) * .015, .08, .32);
      k.vai = true; m.prox = agora + VOO; return;
    }
    if (!k.res) { // nao existe chute para fora: so nao e gol se o goleiro pular no mesmo canto
      const gol = k.esc[k.bate] !== k.esc[k.pega] && !k.barra; k.res = gol ? 'gol' : k.barra ? 'barreira' : 'defesa';
      if (k.disputa) m.cob[k.lado].push(gol ? 1 : 0); else if (gol) m.g[k.lado]++;
      const [x, y] = this.pens(m), placar = k.disputa ? ` Pênaltis: ${x} a ${y}.` : '';
      this.fala(m, gol ? 'gol' : 'defesa', (gol ? (k.livre ? `GOL! ${k.j.nome} passa pela barreira e marca para o ${T.time}!` : `GOL! ${k.j.nome} converte para o ${T.time}!`) : k.barra ? `NA BARREIRA! ${k.j.nome} bate e a bola não passa.` : `DEFENDEU ${k.g.nome}! Pegou a cobrança de ${k.j.nome}.`) + placar, k.lado, gol && !k.disputa ? { autor: k.j.nome, de: T.id, jid: k.j.id, pen: 1 } : { pen: 1 });
      m.prox = agora + REVELA; return;
    }
    m.pen = null;
    if (!k.disputa) { m.prox = agora + 1200; return; }
    const v = Jogo.decide(m.cob);
    if (v !== null) { const [x, y] = this.pens(m); return this.fim(m, v ? m.b : m.a, `Acabou! ${this.p(v ? m.b : m.a).time} vence nos pênaltis por ${Math.max(x, y)} a ${Math.min(x, y)}!`); }
    this.chute(m, 1 - k.lado, agora, true);
  }
  pens(m) { return m.cob.map(c => c.reduce((s, x) => s + x, 0)); }
  static decide([a, b]) { // 0, 1 ou null se ainda nao decidiu
    const s = c => c.reduce((t, x) => t + x, 0), x = s(a), y = s(b);
    if (a.length <= 5 && b.length <= 5) { if (x > y + 5 - b.length) return 0; if (y > x + 5 - a.length) return 1; return null; }
    return a.length === b.length && x !== y ? (x > y ? 0 : 1) : null;
  }

  tabela() {
    const t = this.ps.map(p => ({ id: p.id, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, pts: 0 }));
    for (const m of this.c.ms) if (m.fase === 'grupo' && m.st !== 'espera') [[m.a, 0], [m.b, 1]].forEach(([id, l]) => {
      const x = t.find(r => r.id === id), a = m.g[l], b = m.g[1 - l];
      x.j++; x.gp += a; x.gc += b; if (a > b) { x.v++; x.pts += 3; } else if (a === b) { x.e++; x.pts++; } else x.d++;
    });
    return t.sort((a, b) => b.pts - a.pts || (b.gp - b.gc) - (a.gp - a.gc) || b.gp - a.gp);
  }
  avanca(agora) {
    const c = this.c, da = c.ms.filter(m => m.rod === c.rod), venc = da.map(m => m.venc), perd = da.map(m => m.venc === m.a ? m.b : m.a);
    c.rod++;
    if (c.fase === 'grupo') {
      if (c.rod < c.rodGrupo) return this.apita(agora);
      const t = this.tabela().map(x => x.id); c.fase = 'mata'; c.classif = t.slice(0, t.length === 3 ? 2 : 4);
      if (t.length === 3) { this.partida([t[0], t[1]], c.rod, 'mata', 'Final'); c.bronze = t[2]; }
      else { this.partida([t[0], t[3]], c.rod, 'mata', 'Semifinal'); this.partida([t[1], t[2]], c.rod, 'mata', 'Semifinal'); }
      return this.apita(agora);
    }
    if (da[0].nome === 'Final') {
      const br = da.find(m => m.nome === 'Disputa do bronze');
      c.podio = [venc[0], perd[0], br ? br.venc : c.bronze || null]; this.fase = 'fim'; return;
    }
    if (da.length === 4) { this.partida([venc[0], venc[1]], c.rod, 'mata', 'Semifinal'); this.partida([venc[2], venc[3]], c.rod, 'mata', 'Semifinal'); }
    else { this.partida(venc, c.rod, 'mata', 'Final'); this.partida(perd, c.rod, 'mata', 'Disputa do bronze'); }
    this.apita(agora);
  }
  artilharia() {
    const g = new Map();
    for (const m of this.c.ms) for (const e of m.ev) if (e.autor) { const x = g.get(e.jid) || { nome: e.autor, de: e.de, n: 0 }; x.n++; g.set(e.jid, x); }
    return [...g.values()].sort((a, b) => b.n - a.n).slice(0, 5);
  }

  /* ---------- relogio ---------- */
  // Avanca tudo que venceu ate agora. Devolve true se algo mudou.
  tique(agora) {
    let mudou = false;
    if (this.fase === 'leilao') {
      const l = this.l, d = this.deixa;
      if (d && agora >= d.em) { this.deixa = null; if (this.reage(d.pid, d.q, agora)) mudou = true; }
      if (l.prox) { if (agora >= l.prox) { this.proximo(agora); mudou = true; } }
      else if (agora >= l.fim) { this.martelo(agora); mudou = true; }
      else if (this.robos(agora)) mudou = true;
    } else if (this.fase === 'escala') {
      if (agora >= this.fimEscala || this.ps.every(p => p.pronto || this.auto(p))) { this.iniciaCopa(agora); mudou = true; }
    } else if (this.fase === 'copa') {
      const c = this.c, da = c.ms.filter(m => m.rod === c.rod);
      for (const m of da) if (m.st === 'vivo' && agora >= m.prox) { this.passo(m, agora); mudou = true; }
      if (da.every(m => m.st === 'fim')) {
        if (!c.prox) { c.prox = agora + ENTRE; mudou = true; }
        else if (agora >= c.prox) { this.avanca(agora); mudou = true; }
      }
    }
    return mudou;
  }

  /* ---------- o que cada um ve ---------- */
  visao(pid) {
    const v = { fase: this.fase, formato: this.formato, ps: this.ps.map(p => {
      const { id, nome, time, sigla, cor, cor2, padrao, bot, fora, moedas, elenco, pronto } = p;
      // a tatica dos outros so aparece depois da escalacao
      return { id, nome, time, sigla, cor, cor2, padrao, bot, fora, moedas, elenco, pronto, esc: this.fase === 'escala' && id !== pid ? null : p.esc };
    }) };
    if (this.fase === 'leilao') {
      const l = this.l, eu = this.p(pid);
      v.l = { n: l.n, j: l.j, lance: l.lance, lider: l.lider, fim: l.fim, dur: l.dur, vendido: !!l.prox, passou: [...l.passou], hist: l.hist.slice(-12), total: this.js.length, repesca: l.volta > 1, teto: eu ? this.teto(eu) : 0, naoCabe: eu ? this.cabe(eu, l.j) : null, ultima: l.ultima || null, reacoes: this.reacoes };
    }
    if (this.fase === 'escala') v.fim = this.fimEscala;
    if (this.fase === 'copa' || this.fase === 'fim') {
      const c = this.c;
      v.c = { fase: c.fase, rod: c.rod, prox: c.prox, podio: c.podio, classif: c.classif || null, tabela: this.formato === 'grupo' ? this.tabela() : null, artilharia: this.artilharia(),
        ms: c.ms.map(m => {
          const o = { id: m.id, a: m.a, b: m.b, rod: m.rod, fase: m.fase, nome: m.nome, st: m.st, g: m.g, f: m.f, min: m.min, venc: m.venc, cob: m.cob };
          if (m.rod === c.rod) o.ev = m.ev.slice(-30);
          if (m.pen) { const k = m.pen; o.pen = { id: k.id, disputa: k.disputa, livre: k.livre, barra: k.vai && k.barra, lado: k.lado, bate: k.bate, pega: k.pega, j: k.j.nome, g: k.g.nome, nota: k.j.ovr, fim: k.fim, vai: k.vai, res: k.res, n: m.cob[0].length + m.cob[1].length, foi: Object.keys(k.esc), esc: k.vai ? k.esc : pid in k.esc ? { [pid]: k.esc[pid] } : {} }; }
          return o;
        }) };
    }
    return v;
  }
}
module.exports = { Jogo, D };

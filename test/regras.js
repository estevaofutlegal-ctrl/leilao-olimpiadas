const assert = require('assert'), { Jogo, D } = require('../game');
const times = (n, gente = 0) => D.TIMES.slice(0, n).map((t, i) => ({ id: 't' + i, nome: 'P' + i, ...t, time: t.nome, bot: i >= gente }));
const novo = (n, gente, op = {}) => new Jogo({ times: times(n, gente), jogadores: D.JOGADORES, formato: op.formato, agora: 0, sorte: op.sorte });
const ate = (g, t0, f, max = 3e7) => { let t = t0; while (!f() && t < max) { t += 100; g.tique(t); } assert(f(), 'nao chegou la'); return t; };

{ // lances
  const g = novo(3, 3); g.l.j = D.JOGADORES.map((j, i) => ({ ...j, id: i })).find(j => j.pos === 'ALA'); const n = g.l.n;
  assert.equal(g.lance('t0', { lote: n, mais: 5, id: 'a' }, 100), null); assert.equal(g.l.lance, 5);
  assert.equal(g.lance('t0', { lote: n, mais: 5, id: 'a' }, 100), null); assert.equal(g.l.lance, 5, 'mesmo clique nao conta duas vezes');
  assert.match(g.lance('t0', { lote: n, mais: 1, id: 'b' }, 100), /seu/);
  assert.match(g.lance('t1', { lote: n, mais: 3, id: 'c' }, 100), /inválido/);
  assert.match(g.lance('t1', { lote: n + 1, mais: 1, id: 'c' }, 100), /fechou/);
  assert.equal(g.lance('t1', { lote: n, mais: 'tudo', id: 'd' }, 15900), null); assert.equal(g.l.lance, 96, 'reserva 4 moedas');
  assert.equal(g.l.fim, 15900 + 1800, 'ninguem cobre 96: martelo logo');
  assert.match(g.lance('t2', { lote: n, mais: 1, id: 'e' }, 16000), /limite/);
  assert.match(g.lance('t2', { lote: n, mais: 1, id: 'f' }, 20000), /fechou/);
  g.tique(17700); assert.equal(g.p('t1').moedas, 4); assert.equal(g.p('t1').elenco.length, 1); assert(g.l.prox);
}
{ // +3 s por lance, sem passar do tempo cheio; todos passam = fecha
  const g = novo(3, 3), n = g.l.n; g.lance('t0', { lote: n, mais: 1, id: 'a' }, 10000); assert.equal(g.l.fim, 19000);
  g.lance('t1', { lote: n, mais: 1, id: 'b' }, 10001); g.lance('t0', { lote: n, mais: 1, id: 'c' }, 10002); g.lance('t1', { lote: n, mais: 1, id: 'd' }, 10003); assert.equal(g.l.fim, 10003 + 16000);
  assert(g.passa('t0', n, 10004)); assert(!g.passa('t1', n, 10004), 'lider nao passa'); assert(g.passa('t2', n, 10005)); assert.equal(g.l.fim, 10005 + 1800);
}
{ // goleiro: no maximo um, e a ultima vaga e dele
  const g = novo(2, 2), p = g.ps[0], gol = g.js.find(j => j.pos === 'GOL'), ala = g.js.find(j => j.pos === 'ALA');
  p.elenco = g.js.filter(j => j.pos === 'ALA').slice(0, 4); assert.match(g.cabe(p, ala), /goleiro/); assert.equal(g.cabe(p, gol), null);
  p.elenco = [gol]; assert.match(g.cabe(p, gol), /já tem/);
}
{ // segunda posicao: 3 a menos, ou a mesma nota para quem rende igual
  const j = n => D.JOGADORES.find(x => x.nome === n);
  assert.equal(D.nota(j('Piro'), 'FIXO'), 89); assert.equal(D.nota(j('Piro'), 'PIVÔ'), 89); assert.equal(D.nota(j('Robinho'), 'ALA'), 88); assert.equal(D.nota(j('Robinho'), 'PIVÔ'), 76);
  assert.equal(D.nota(j('Latão'), 'ALA'), 80); assert.equal(j('Beicin').ovr, 88); assert.equal(j('Paulinho Fofinho').time, 'Êxito'); assert.equal(j('Paulinho Fofinho').ovr, 50);
}
{ // penaltis
  const d = Jogo.decide; assert.equal(d([[1, 1, 1], [0, 0]]), null); assert.equal(d([[1, 1, 1], [0, 0, 0]]), 0); assert.equal(d([[0, 0, 0], [1, 1, 1]]), 1);
  assert.equal(d([[1, 1, 1, 1, 1], [1, 1, 1, 1, 1]]), null); assert.equal(d([[1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1]]), null); assert.equal(d([[1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 0]]), 0);
  assert.equal(d([[1, 1, 1, 1, 0], [1, 1, 1, 1]]), null); assert.equal(d([[1, 1, 1, 1, 0], [1, 1, 1, 1, 1]]), 1);
}
{ // escolha secreta do penalti e escalacao
  const g = novo(2, 2); let t = ate(g, 0, () => g.fase === 'escala'); assert(g.ps.every(p => g.completo(p)), 'ninguem deu lance: completa sozinho');
  assert.equal(g.visao('t0').ps[1].esc, null, 'tatica do rival escondida'); assert(g.visao('t0').ps[0].esc);
  const p = g.ps[0]; assert(g.escala('t0', { formacao: '1-1-2', estilo: 'pressao', postura: 'ofensiva' })); assert.equal(p.esc.formacao, '1-1-2');
  assert(!g.escala('t0', { vagas: [...p.esc.vagas].reverse() }), 'goleiro fica no gol'); assert(!g.escala('t0', { vagas: [p.esc.vagas[0], 1, 1, 2, 3] }));
  const v = [...p.esc.vagas]; [v[1], v[4]] = [v[4], v[1]]; assert(g.escala('t0', { vagas: v })); g.escala('t0', { pronto: true }); g.escala('t1', { pronto: true });
  t += 100; g.tique(t); assert.equal(g.fase, 'copa'); const m = g.c.ms[0]; assert.equal(m.nome, 'Final');
  g.chute(m, 0, t, true); assert(g.zona(m.a, 0, 'se', t)); assert(!g.zona(m.a, 0, 'sd', t), 'nao troca'); assert(!g.zona('x', 0, 'sd', t));
  assert.deepEqual(g.visao(m.b).c.ms[0].pen.esc, {}, 'escolha do rival escondida'); assert.deepEqual(g.visao(m.b).c.ms[0].pen.foi, [m.a]);
  assert(g.zona(m.b, 0, 'id', t)); g.tique(t + 600); assert(m.pen.vai && !m.pen.res, 'bola no ar'); assert.deepEqual(m.g, [0, 0]); assert(!g.zona(m.a, 0, 'sd', t + 700)); assert.equal(Object.keys(g.visao('espia').c.ms[0].pen.esc).length, 2);
  g.tique(t + 1800); assert.equal(m.pen.res, 'gol', 'cantos diferentes'); assert.deepEqual(m.cob, [[1], []]);
  for (const [x, y, r] of [['se', 'se', 'defesa'], ['meio', 'meio', 'defesa'], ['id', 'meio', 'gol']]) { m.cob = [[], []]; g.chute(m, 1, t, true); g.zona(m.b, 0, x, t); g.zona(m.a, 0, y, t); g.passoPen(m, t); g.passoPen(m, t); assert.equal(m.pen.res, r); assert.deepEqual(m.cob, [[], [r === 'gol' ? 1 : 0]]); }
  g.chute(m, 0, t, true); g.passoPen(m, t); assert(D.ZONAS.includes(m.pen.esc[m.a]) && D.ZONAS.includes(m.pen.esc[m.b]), 'sem escolha: canto sorteado');
}
{ // tiro livre: tres lados, defesa no mesmo lado, barreira so quando o goleiro errou
  const g = novo(2, 2); let t = ate(g, 0, () => g.fase === 'copa'); const m = g.c.ms[0], cont = { gol: 0, defesa: 0, barreira: 0 };
  for (let i = 0; i < 3000; i++) {
    g.chute(m, 0, t, false, true); assert(!g.zona(m.a, 0, 'se', t), 'canto alto nao vale'); const x = D.LADOS[i % 3], y = D.LADOS[Math.floor(i / 3) % 3];
    assert(g.zona(m.a, 0, x, t)); assert(g.zona(m.b, 0, y, t)); g.passoPen(m, t); const antes = [...m.g], v = g.visao(m.a).c.ms[0].pen; assert.equal(v.barra, m.pen.barra); g.passoPen(m, t);
    cont[m.pen.res]++; if (x === y) assert.equal(m.pen.res, 'defesa'); else assert.notEqual(m.pen.res, 'defesa'); assert.equal(m.g[0] - antes[0], m.pen.res === 'gol' ? 1 : 0); g.passoPen(m, t); assert.equal(m.pen, null);
  }
  assert.equal(cont.defesa, 1000); assert(cont.barreira > 120 && cont.barreira < 700); assert(cont.gol / 3000 < .63, 'mais dificil que o penalti');
}
{ // reacoes
  const g = novo(3, 3), l = g.l; assert(g.reage('t0', 'rindo', 0)); assert.equal(g.reacoes[0].para, null); assert(!g.reage('t0', 'rindo', 1000), 'calma'); assert(!g.reage('t1', 'constructor', 0)); assert(!g.reage('x', 'rindo', 0));
  l.j = g.js.find(j => j.pos === 'ALA'); g.lance('t1', { lote: l.n, mais: 10, id: 'a' }, 100); g.tique(l.fim); for (const [i, q] of ['rindo', 'palhaco', 'bravo', 'triste', 'boa', 'frio'].entries()) for (let k = 0; k < 9; k++) for (const p of ['t0', 't1']) { g.p(p).calado = 0; assert(g.reage(p, q, 0)); const r = g.reacoes.at(-1); assert.equal(r.para, p === 't0' ? 't1' : null); assert(!/[{}]|undefined/.test(r.txt), r.txt); }
  assert.equal(g.reacoes.length, 6); assert.equal(g.visao('t0').l.reacoes.length, 6);
}
assert.equal(Jogo.formato(3, 'mata'), 'grupo'); assert.equal(Jogo.formato(4, 'mata'), 'mata'); assert.equal(Jogo.formato(2, 'grupo'), 'mata');
assert.match(Jogo.falta(8, D.JOGADORES.filter(j => j.ovr > 85)), /goleiros/); assert.equal(Jogo.falta(8, D.JOGADORES), null);

// campeonatos inteiros com relogio simulado
const N = Number(process.argv[2] || 400), est = { gols: 0, jogos: 0, pen: 0, pen2: 0, bate: 0, pega: 0, livre: 0, lgol: 0, reac: 0, disp: 0, sobra: 0, times: 0, tempo: {}, maisForte: 0, dec: 0, preco: [] };
for (let k = 0; k < N; k++) {
  const n = 2 + k % 7, g = novo(n, k % 3, { formato: k % 2 ? 'mata' : 'grupo' });
  let t = ate(g, 0, () => g.fase !== 'leilao'); const leilao = t; est.reac += g.reacoes.length; (est.tempo[n] ||= []).push(leilao / 60000);
  const ids = g.ps.flatMap(p => p.elenco.map(j => j.id)); assert.equal(new Set(ids).size, n * 5);
  for (const p of g.ps) { assert.equal(p.elenco.filter(j => j.pos === 'GOL').length, 1); assert(p.moedas >= 0); assert.equal(p.moedas, 100 - p.elenco.reduce((s, j) => s + j.preco, 0)); if (p.bot) { est.sobra += p.moedas; est.times++; } }
  t = ate(g, t, () => g.fase === 'fim');
  const { ms, podio } = g.c; assert(podio[0] && podio[1] && podio[0] !== podio[1]); assert.equal(!!podio[2], n > 2); assert.equal(new Set(podio.filter(Boolean)).size, Math.min(n, 3));
  if (g.formato === 'grupo') { const gr = ms.filter(m => m.fase === 'grupo'); assert.equal(gr.length, n * (n - 1) / 2); assert.equal(new Set(gr.map(m => [m.a, m.b].sort().join())).size, gr.length); for (let r = 0; r < g.c.rodGrupo; r++) { const q = gr.filter(m => m.rod === r).flatMap(m => [m.a, m.b]); assert.equal(new Set(q).size, q.length); } }
  for (const m of ms) {
    assert.equal(m.st, 'fim'); if (m.fase === 'mata') assert(m.venc); est.jogos++; est.gols += m.g[0] + m.g[1]; { const q = m.ev.filter(e => e.tipo === 'penalti').length; assert.equal(q, m.planoPen.length); if (q) est.pen++; if (q > 1) est.pen2++; } est.livre += m.ev.filter(e => e.tipo === 'livre').length; for (const e of m.ev) if (e.pen && !/BARREIRA/.test(e.txt)) { est.bate++; if (e.tipo === 'defesa') est.pega++; assert(!/fora/i.test(e.txt)); } if (m.cob[0].length) est.disp++;
    for (const l of [0, 1]) assert.equal(m.ev.filter(e => e.autor && e.lado === l).length, m.g[l], 'todo gol tem autor');
    if (m.venc) { const f = p => { const x = g.forca(g.p(p)); return x.at + x.df; }; est.dec++; if ((f(m.a) >= f(m.b)) === (m.venc === m.a)) est.maisForte++; }
  }
  JSON.stringify(g.visao('t0'));
}
const f = (a, b) => (a / b).toFixed(2);
console.log(`regras: ok (${N} campeonatos). gols/jogo ${f(est.gols, est.jogos)} | jogos com pênalti ${f(est.pen, est.jogos)} (dois ou mais ${(est.pen2 / est.jogos).toFixed(3)}) | pênaltis defendidos ${f(est.pega, est.bate)} | tiros livres por jogo ${f(est.livre, est.jogos)} | disputas ${f(est.disp, est.jogos)} | mais forte vence ${f(est.maisForte, est.dec)} | moedas que sobram por robô ${f(est.sobra, est.times)}`);
console.log('minutos de leilão por nº de times:', Object.entries(est.tempo).map(([n, a]) => n + '=' + (a.reduce((x, y) => x + y) / a.length).toFixed(1)).join(' '));

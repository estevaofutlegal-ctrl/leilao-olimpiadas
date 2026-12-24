// Sobe o servidor com o relogio acelerado e joga com pessoas de mentira.
const assert = require('assert'), { spawn } = require('child_process'), WebSocket = require('ws'), D = require('../public/dados.js');
const PORT = 3977, espera = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname + '/..', env: { ...process.env, PORT, VEL: 40 }, stdio: ['ignore', 'pipe', 'inherit'] });
function cliente(oi) {
  const c = { erros: [], vistos: [], S: null, ws: new WebSocket('ws://localhost:' + PORT) };
  c.tx = o => c.ws.send(JSON.stringify(o));
  c.ws.on('open', () => c.tx(oi)); c.ws.on('error', () => {});
  c.ws.on('message', b => { const m = JSON.parse(b); if (m.t === 'sala') { c.S = m; c.bytes = Math.max(c.bytes || 0, b.length); if (c.joga) c.joga(m); } else if (m.t === 'erro') c.erros.push(m.msg); else if (m.t === 'entrou') { c.chave = m.chave; c.cod = m.cod; c.ver = m.ver; } else if (m.t === 'visto') c.vistos.push(m); else if (m.t === 'lista') c.lista = m; else c[m.t] = true; });
  return c;
}
const quando = async (f, oque, ms = 8000) => { const z = Date.now(); while (!f()) { if (Date.now() - z > ms) throw new Error('demorou: ' + oque); await espera(10); } };
(async () => {
  await new Promise(r => srv.stdout.once('data', r));
  const a = cliente({ t: 'cria', nome: ' Ana ' }); await quando(() => a.S, 'criar'); const cod = a.cod;
  const x = cliente({ t: 'entra', cod: 'ZZZZZ', nome: 'X' }), y = cliente({ t: 'entra', cod, nome: 'ANA' }), z = cliente({ t: 'cria', nome: '  ' });
  await quando(() => x.erros[0] && y.erros[0] && z.erros[0], 'erros'); assert.match(x.erros[0], /não encontrada/); assert.match(y.erros[0], /esse nome/);
  const b = cliente({ t: 'entra', cod: cod.toLowerCase(), nome: 'Bia' }), v = cliente({ t: 'assiste', cod, nome: 'Vera' });
  await quando(() => b.S && v.S && a.S.gente.length === 3, 'entrar'); assert.equal(v.ver, true);
  assert.equal(a.S.vagas.length, 4); assert.equal(a.S.vagas.filter(q => q.bot).length, 2); assert.equal(new Set(a.S.vagas.map(q => q.k)).size, 4);
  // times
  b.tx({ t: 'time', k: 'CBC' }); await quando(() => b.erros.length === 1, 'time repetido'); b.tx({ t: 'time', k: 'TAIS' }); await quando(() => a.S.vagas.some(q => q.nome === 'Bia' && q.k === 'TAIS'), 'troca de time');
  b.tx({ t: 'time', nome: 'cbc', cor: D.CORES[0] }); await quando(() => b.erros.length === 2, 'nome de escola'); b.tx({ t: 'time', nome: 'Pé Quente', cor: D.CORES[4] }); await quando(() => a.S.vagas.some(q => q.time === 'Pé Quente' && q.sigla === 'PEQ'), 'time proprio');
  // so o dono ajusta
  b.tx({ t: 'ajuste', n: 8 }); b.tx({ t: 'comeca' }); b.tx({ t: 'lista', lista: [] }); a.tx({ t: 'ajuste', n: 5 }); await quando(() => a.S.n === 5, 'ajuste'); assert.equal(a.S.formato, 'grupo'); assert(!a.S.jogo);
  a.tx({ t: 'lista', lista: D.JOGADORES.slice(0, 9) }); await quando(() => b.lista && b.lista.v === 1 && a.S.falta, 'lista curta'); a.tx({ t: 'comeca' }); await quando(() => a.erros.length === 1, 'nao comeca');
  a.tx({ t: 'lista', lista: [{ nome: 'X', time: 'Y', pos: 'ZAG', ovr: 80 }] }); await quando(() => a.erros.length === 2, 'posicao invalida'); a.tx({ t: 'lista', lista: null }); await quando(() => a.S.listaV === 0 && !a.S.falta, 'lista padrao');
  a.tx({ t: 'ajuste', n: 8, formato: 'mata' }); await quando(() => a.S.n === 8, 'oito'); assert.equal(a.S.formato, 'mata');
  // 8 pessoas clicando ao mesmo tempo
  const mais = 'CDEFGH'.split('').map(n => cliente({ t: 'entra', cod, nome: n })); await quando(() => a.S.gente.length === 9 && mais.every(c => c.S), 'oito tecnicos');
  const nono = cliente({ t: 'entra', cod, nome: 'Nono' }); await quando(() => nono.S, 'nono'); assert.equal(nono.ver, true, 'nono vai para a torcida');
  a.tx({ t: 'comeca' }); const oito = [a, b, ...mais]; await quando(() => oito.every(c => c.S.jogo), 'comecar');
  const lote = a.S.jogo.l.n; for (let i = 0; i < 6; i++) for (const c of oito) c.tx({ t: 'lance', lote, mais: 1, id: 'q' + i });
  await quando(() => oito.every(c => c.vistos.length === 6), 'todo clique respondido'); const ok = oito.reduce((s, c) => s + c.vistos.filter(k => !k.erro).length, 0);
  await quando(() => a.S.jogo.l.lance === ok || a.S.jogo.l.n !== lote || a.S.jogo.l.vendido, 'lances somados'); assert(ok >= 6);
  a.tx({ t: 'lance', lote, mais: 1, id: 'q0' }); v.tx({ t: 'lance', lote, mais: 1, id: 'w' }); await quando(() => v.vistos.length === 1, 'torcida nao da lance'); assert(v.vistos[0].erro);
  // gente sai: o time segue como robo. A Bia cai e volta.
  for (const c of mais) c.tx({ t: 'sair' }); nono.tx({ t: 'sair' }); await quando(() => a.S.jogo.ps.filter(p => p.fora).length === 6, 'saida');
  b.ws.close(); await quando(() => a.S.jogo.ps.filter(p => p.fora).length === 7, 'queda'); const b2 = cliente({ t: 'volta', cod, chave: b.chave }); await quando(() => b2.S && a.S.jogo.ps.filter(p => p.fora).length === 6, 'volta');
  const joga = c => m => {
    const g = m.jogo; if (!g) return; const eu = g.ps.find(p => p.id === m.eu);
    if (g.fase === 'leilao' && !g.l.vendido && g.l.lider !== m.eu && !g.l.naoCabe) c.tx(g.l.lance < 15 ? { t: 'lance', lote: g.l.n, mais: 5, id: 'z' + g.l.n + '.' + g.l.lance } : { t: 'passa', lote: g.l.n });
    if (g.fase === 'escala' && !eu.pronto) c.tx({ t: 'escala', estilo: 'contra', pronto: true });
    if (g.fase === 'copa') for (const q of g.c.ms) if (q.pen && !q.pen.res && [q.pen.bate, q.pen.pega].includes(m.eu) && !q.pen.foi.includes(m.eu)) c.tx({ t: 'zona', jogo: q.id, z: 'se' });
  };
  a.joga = joga(a); b2.joga = joga(b2);
  await quando(() => a.S.jogo.fase === 'fim', 'fim do campeonato', 60000); assert(a.S.jogo.c.podio[2]);
  await quando(() => v.S.jogo.fase === 'fim', 'torcida ve o fim');
  // dono sai, outro assume e recomeca
  a.joga = b2.joga = null; a.tx({ t: 'sair' }); await quando(() => a.fora && b2.S.dono === b2.S.eu, 'novo dono'); b2.tx({ t: 'denovo' }); await quando(() => !b2.S.jogo && b2.S.vagas, 'de volta a sala');
  v.tx({ t: 'papel', ver: false }); await quando(() => b2.S.vagas.some(q => q.nome === 'Vera'), 'torcida vira tecnico');
  console.log(`online: ok (sala, times, lista, 8 clicando juntos com ${ok} lances aceitos, queda, volta, saída, campeonato inteiro). maior mensagem ${(a.bytes / 1024).toFixed(1)} KB`);
  srv.kill(); process.exit(0);
})().catch(e => { console.error('FALHOU', e.message || e); srv.kill(); process.exit(1); });

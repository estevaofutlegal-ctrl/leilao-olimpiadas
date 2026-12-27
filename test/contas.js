// Contas e podio do dia com o servidor de verdade. Usa um arquivo temporario, ou o banco de TESTE_BANCO.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), WebSocket = require('ws'), { dia, vespera, abreContas, chaveNome } = require('../contas');
const PORT = 3978, arq = path.join(os.tmpdir(), `leilao-contas-${process.pid}.json`), espera = ms => new Promise(r => setTimeout(r, ms));
const env = { ...process.env, PORT, VEL: 40, ...(process.env.TESTE_BANCO ? { DATABASE_URL: process.env.TESTE_BANCO } : { DATABASE_URL: '', CONTAS_ARQUIVO: arq }) };
let srv; const sobe = async () => { srv = spawn(process.execPath, ['server.js'], { cwd: __dirname + '/..', env, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => srv.stdout.once('data', r)); };
function cliente() {
  const c = { erros: [], contas: [], S: null, ws: new WebSocket('ws://localhost:' + PORT) }; c.tx = o => c.ws.send(JSON.stringify(o)); c.pronto = new Promise(r => c.ws.on('open', r)); c.ws.on('error', () => {});
  c.ws.on('message', b => { const m = JSON.parse(b); if (m.t === 'sala') { c.S = m; if (c.joga) c.joga(m); } else if (m.t === 'erro') c.erros.push(m); else if (m.t === 'conta') c.contas.push(m); else c[m.t] = m; }); return c;
}
const quando = async (f, oque, ms = 9000) => { const z = Date.now(); while (!f()) { if (Date.now() - z > ms) throw new Error('demorou: ' + oque); await espera(10); } };
const pede = async (c, o) => { const e = c.erros.length, n = c.contas.length; c.tx(o); await quando(() => c.erros.length > e || c.contas.length > n, JSON.stringify(o.t)); return c.erros.length > e ? c.erros.at(-1).msg : c.contas.at(-1); };
const podio = async () => (await fetch(`http://localhost:${PORT}/podio`)).json();
const joga = c => m => { const g = m.jogo; if (!g) return; if (g.fase === 'leilao' && !g.l.vendido && g.l.lider !== m.eu && !g.l.naoCabe) c.tx({ t: 'passa', lote: g.l.n }); if (g.fase === 'escala' && !g.ps.find(p => p.id === m.eu).pronto) c.tx({ t: 'escala', pronto: true }); };
(async () => {
  // o dia vira a meia-noite de Jatai (3 h da manha em UTC)
  assert.equal(dia(Date.parse('2026-12-28T02:59:59Z')), '2026-12-27'); assert.equal(dia(Date.parse('2026-12-28T03:00:00Z')), '2026-12-28'); assert.equal(vespera('2027-01-01'), '2026-12-31'); assert.equal(chaveNome(' Zé_Leilão '), 'zeleilao');
  assert.equal(abreContas({}).ativo, false);
  await sobe(); const a = cliente(), b = cliente(); await a.pronto; await b.pronto; await quando(() => a.oi, 'oi'); assert.equal(a.oi.contas, true);
  a.tx({ t: 'cria', nome: 'Ana' }); await quando(() => a.erros.length, 'sem conta'); assert(a.erros[0].login);
  const x = 'T' + Date.now().toString(36).slice(-6), A = 'Á' + x, B = 'B' + x, senha = 'segredo1';
  assert.match(await pede(a, { t: 'conta', nova: true, nome: A, senha: '123' }), /6 a 72/); assert.match(await pede(a, { t: 'conta', nova: true, nome: 'Robô', senha }), /robôs/);
  const ca = await pede(a, { t: 'conta', nova: true, nome: A, senha }); assert.equal(ca.nome, A); assert(ca.ficha.length > 40);
  assert.match(await pede(b, { t: 'conta', nova: true, nome: 'a' + x.toUpperCase(), senha }), /já tem dono/); assert.match(await pede(b, { t: 'conta', nome: A, senha: 'errada1' }), /errados/); assert.match(await pede(b, { t: 'conta', nome: 'ninguem' + x, senha }), /errados/);
  await pede(b, { t: 'conta', nova: true, nome: B, senha });
  a.tx({ t: 'cria', nome: 'Falso' }); await quando(() => a.S, 'sala'); assert.equal(a.S.gente[0].nome, A, 'vale o nome da conta'); const cod = a.S.cod;
  // so contra robo: nao vale
  a.joga = joga(a); a.tx({ t: 'ajuste', n: 2 }); a.tx({ t: 'comeca' }); await quando(() => a.S.jogo && a.S.jogo.fase === 'fim', 'fim sozinho', 60000); assert.equal(a.S.vale, false); await espera(300); assert(!(await podio()).hoje.some(p => p.nome === A));
  a.tx({ t: 'denovo' }); await quando(() => !a.S.jogo, 'de novo'); b.tx({ t: 'entra', cod }); await quando(() => b.S && a.S.gente.length === 2, 'b entra'); b.joga = joga(b);
  // a mesma conta em outro aparelho volta para o mesmo lugar
  const a2 = cliente(); await a2.pronto; assert.equal((await pede(a2, { t: 'conta', nome: A.toLowerCase(), senha })).nome, A); a2.tx({ t: 'entra', cod }); await quando(() => a2.S && a.trocou, 'troca de aparelho'); assert.equal(a2.S.gente.length, 2); assert.equal(a2.S.eu, a.S.eu); a2.joga = joga(a2);
  let ouro = {}; for (let k = 0; k < 2; k++) { a2.tx({ t: 'ajuste', n: 2 }); a2.tx({ t: 'comeca' }); await quando(() => a2.S.jogo && a2.S.jogo.fase === 'fim', 'fim a dois', 60000); assert.equal(a2.S.vale, true); const n = a2.S.jogo.ps.find(p => p.id === a2.S.jogo.c.podio[0]).nome; ouro[n] = (ouro[n] || 0) + 1; a2.tx({ t: 'denovo' }); await quando(() => !a2.S.jogo, 'outra'); }
  await espera(400); const confere = async () => { const h = (await podio()).hoje.filter(p => [A, B].includes(p.nome)); assert.equal(h.reduce((s, p) => s + p.o, 0), 2); for (const p of h) { assert.equal(p.o, ouro[p.nome]); assert.equal(p.o + p.p, 2); } assert(h.every((p, i) => !i || h[i - 1].o >= p.o)); }; await confere();
  // reinicia o servidor: conta, sessao e podio continuam
  srv.kill(); await new Promise(r => srv.once('exit', r)); await sobe(); await confere(); const a3 = cliente(); await a3.pronto; assert.equal((await pede(a3, { t: 'ficha', ficha: ca.ficha })).nome, A); assert.equal((await pede(a3, { t: 'deslogar', ficha: ca.ficha })).nome, null); assert.equal((await pede(a3, { t: 'ficha', ficha: ca.ficha })).nome, null); assert.equal((await pede(a3, { t: 'ficha', ficha: 'x' })).nome, null);
  let travou = ''; for (let i = 0; i < 12 && !/10 minutos/.test(travou); i++) travou = await pede(a3, { t: 'conta', nome: A, senha: 'errada' + i }); assert.match(travou, /10 minutos/, 'trava quem chuta senha');
  if (!process.env.TESTE_BANCO) assert(!fs.readFileSync(arq, 'utf8').includes(senha), 'senha nunca fica gravada');
  console.log(`contas: ok (${process.env.TESTE_BANCO ? 'banco' : 'arquivo'}; login, apelido repetido, senha errada, troca de aparelho, pódio, reinício)`); fim(0);
})().catch(e => { console.error('FALHOU', e.stack || e); fim(1); });
function fim(c) { if (srv) srv.kill(); try { fs.unlinkSync(arq); } catch {} process.exit(c); }

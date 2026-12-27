// Fotos dos jogadores com o servidor de verdade: prazo, fila, aprovacao, troca, apagar e limites. TESTE_BANCO usa um Postgres vazio.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), WebSocket = require('ws'), D = require('../public/dados.js'), { leFoto } = require('../fotos');
const PORT = 3979, U = `http://localhost:${PORT}`, arq = path.join(os.tmpdir(), `leilao-fotos-${process.pid}.json`), x = Date.now().toString(36).slice(-6), CHEFE = 'chefe' + x;
const env = { ...process.env, PORT, CHEFE, ...(process.env.TESTE_BANCO ? { DATABASE_URL: process.env.TESTE_BANCO } : { DATABASE_URL: '', CONTAS_ARQUIVO: arq }) };
let srv; const sobe = async () => { srv = spawn(process.execPath, ['server.js'], { cwd: __dirname + '/..', env, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => srv.stdout.once('data', r)); };
const jpeg = (n, w = 400, h = 440) => { const b = Buffer.alloc(300, n); b.set([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3]); return b; };
const conta = nome => new Promise((ok, nao) => { const w = new WebSocket('ws://localhost:' + PORT); w.on('open', () => w.send(JSON.stringify({ t: 'conta', nova: true, nome, senha: 'segredo1' }))); w.on('error', nao); w.on('message', b => { const m = JSON.parse(b); if (m.t === 'erro') nao(new Error(m.msg)); if (m.t === 'conta') { w.close(); ok(m); } }); });
const pede = async (c, o) => (await fetch(U + '/fotos', { method: 'POST', body: JSON.stringify({ ...o, ficha: c && c.ficha }) })).json();
const manda = (c, j, n) => pede(c, { a: 'manda', j, img: jpeg(n).toString('base64') }), ve = async () => (await fetch(U + '/fotos')).json();
(async () => {
  assert(leFoto(jpeg(1).toString('base64'))); for (const r of [null, 'oi', '<svg>', jpeg(1, 4000, 4400).toString('base64'), Buffer.alloc(300, 1).toString('base64'), jpeg(1).toString('base64') + 'A'.repeat(200000)]) assert.equal(leFoto(r), null);
  await sobe(); const ch = await conta(CHEFE), a = await conta('A' + x), b = await conta('B' + x), k = D.JOGADORES.map(D.chaveJ); assert.equal(new Set(k).size, k.length, 'cada jogador tem uma chave so');
  assert.equal(ch.chefe, true); assert.equal(a.chefe, false);
  assert.match((await manda(null, k[0], 1)).erro, /Entre na sua conta/); assert.match((await manda(a, k[0], 1)).erro, /fechado/);
  for (const o of [{ a: 'prazo', horas: 24 }, { a: 'aprova', id: 'x' }]) assert.match((await pede(a, o)).erro, /Só o dono/); assert.match((await pede(ch, { a: 'prazo', horas: 9999 })).erro, /inválido/);
  assert((await pede(ch, { a: 'prazo', horas: 72 })).resta > 71 * 36e5); assert((await ve()).resta > 0);
  assert.match((await manda(a, 'NINGUEM|CBC', 1)).erro, /lista oficial/); assert.match((await pede(a, { a: 'manda', j: k[0], img: 'AAAA' })).erro, /Tente outra/);
  let r = await manda(a, k[0], 1); assert.equal(r.minhas.length, 1); assert.equal(r.espera, undefined, 'so o chefe ve a fila'); await manda(a, k[0], 2); await manda(b, k[0], 3);
  assert.deepEqual((await ve()).fotos, {}, 'nada aparece sem aprovar'); r = await pede(ch, { a: 've' }); assert.equal(r.nEspera, 2, 'mandar de novo troca a que esperava'); assert.equal((await fetch(U + '/foto/' + r.espera[0].id)).status, 404, 'foto na fila nao abre');
  assert.equal(Buffer.from(r.espera[0].img, 'base64')[50], 2); const [f1, f2] = r.espera; r = await pede(ch, { a: 'aprova', id: f1.id }); assert.equal(r.fotos[k[0]], f1.id); assert.equal(r.nEspera, 1);
  const img = await fetch(U + '/foto/' + f1.id); assert.equal(img.headers.get('content-type'), 'image/jpeg'); assert.deepEqual(Buffer.from(await img.arrayBuffer()), jpeg(2));
  assert.match((await pede(b, { a: 'apaga', id: f1.id })).erro, /não é sua/); r = await pede(ch, { a: 'aprova', id: f2.id }); assert.equal(r.fotos[k[0]], f2.id); assert.equal((await fetch(U + '/foto/' + f1.id)).status, 404, 'a antiga saiu');
  for (let i = 1; i <= 6; i++) assert(!(await manda(a, k[i], i)).erro); assert.match((await manda(a, k[7], 1)).erro, /esperando/);
  await pede(ch, { a: 'prazo', horas: 0 }); assert.match((await manda(b, k[8], 1)).erro, /fechado/); r = await manda(ch, k[9], 9); assert(r.fotos[k[9]], 'a do chefe entra na hora, mesmo fechado');
  srv.kill(); await new Promise(z => srv.once('exit', z)); await sobe(); r = await ve(); assert.equal(Object.keys(r.fotos).length, 2, 'continua salvo depois de reiniciar'); assert.equal((await fetch(U + '/foto/' + f2.id)).status, 200);
  assert.equal((await pede(b, { a: 'apaga', id: f2.id })).fotos[k[0]], undefined, 'cada um apaga a sua');
  assert.equal((await fetch(U + '/fotos', { method: 'POST', body: '{' })).status, 400); assert.equal((await fetch(U + '/foto/../server.js')).status, 404);
  console.log(`fotos: ok (${process.env.TESTE_BANCO ? 'banco' : 'arquivo'}; prazo, fila, aprovação, troca, limites, reinício)`); fim(0);
})().catch(e => { console.error('FALHOU', e.stack || e); fim(1); });
function fim(c) { if (srv) srv.kill(); try { fs.unlinkSync(arq); } catch {} process.exit(c); }

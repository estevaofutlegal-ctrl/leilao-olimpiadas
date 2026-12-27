const http = require('http'), fs = require('fs'), path = require('path');
const { randomInt, randomUUID } = require('crypto');
const { WebSocketServer } = require('ws');
const { Jogo, D } = require('./game');
const contas = require('./contas').abreContas();
const fotos = require('./fotos').abreFotos(contas, process.env.CHEFE || 'estevaogoat'); // a conta que abre o envio e aprova as fotos

const PORT = process.env.PORT || 3000;
const VEL = Number(process.env.VEL || 1); // relogio mais rapido, so nos testes
const CARENCIA = 20000 / VEL, MAX = 8, VERMAX = 20;
const salas = new Map();
const zero = Date.now(), agora = () => VEL === 1 ? Date.now() : zero + (Date.now() - zero) * VEL;

const FILES = { '/': 'index.html', '/estilo.css': 'estilo.css', '/dados.js': 'dados.js', '/arte.js': 'arte.js', '/som.js': 'som.js', '/fotos.js': 'fotos.js', '/jogo.js': 'jogo.js' };
const MIME = { html: 'text/html', css: 'text/css', js: 'text/javascript' };
const responde = (res, st, o) => { res.writeHead(st, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
async function rotaFotos(req, res, url) {
  if (!contas.ativo) return responde(res, 200, { fotos: {}, resta: 0 });
  if (url !== '/fotos') {
    const b = await fotos.imagem(url.slice(6)); if (!b) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=604800, immutable' }); return res.end(b);
  }
  if (req.method !== 'POST') return responde(res, 200, await fotos.geral());
  const ip = 'fotos ' + String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();
  if (demais(ip, 600)) return responde(res, 429, { erro: 'Muitos pedidos. Espere 10 minutos.' }); conta1(ip);
  let t = ''; req.setEncoding('latin1'); for await (const p of req) { t += p; if (t.length > 160000) { responde(res, 413, { erro: 'Foto grande demais.' }); return req.destroy(); } }
  let m; try { m = JSON.parse(Buffer.from(t, 'latin1').toString('utf8')); } catch {} if (!m || typeof m !== 'object') return responde(res, 400, { erro: 'Pedido inválido.' });
  const c = typeof m.ficha === 'string' ? await contas.ficha(m.ficha) : null; if (!c) return responde(res, 401, { erro: 'Entre na sua conta para mandar fotos.' });
  const r = await fotos.faz(c, m); responde(res, r.erro ? 400 : 200, r);
}
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/saude') return res.end(`ok, partidas rolando: ${[...salas.values()].filter(r => rolando(r) && r.gente.some(m => m.ws)).length}`); // olhar antes de atualizar o site
  if (url === '/podio') {
    const sai = (st, o) => { res.writeHead(st, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (!contas.ativo) return sai(200, { contas: false });
    return void contas.podio().then(v => sai(200, v), e => { console.error('podio', e.message); sai(503, { contas: true, erro: true }); });
  }
  if (url === '/fotos' || url.startsWith('/foto/')) return void rotaFotos(req, res, url).catch(e => { console.error('fotos', e.message); if (!res.headersSent) responde(res, 503, { erro: 'Não consegui abrir as fotos agora. Tente de novo em instantes.' }); });
  const file = Object.hasOwn(FILES, url) && FILES[url];
  if (!file) { res.writeHead(404); return res.end(); }
  fs.readFile(path.join(__dirname, 'public', file), (e, b) => {
    if (e) { res.writeHead(500); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[file.split('.')[1]] + '; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(b);
  });
});
const wss = new WebSocketServer({ server, maxPayload: 32768 });

const manda = (ws, o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
const erro = (ws, msg) => manda(ws, { t: 'erro', msg });
const limpa = (s, n) => String(s || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
function codigo() {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let c; do c = Array.from({ length: 5 }, () => abc[randomInt(abc.length)]).join(''); while (salas.has(c));
  return c;
}
const rolando = r => r.jogo && r.jogo.fase !== 'fim';
const tecnicos = r => r.gente.filter(m => !m.ver);

/* Times: cada pessoa tem o seu; as vagas que sobram viram robos. */
function livre(r) { const usados = tecnicos(r).map(m => m.time && m.time.k); return D.TIMES.find(t => !usados.includes(t.k)); }
function vagas(r) {
  const gente = tecnicos(r).map(m => ({ ...m.time, id: m.id, nome: m.nome, time: m.time.nome, bot: false }));
  const usados = gente.map(g => g.k), n = Math.max(r.n, gente.length);
  for (const t of D.TIMES) if (gente.length < n && !usados.includes(t.k)) gente.push({ ...t, id: 'robo-' + t.k, nome: 'Robô', time: t.nome, bot: true });
  return gente;
}
function lerLista(l) {
  if (!Array.isArray(l) || l.length > 150) return null;
  const out = [];
  for (const j of l) {
    if (!j || typeof j !== 'object') return null;
    const nome = limpa(j.nome, 22), time = limpa(j.time, 18), ovr = Math.round(Number(j.ovr));
    if (!nome || !time || !(ovr >= 1 && ovr <= 99) || !D.POS.includes(j.pos)) return null;
    out.push({ nome, time, pos: j.pos, sec: [...new Set(Array.isArray(j.sec) ? j.sec : [])].filter(s => D.POS.includes(s) && s !== 'GOL' && s !== j.pos && j.pos !== 'GOL'), cheio: j.cheio === true, ovr });
  }
  return out;
}

/* Varias mudancas quase juntas viram um envio so. */
function sinc(r) { if (!r.envio) r.envio = setTimeout(() => { r.envio = null; envia(r); }, 25); }
function envia(r) {
  if (!salas.has(r.cod)) return;
  if (!r.gente.some(m => m.id === r.dono && (m.ws || Date.now() - m.caiu < CARENCIA))) r.dono = (r.gente.find(m => m.ws && !m.ver) || r.gente.find(m => m.ws) || r.gente[0] || {}).id;
  const n = Math.max(r.n, tecnicos(r).length);
  const base = {
    t: 'sala', cod: r.cod, dono: r.dono, n, formato: Jogo.formato(n, r.formato), listaV: r.listaV, listaN: r.lista.length,
    gente: r.gente.map(m => ({ id: m.id, nome: m.nome, ver: m.ver, on: !!m.ws })), vagas: rolando(r) ? null : vagas(r), contas: contas.ativo, vale: !!(r.jogo && valendo(r)), falta: Jogo.falta(n, r.lista),
  };
  for (const m of r.gente) if (m.ws) manda(m.ws, { ...base, eu: m.id, agora: agora(), vel: VEL, jogo: r.jogo ? r.jogo.visao(m.id) : null });
}
const mandaLista = (ws, r) => manda(ws, { t: 'lista', v: r.listaV, lista: r.listaV ? r.lista : null });
function marcaFora(r) { // caiu ha mais de 25 s: o time segue no automatico ate a pessoa voltar
  if (!r.jogo) return false;
  let mudou = false;
  for (const p of r.jogo.ps) if (!p.bot) {
    const m = r.gente.find(x => x.id === p.id), fora = !m || m.ver || (!m.ws && Date.now() - m.caiu > 25000 / VEL);
    if (p.fora !== fora) { p.fora = fora; mudou = true; }
  }
  return mudou;
}
function tira(r, id) {
  r.gente = r.gente.filter(m => m.id !== id);
  if (!r.gente.length) { clearTimeout(r.envio); salas.delete(r.cod); } else { marcaFora(r); sinc(r); }
}
function retoma(ws, s, eu) {
  if (eu.ws) { eu.ws.sala = null; manda(eu.ws, { t: 'trocou' }); eu.ws.close(); }
  eu.ws = ws; eu.caiu = null; ws.sala = s; ws.eu = eu;
  manda(ws, { t: 'entrou', cod: s.cod, chave: eu.chave, ver: eu.ver, volta: true }); marcaFora(s); mandaLista(ws, s); sinc(s);
}
function entra(ws, r, nome, ver) {
  const m = { conta: ws.quem ? ws.quem.id : null, id: randomUUID().slice(0, 8), chave: randomUUID(), nome, ver, time: null, ws };
  if (!ver) m.time = livre(r);
  r.gente.push(m); ws.sala = r; ws.eu = m;
  manda(ws, { t: 'entrou', cod: r.cod, chave: m.chave, ver }); mandaLista(ws, r); sinc(r);
}

/* Contas: quem entra na sala e a conta, nao a aba do navegador. */
const LIMITE = 600000, tentou = new Map(); // tentativas de senha nos ultimos 10 min
const demais = (k, max) => { const t = tentou.get(k); return !!t && Date.now() - t.em < LIMITE && t.n >= max; };
const conta1 = k => { const t = tentou.get(k); if (t && Date.now() - t.em < LIMITE) t.n++; else tentou.set(k, { em: Date.now(), n: 1 }); };
async function conta(ws, m) {
  if (!contas.ativo) return manda(ws, { t: 'conta', nome: null });
  if (m.t === 'ficha') { const c = typeof m.ficha === 'string' ? await contas.ficha(m.ficha) : null; ws.quem = c; return manda(ws, { t: 'conta', nome: c && c.nome, chefe: fotos.ehChefe(c) }); }
  if (m.t === 'deslogar') { if (ws.sala) return; ws.quem = null; if (typeof m.ficha === 'string') await contas.fecha(m.ficha); return manda(ws, { t: 'conta', nome: null }); }
  if (ws.ocupada) return; ws.ocupada = true;
  try {
    const nome = limpa(m.nome, 14), ip = 'ip ' + ws.ip, kn = 'n ' + contas.chaveNome(nome);
    if (!nome) return erro(ws, 'Escreva seu apelido.');
    if (demais(ip, 60) || (!m.nova && demais(kn, 10))) return erro(ws, 'Muitas tentativas. Espere 10 minutos.');
    const c = await (m.nova ? contas.cria(nome, m.senha) : contas.entra(nome, m.senha));
    if (c.erro) { conta1(ip); if (c.senha) conta1(kn); return erro(ws, c.erro); }
    if (m.nova) conta1(ip); ws.quem = { id: c.id, nome: c.nome }; manda(ws, { t: 'conta', nome: c.nome, ficha: c.ficha, chefe: fotos.ehChefe(c) });
  } finally { ws.ocupada = false; }
}
// Titulo so vale para o podio do dia quando pelo menos duas contas disputaram: ganhar so de robo nao conta.
const valendo = r => contas.ativo && r.donos && new Set(r.donos.values()).size > 1;
function guardaPodio(r) {
  if (!valendo(r)) return;
  const id = r.jogoId, d = contas.dia(), lista = r.jogo.c.podio.map((p, i) => ({ conta: r.donos.get(p), pos: i + 1 })).filter(x => x.conta);
  const vai = n => contas.grava(id, d, lista).catch(e => { console.error('podio', e.message); if (n < 6) setTimeout(vai, 2000 * 2 ** n, n + 1); });
  vai(0);
}

const ACOES = {
  reage(r, me, m) { if (r.jogo && typeof m.q === 'string' && r.jogo.reage(me.id, m.q, agora())) sinc(r); },
  lance(r, me, m, ws) {
    if (!r.jogo || typeof m.id !== 'string' || m.id.length > 40) return;
    const e = r.jogo.lance(me.id, { lote: m.lote, mais: m.mais, id: me.id + m.id }, agora());
    manda(ws, { t: 'visto', id: m.id, erro: e }); if (!e) sinc(r);
  },
  passa(r, me, m) { if (r.jogo && r.jogo.passa(me.id, m.lote, agora())) sinc(r); },
  escala(r, me, m) { if (r.jogo && r.jogo.escala(me.id, m)) sinc(r); },
  zona(r, me, m) { if (r.jogo && r.jogo.zona(me.id, m.jogo, m.z, agora())) sinc(r); },
  time(r, me, m, ws) {
    if (rolando(r) || me.ver) return;
    if (m.k) {
      const t = D.TIMES.find(x => x.k === m.k); if (!t) return;
      if (tecnicos(r).some(x => x !== me && x.time.k === t.k)) return erro(ws, 'Esse time já foi escolhido.');
      me.time = t; return sinc(r);
    }
    const nome = limpa(m.nome, 16), k = D.chave(nome);
    if (!nome || !D.CORES.includes(m.cor)) return erro(ws, 'Escreva o nome do seu time.');
    if (D.TIMES.some(t => t.k === k) || tecnicos(r).some(x => x !== me && x.time.k === k)) return erro(ws, 'Já existe um time com esse nome.');
    me.time = { ...D.kit(nome), nome, cor: m.cor, cor2: '#14204a' }; sinc(r);
  },
  papel(r, me, m, ws) { // torcida <-> tecnico
    if (rolando(r)) return;
    if (m.ver) { if (tecnicos(r).length < 2) return erro(ws, 'A sala precisa de pelo menos um técnico.'); me.ver = true; me.time = null; }
    else { if (tecnicos(r).length >= MAX) return erro(ws, 'A sala já tem 8 técnicos.'); me.ver = false; me.time = livre(r); }
    sinc(r);
  },
  ajuste(r, me, m) {
    if (me.id !== r.dono || rolando(r)) return;
    if (Number.isInteger(m.n) && m.n >= 2 && m.n <= MAX) r.n = Math.max(m.n, tecnicos(r).length);
    if (m.formato === 'grupo' || m.formato === 'mata') r.formato = m.formato;
    sinc(r);
  },
  lista(r, me, m, ws) {
    if (me.id !== r.dono || rolando(r)) return;
    if (m.lista === null) { r.lista = D.JOGADORES; r.listaV = 0; }
    else { const l = lerLista(m.lista); if (!l) return erro(ws, 'Confira a lista: algum jogador está incompleto.'); r.lista = l; r.listaV = ++r.contaLista; }
    for (const x of r.gente) mandaLista(x.ws, r); sinc(r);
  },
  comeca(r, me, m, ws) {
    if (me.id !== r.dono || rolando(r)) return;
    if (!tecnicos(r).length) return erro(ws, 'Alguém precisa ser técnico.');
    const times = vagas(r), f = Jogo.falta(times.length, r.lista); if (f) return erro(ws, f);
    r.jogo = new Jogo({ times, jogadores: r.lista, formato: r.formato, agora: agora() });
    r.jogoId = randomUUID(); r.donos = new Map(tecnicos(r).filter(x => x.conta).map(x => [x.id, x.conta])); marcaFora(r); sinc(r);
  },
  denovo(r, me) { if (me.id === r.dono && r.jogo && !rolando(r)) { r.jogo = null; sinc(r); } },
  sair(r, me, m, ws) { ws.sala = ws.eu = null; manda(ws, { t: 'fora' }); tira(r, me.id); },
};

wss.on('connection', (ws, req) => {
  ws.vivo = true; ws.conta = 0; ws.quem = null; ws.ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();
  manda(ws, { t: 'oi', contas: contas.ativo });
  ws.on('pong', () => { ws.vivo = true; });
  ws.on('error', () => {});
  ws.on('message', raw => {
    if (++ws.conta > 300) return ws.close(); // zerado a cada 10 s
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object' || m.t === 'ping') return;
    if (m.t === 'conta' || m.t === 'ficha' || m.t === 'deslogar') return void conta(ws, m).catch(e => { console.error('conta', e.message); erro(ws, 'Não consegui abrir as contas agora. Tente de novo em instantes.'); if (m.t === 'ficha') manda(ws, { t: 'conta', nome: null, tente: true }); });
    const r = ws.sala;
    if (r) { if (Object.hasOwn(ACOES, m.t)) ACOES[m.t](r, ws.eu, m, ws); return; }
    const cod = String(m.cod || '').toUpperCase();
    if (m.t === 'volta') {
      const s = salas.get(cod), eu = s && s.gente.find(x => x.chave === m.chave);
      if (!eu) return manda(ws, { t: 'fora' });
      return retoma(ws, s, eu);
    }
    if (!['cria', 'entra', 'assiste'].includes(m.t)) return;
    if (contas.ativo && !ws.quem) return manda(ws, { t: 'erro', msg: 'Entre na sua conta para jogar.', login: true });
    const nome = ws.quem ? ws.quem.nome : limpa(m.nome, 14); if (!nome) return erro(ws, 'Escreva seu nome.');
    if (m.t === 'cria') {
      if (salas.size >= 300) return erro(ws, 'Servidor cheio. Tente mais tarde.');
      const s = { cod: codigo(), gente: [], n: 4, formato: 'mata', lista: D.JOGADORES, listaV: 0, contaLista: 0, jogo: null };
      salas.set(s.cod, s); return entra(ws, s, nome, false);
    }
    const s = salas.get(cod);
    if (!s) return erro(ws, 'Sala não encontrada. Confira o código.');
    const meu = ws.quem && s.gente.find(x => x.conta === ws.quem.id);
    if (meu) return retoma(ws, s, meu); // a mesma conta volta para o mesmo lugar, ate de outro aparelho
    if (s.gente.some(x => x.nome.toLowerCase() === nome.toLowerCase())) return erro(ws, 'Já tem alguém com esse nome na sala.');
    const ver = m.t === 'assiste' || !!rolando(s) || tecnicos(s).length >= MAX; // jogo rolando: entra na torcida
    if (ver && s.gente.filter(x => x.ver).length >= VERMAX) return erro(ws, 'A torcida está lotada.');
    entra(ws, s, nome, ver);
  });
  ws.on('close', () => {
    const r = ws.sala, me = ws.eu;
    if (!r || !me || me.ws !== ws) return;
    me.ws = null; me.caiu = Date.now(); sinc(r);
    if (me.id === r.dono) setTimeout(() => { if (!me.ws && salas.get(r.cod) === r) sinc(r); }, CARENCIA + 50);
  });
});

setInterval(() => {
  for (const r of salas.values()) if (rolando(r)) {
    try { if (r.jogo.tique(agora())) { if (r.jogo.fase === 'fim') guardaPodio(r); sinc(r); } }
    catch (e) { console.error('sala', r.cod, e); r.jogo = null; sinc(r); } // uma sala com defeito nao derruba as outras
  }
}, 100 / Math.min(VEL, 10));
setInterval(() => { for (const r of salas.values()) if (rolando(r) && marcaFora(r)) sinc(r); }, 2000 / VEL).unref();
setInterval(() => { for (const ws of wss.clients) ws.conta = 0; }, 10000).unref();
setInterval(() => { for (const [k, t] of tentou) if (Date.now() - t.em > LIMITE) tentou.delete(k); }, 60000).unref();
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.vivo) { ws.terminate(); continue; } ws.vivo = false; ws.ping(); }
  // Fora da partida, 2 min sem conexao libera o lugar; durante ela, 10 min.
  for (const r of [...salas.values()]) for (const m of [...r.gente])
    if (!m.ws && Date.now() - m.caiu > (rolando(r) ? 600000 : 120000)) tira(r, m.id);
}, 25000).unref();

server.listen(PORT, () => console.log(`Leilão Olimpíadas Jataí em http://localhost:${PORT}`));
if (contas.ativo) contas.banco().then(b => b.porChave(process.env.CHEFE || 'estevaogoat')).then(c => console.log('conta que aprova as fotos:', c ? 'já existe' : 'AINDA NÃO FOI CRIADA'), e => console.error('chefe', e.message));

// Contas (apelido e senha) e o podio do dia.
// DATABASE_URL: guarda num banco Postgres. CONTAS_ARQUIVO: guarda num arquivo, para testar neste PC.
// Sem nenhum dos dois as contas ficam desligadas e o jogo pede so o nome.
const { randomBytes, randomUUID, createHash, scrypt, timingSafeEqual } = require('crypto'), fs = require('fs');
const resumo = s => createHash('sha256').update(String(s)).digest('hex');
const cifra = (senha, sal) => new Promise((ok, nao) => scrypt(String(senha).normalize('NFKC'), sal, 32, (e, k) => e ? nao(e) : ok(k.toString('hex'))));
const chaveNome = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
// O dia vai de 00:00 a 23:59 no horario de Jatai.
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
const dia = (ms = Date.now()) => fmt.format(new Date(ms));
const vespera = d => new Date(Date.parse(d + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);

function bancoArquivo(arq) {
  let b = {}; try { b = JSON.parse(fs.readFileSync(arq, 'utf8')); } catch {}
  b = { contas: [], sessoes: [], resultados: [], fotos: [], ajustes: {}, ...b };
  const salva = () => fs.writeFileSync(arq, JSON.stringify(b));
  return {
    async prepara() {},
    async nova(c) { if (b.contas.some(x => x.chave === c.chave)) return false; b.contas.push(c); salva(); return true; },
    async porChave(k) { return b.contas.find(c => c.chave === k) || null; },
    async abre(ficha, conta) { b.sessoes.push({ ficha, conta }); salva(); },
    async porFicha(f) { const s = b.sessoes.find(x => x.ficha === f); return s ? b.contas.find(c => c.id === s.conta) : null; },
    async fecha(f) { b.sessoes = b.sessoes.filter(s => s.ficha !== f); salva(); },
    async grava(jogo, d, lista) { for (const x of lista) if (!b.resultados.some(r => r.jogo === jogo && r.conta === x.conta)) b.resultados.push({ jogo, dia: d, conta: x.conta, pos: x.pos, quando: Date.now() }); salva(); },
    async podio(d) {
      const m = new Map(); for (const r of b.resultados) if (r.dia === d) { const x = m.get(r.conta) || { nome: b.contas.find(c => c.id === r.conta).nome, o: 0, p: 0, b: 0, q: 0 }; x['opb'[r.pos - 1]]++; if (r.pos === 1) x.q = Math.max(x.q, r.quando); m.set(r.conta, x); }
      return [...m.values()].filter(x => x.o).sort((x, y) => y.o - x.o || y.p - x.p || y.b - x.b || x.q - y.q).slice(0, 50).map(({ nome, o, p, b }) => ({ nome, o, p, b }));
    },
    async leAjuste(n) { return b.ajustes[n] || null; },
    async poeAjuste(n, v) { b.ajustes[n] = v; salva(); },
    async fotosOk() { return b.fotos.filter(f => f.estado === 'ok').map(({ id, jogador }) => ({ id, jogador })); },
    async fotosDe(c) { return b.fotos.filter(f => f.conta === c).map(({ id, jogador, estado }) => ({ id, jogador, estado })); },
    async fotosEspera(n) { const l = b.fotos.filter(f => f.estado === 'espera'); return { n: l.length, lista: l.slice(0, n).map(f => ({ ...f, nome: b.contas.find(c => c.id === f.conta).nome, dado: Buffer.from(f.dado, 'base64') })) }; },
    async guardaFoto(f) { b.fotos = b.fotos.filter(x => !(x.conta === f.conta && x.jogador === f.jogador && x.estado === 'espera')); b.fotos.push({ ...f, dado: f.dado.toString('base64'), estado: 'espera' }); salva(); },
    async aprovaFoto(id) { const f = b.fotos.find(x => x.id === id); if (!f || f.estado === 'ok') return; b.fotos = b.fotos.filter(x => !(x.jogador === f.jogador && x.estado === 'ok')); f.estado = 'ok'; salva(); },
    async apagaFoto(id) { b.fotos = b.fotos.filter(x => x.id !== id); salva(); },
    async foto(id) { const f = b.fotos.find(x => x.id === id); return f ? Buffer.from(f.dado, 'base64') : null; },
  };
}
function bancoPostgres(url) {
  const { Pool } = require('pg'), pool = new Pool({ connectionString: url, max: 4, idleTimeoutMillis: 20000, connectionTimeoutMillis: 12000 });
  pool.on('error', e => console.error('banco', e.message));
  const q = async (t, v) => (await pool.query(t, v)).rows;
  return {
    async prepara() {
      await pool.query(`create table if not exists contas (id text primary key, chave text unique not null, nome text not null, sal text not null, hash text not null, criada timestamptz not null default now());
        create table if not exists sessoes (ficha text primary key, conta text not null references contas on delete cascade, usada timestamptz not null default now());
        create table if not exists resultados (jogo text not null, conta text not null references contas on delete cascade, dia date not null, pos smallint not null, quando timestamptz not null default now(), primary key (jogo, conta));
        create index if not exists resultados_dia on resultados (dia);
        create table if not exists ajustes (nome text primary key, valor text not null);
        create table if not exists fotos (id text primary key, jogador text not null, conta text not null references contas on delete cascade, estado text not null default 'espera', dado bytea not null, quando timestamptz not null default now());
        create unique index if not exists fotos_ok on fotos (jogador) where estado = 'ok';
        create unique index if not exists fotos_espera on fotos (conta, jogador) where estado = 'espera';`);
    },
    async nova(c) { return (await q('insert into contas (id, chave, nome, sal, hash) values ($1,$2,$3,$4,$5) on conflict (chave) do nothing returning id', [c.id, c.chave, c.nome, c.sal, c.hash])).length > 0; },
    async porChave(k) { return (await q('select * from contas where chave = $1', [k]))[0] || null; },
    async abre(f, conta) { await q('insert into sessoes (ficha, conta) values ($1,$2)', [f, conta]); },
    async porFicha(f) { return (await q('with s as (update sessoes set usada = now() where ficha = $1 returning conta) select c.* from contas c join s on s.conta = c.id', [f]))[0] || null; },
    async fecha(f) { await q('delete from sessoes where ficha = $1', [f]); },
    async grava(jogo, d, lista) { if (lista.length) await q('insert into resultados (jogo, dia, conta, pos) select $1, $2::date, * from unnest($3::text[], $4::smallint[]) on conflict do nothing', [jogo, d, lista.map(x => x.conta), lista.map(x => x.pos)]); },
    async podio(d) { return q(`select c.nome, count(*) filter (where r.pos = 1)::int o, count(*) filter (where r.pos = 2)::int p, count(*) filter (where r.pos = 3)::int b from resultados r join contas c on c.id = r.conta where r.dia = $1::date group by c.id, c.nome having count(*) filter (where r.pos = 1) > 0 order by o desc, p desc, b desc, max(r.quando) filter (where r.pos = 1) limit 50`, [d]); },
    async leAjuste(n) { const r = (await q('select valor from ajustes where nome = $1', [n]))[0]; return r ? r.valor : null; },
    async poeAjuste(n, v) { await q('insert into ajustes values ($1,$2) on conflict (nome) do update set valor = $2', [n, v]); },
    async fotosOk() { return q("select id, jogador from fotos where estado = 'ok'"); },
    async fotosDe(c) { return q('select id, jogador, estado from fotos where conta = $1 order by quando', [c]); },
    async fotosEspera(n) { const [t, lista] = await Promise.all([q("select count(*)::int n from fotos where estado = 'espera'"), n ? q("select f.id, f.jogador, f.dado, c.nome from fotos f join contas c on c.id = f.conta where f.estado = 'espera' order by f.quando limit $1", [n]) : []]); return { n: t[0].n, lista }; },
    async guardaFoto(f) { await q("insert into fotos (id, jogador, conta, dado) values ($1,$2,$3,$4) on conflict (conta, jogador) where estado = 'espera' do update set id = excluded.id, dado = excluded.dado, quando = now()", [f.id, f.jogador, f.conta, f.dado]); },
    async aprovaFoto(id) { // apaga a antiga e troca o estado na mesma transacao, para nunca sobrar jogador sem foto
      const c = await pool.connect();
      try { await c.query('begin'); const f = (await c.query("select jogador from fotos where id = $1 and estado = 'espera' for update", [id])).rows[0]; if (f) { await c.query("delete from fotos where jogador = $1 and estado = 'ok'", [f.jogador]); await c.query("update fotos set estado = 'ok' where id = $1", [id]); } await c.query('commit'); }
      catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
    },
    async apagaFoto(id) { await q('delete from fotos where id = $1', [id]); },
    async foto(id) { const r = (await q('select dado from fotos where id = $1', [id]))[0]; return r ? r.dado : null; },
  };
}

function abreContas(env = process.env, hora = Date.now) {
  const b = env.DATABASE_URL ? bancoPostgres(env.DATABASE_URL) : env.CONTAS_ARQUIVO ? bancoArquivo(env.CONTAS_ARQUIVO) : null;
  if (!b) return { ativo: false };
  let pronto = null; // as tabelas sao criadas no primeiro uso; se o banco falhar, tenta de novo no proximo
  const usa = async () => { pronto ||= b.prepara().catch(e => { pronto = null; throw e; }); await pronto; };
  const sessao = async c => { const f = randomBytes(24).toString('hex'); await b.abre(resumo(f), c.id); return { id: c.id, nome: c.nome, ficha: f }; };
  let memo = null;
  return {
    ativo: true, chaveNome,
    async banco() { await usa(); return b; },
    async cria(nome, senha) {
      const chave = chaveNome(nome);
      if (chave.length < 2) return { erro: 'O apelido precisa de pelo menos 2 letras.' };
      if (chave === 'robo') return { erro: 'Esse apelido é dos robôs. Escolha outro.' };
      if (typeof senha !== 'string' || senha.length < 6 || senha.length > 72) return { erro: 'A senha precisa ter de 6 a 72 caracteres.' };
      await usa(); const sal = randomBytes(16).toString('hex'), c = { id: randomUUID(), chave, nome, sal, hash: await cifra(senha, sal) };
      return await b.nova(c) ? sessao(c) : { erro: 'Esse apelido já tem dono. Escolha outro, ou toque em "Já tenho conta".' };
    },
    async entra(nome, senha) {
      if (typeof senha !== 'string' || senha.length > 72) return { erro: 'Apelido ou senha errados.', senha: true };
      await usa(); const c = await b.porChave(chaveNome(nome)), h = await cifra(senha, c ? c.sal : 'x');
      return c && timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(c.hash, 'hex')) ? sessao(c) : { erro: 'Apelido ou senha errados.', senha: true };
    },
    async ficha(f) { await usa(); const c = await b.porFicha(resumo(f)); return c ? { id: c.id, nome: c.nome } : null; },
    async fecha(f) { await usa(); await b.fecha(resumo(f)); },
    async grava(jogo, d, lista) { await usa(); await b.grava(jogo, d, lista); memo = null; },
    dia: () => dia(hora()),
    async podio() {
      const d = dia(hora()); if (memo && memo.dia === d && Date.now() - memo.em < 15000) return memo.v;
      await usa(); const [hoje, ontem] = await Promise.all([b.podio(d), b.podio(vespera(d))]);
      const v = { contas: true, dia: d, hoje, ontem: ontem[0] || null }; memo = { dia: d, em: Date.now(), v }; return v;
    },
  };
}
module.exports = { abreContas, dia, vespera, chaveNome };

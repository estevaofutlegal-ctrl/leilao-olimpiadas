const D = DADOS, $ = s => document.querySelector(s), app = $('#app');
const guarda = { le(k) { try { return JSON.parse(localStorage.getItem('leilao.' + k)); } catch { return null; } }, poe(k, v) { try { v == null ? localStorage.removeItem('leilao.' + k) : localStorage.setItem('leilao.' + k, JSON.stringify(v)); } catch {} } };
const URLSALA = (new URLSearchParams(location.search).get('sala') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
let S = null, A = null, ws, parou = false, ligado = false, tela = '', dif = 0, chegou = 0, tentativas = 0;
let lista = D.JOGADORES, pend = new Map(), nClique = 0, foco = null, focoRod = -1, ultimoEv = -1, marca = null, tiqueS = -1, criei = false;
let contas = false, conta = guarda.le('conta'), nova = !conta, dia = null, vistoReacao = -1; // contas: o servidor diz se precisa entrar
const relogio = () => S ? S.agora + (performance.now() - chegou) * S.vel : 0;
const eu = () => S.jogo && S.jogo.ps.find(p => p.id === S.eu);
const dono = () => S.dono === S.eu;
const P = id => S.jogo.ps.find(p => p.id === id);
const POSN = { GOL: 'Goleiro', FIXO: 'Fixo', ALA: 'Ala', 'PIVÔ': 'Pivô' };

/* ---------- conexao ---------- */
const tx = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); else if (S) aviso('Reconectando…'); };
function liga() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onopen = () => {
    ligado = true; tentativas = 0; const v = guarda.le('vaga'); if (conta && conta.ficha) tx({ t: 'ficha', ficha: conta.ficha });
    if (v && (!URLSALA || URLSALA === v.cod)) tx({ t: 'volta', ...v }); else if (!S) mostra();
    document.body.classList.remove('caiu');
  };
  ws.onmessage = e => recebe(JSON.parse(e.data));
  ws.onclose = () => { ligado = false; if (parou) return; if (S || tentativas > 1) document.body.classList.add('caiu'); setTimeout(liga, Math.min(5000, 400 * 2 ** tentativas++)); };
}
setInterval(() => { if (ws && ws.readyState === 1) ws.send('{"t":"ping"}'); }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !parou && ws && ws.readyState > 1) { tentativas = 0; } });
function redesenha() { if (tela === 'inicio') { tela = ''; mostra(); } }
function recebe(m) {
  if (m.t === 'oi') { if (contas !== m.contas) { contas = m.contas; redesenha(); } document.body.classList.toggle('semconta', !contas); if (contas && !S) { pegaDia(); pegaFotos(); } }
  else if (m.t === 'conta') {
    if (m.tente) return;
    const antes = conta && conta.nome; conta = m.nome ? { nome: m.nome, ficha: m.ficha || (conta && conta.ficha), chefe: !!m.chefe } : null; guarda.poe('conta', conta);
    if (m.ficha) aviso(`Bem-vindo ao jogo, ${m.nome}!`); if ((conta && conta.nome) !== antes) redesenha();
    pegaFotos();
  }
  else if (m.t === 'entrou') { guarda.poe('vaga', { cod: m.cod, chave: m.chave }); history.replaceState(0, '', '/?sala=' + m.cod); if (criei && guarda.le('lista')) { tx({ t: 'lista', lista: guarda.le('lista') }); aviso('Usando a sua lista de jogadores.'); } criei = false; pegaFotos(); if (m.ver && !m.volta) aviso('Você entrou na torcida.'); }
  else if (m.t === 'erro') { aviso(m.msg); const b = $('#contaok'); if (b) b.disabled = false; if (m.login) { conta = null; guarda.poe('conta', null); redesenha(); } }
  else if (m.t === 'visto') { pend.delete(m.id); if (m.erro) aviso(m.erro); }
  else if (m.t === 'lista') { lista = m.lista || D.JOGADORES; if ($('#dlg').open && $('#dlg').dataset.q === 'lista' && !dono()) abreLista(); }
  else if (m.t === 'fora') { const tinha = !!S; guarda.poe('vaga', null); S = A = null; if (location.search && !URLSALA) history.replaceState(0, '', '/'); if (tinha) $('#dlg').close(); mostra(); }
  else if (m.t === 'trocou') { parou = true; S = null; app.innerHTML = '<main class="inicio"><h1>Você abriu o jogo em outra aba</h1><p>Continue por lá, ou jogue por aqui.</p><button class="b forte" onclick="location.reload()">Jogar aqui</button></main>'; }
  else if (m.t === 'sala') {
    const voltou = !S; A = S; S = m; chegou = performance.now();
    if (voltou && S.jogo && S.jogo.l) for (const [, x] of pend) if (x.lote === S.jogo.l.n) tx(x);
    mostra();
  }
}
const aviso = t => { const e = $('#toast'); e.textContent = t; if (e.showPopover) { e.popover = 'manual'; if (e.matches(':popover-open')) e.hidePopover(); e.showPopover(); } /* por cima das janelas abertas */ e.classList.add('on'); clearTimeout(aviso.t); aviso.t = setTimeout(() => e.classList.remove('on'), 2800); };

/* ---------- desenho: so troca o pedaco que mudou ---------- */
function poe(id, html) { const e = typeof id === 'string' ? $('#' + id) : id; if (e && e._h !== html) { e.innerHTML = html; e._h = html; return true; } return false; }
const cab = extra => `<header class="topo"><a class="marca" href="/" data-f="nada"><b>Leilão Olimpíadas</b><i>Jataí</i></a><nav>${extra || ''}${contas ? `<button class="red" data-f="dia" aria-label="Pódio do dia" title="Pódio do dia">${ico('trofeu')}</button>` : ''}<button class="red" data-f="como" aria-label="Como jogar" title="Como jogar">${ico('livro')}</button><button class="red" data-f="som" id="bsom" aria-label="Som" title="Som">${ico(Som.ligado ? 'som' : 'mudo')}</button>${S ? `<button class="red" data-f="sair" aria-label="Sair da sala" title="Sair da sala">${ico('sair')}</button>` : ''}</nav></header>`;
const convite = () => `<button class="red" data-f="convida" aria-label="Convidar" title="Convidar">${ico('elo')}</button>`;
function mostra() {
  const nova = !S ? 'inicio' : !S.jogo ? 'sala' : S.jogo.fase;
  if (nova !== tela) { tela = nova; document.body.dataset.tela = nova; marca = null; tiqueS = -1; app.innerHTML = CASCA[nova](); scrollTo(0, 0); }
  if (S && PINTA[nova]) PINTA[nova]();
  document.title = S && S.jogo && precisa() ? '● Sua vez | Leilão Jataí' : 'Leilão Olimpíadas Jataí';
  bate();
}
function precisa() {
  const g = S.jogo, m = eu(); if (!m) return false;
  if (g.fase === 'escala') return !m.pronto;
  return g.fase === 'copa' && !!meuPen();
}
const meuPen = () => S.jogo.c && S.jogo.c.ms.find(m => m.pen && !m.pen.vai && [m.pen.bate, m.pen.pega].includes(S.eu) && !m.pen.foi.includes(S.eu));

const CASCA = {}, PINTA = {};
/* ---------- conta e podio do dia ---------- */
const FICHA = () => `<form class="ficha" id="form" data-q="conta"><div class="seg abas"><button type="button" data-f="aba" data-v="1" aria-pressed="${nova}">Criar conta</button><button type="button" data-f="aba" data-v="0" aria-pressed="${!nova}">Já tenho conta</button></div>
  <label for="nome">Apelido</label><input id="nome" name="username" maxlength="14" autocomplete="username" autocapitalize="off" spellcheck="false" value="${esc(guarda.le('nome') || '')}" placeholder="Como te chamam?">
  <label for="senha">Senha</label><input id="senha" name="password" type="password" maxlength="72" autocomplete="${nova ? 'new-password' : 'current-password'}" placeholder="${nova ? '6 caracteres ou mais' : 'Sua senha'}">
  <button class="b forte" id="contaok" data-f="contaok">${nova ? 'Criar conta e entrar' : 'Entrar'}</button><p>${nova ? 'Não pedimos e-mail nem telefone. Por isso, guarde bem a senha: não dá para recuperar.' : 'Assim seus títulos contam no pódio do dia.'}</p></form>`;
async function pegaDia() { try { dia = await (await fetch('/podio', { cache: 'no-store' })).json(); } catch { dia = { erro: true }; } pintaDia(); }
function htmlDia() {
  if (!dia) return '<p>Carregando…</p>'; if (dia.erro) return '<p>Não consegui abrir o pódio agora. Tente de novo em instantes.</p>';
  const h = dia.hoje, tit = n => `${n} ${n > 1 ? 'títulos' : 'título'}`, eu = x => conta && x.nome === conta.nome;
  const topo = [h[1], h[0], h[2]].map((x, i) => { const p = [1, 0, 2][i]; return `<div class="dd dd${p + 1} ${x && eu(x) ? 'eu' : ''}">${x ? `${medalha(p)}<b>${esc(x.nome)}</b><small>${tit(x.o)}</small>` : '<b class="vago">Vago</b>'}<span>${p + 1}º</span></div>`; }).join('');
  return (h.length ? '' : '<p>Ninguém ganhou ainda hoje. O primeiro ouro pode ser seu.</p>') + `<div class="ddia">${topo}</div>${h.length > 3 ? `<ol class="resto" start="4">${h.slice(3, 10).map((x, i) => `<li class="${eu(x) ? 'eu' : ''}"><i>${i + 4}º</i><b>${esc(x.nome)}</b><small>${tit(x.o)}</small></li>`).join('')}</ol>` : ''}${dia.ontem ? `<p class="ontem">Campeão de ontem: <b>${esc(dia.ontem.nome)}</b>, com ${tit(dia.ontem.o)}</p>` : ''}`;
}
function pintaDia() { for (const id of ['i-dia', 'j-dia']) if ($('#' + id)) poe(id, htmlDia()); }
/* ---------- inicio ---------- */
CASCA.inicio = () => {
  const n = guarda.le('nome') || '', craques = [...D.JOGADORES].filter(j => j.ovr >= 88).sort(() => Math.random() - .5), gol = craques.find(j => j.pos === 'GOL');
  const tres = [craques.filter(j => j !== gol)[0], gol, craques.filter(j => j !== gol)[1]];
  const dd = contas ? '<section class="quadro dia"><h2>Pódio do dia <small>zera à meia-noite</small></h2><div id="i-dia"></div></section>' : '';
  leque = tres; setTimeout(() => { pintaDia(); pintaFotos(); });
  return cab() + `<main class="inicio ${contas ? 'comdia' : ''}"><section class="capa"><h1><span>Leilão</span><span>Olimpíadas</span><em>Jataí</em></h1><p>100 moedas, 5 jogadores e uma medalha de ouro. Dispute os craques com seus amigos.</p><div class="leque" id="i-leque"></div></section>
  ${contas && !conta ? FICHA() : `<form class="ficha" id="form">${contas ? `<div class="quem"><b>${esc(conta.nome)}</b><button type="button" data-f="desloga">Sair da conta</button></div><input type="hidden" id="nome" value="${esc(conta.nome)}">` : `<label for="nome">Seu nome</label><input id="nome" maxlength="14" autocomplete="nickname" value="${esc(n)}" placeholder="Como te chamam?">`}
  ${URLSALA ? `<button class="b forte" data-f="entra">Entrar na sala ${URLSALA}</button><div class="dois"><button class="b" type="button" data-f="assiste">Só assistir</button><button class="b" type="button" data-f="cria">Criar outra</button></div><input type="hidden" id="cod" value="${URLSALA}">`
    : `<button class="b forte" type="button" data-f="cria">Criar sala</button><label for="cod">Recebeu um código?</label><input id="cod" maxlength="5" placeholder="K7M2P" autocapitalize="characters" autocomplete="off" spellcheck="false"><div class="dois"><button class="b" data-f="entra">Entrar</button><button class="b" type="button" data-f="assiste">Só assistir</button></div>`}</form>`}<div id="i-fotos"></div>${dd}</main>`;
};
/* ---------- sala de espera ---------- */
CASCA.sala = () => cab() + `<main class="espera"><section class="quadro cod"><h2>Código da sala</h2><strong id="codigo">${S.cod}</strong><button class="b forte" data-f="convida">${ico('elo')}Convidar amigos</button></section>
<section class="quadro" id="s-times"></section><section class="quadro" id="s-meu"></section><section class="quadro" id="s-regras"></section><div class="rodape" id="s-ir"></div></main>`;
PINTA.sala = () => {
  const me = S.gente.find(m => m.id === S.eu), meu = S.vagas.find(v => v.id === S.eu), torc = S.gente.filter(m => m.ver);
  poe('s-times', `<h2>Times <small>${S.vagas.length}</small></h2><ul class="times">${S.vagas.map(v => { const g = S.gente.find(m => m.id === v.id); return `<li class="${v.id === S.eu ? 'eu' : ''} ${v.bot ? 'bot' : ''}">${escudo({ ...v, nome: v.time })}<div><b>${esc(v.time)}</b><small>${v.bot ? 'Robô' : esc(v.nome) + (v.id === S.dono ? ' · dono da sala' : '') + (g && !g.on ? ' · caiu' : '')}</small></div></li>`; }).join('')}</ul>${torc.length ? `<p class="torc">${ico('gente')} Torcida: ${torc.map(m => esc(m.nome)).join(', ')}</p>` : ''}`);
  poe('s-meu', me.ver ? `<h2>Você está na torcida</h2><p>Vai ver tudo ao vivo, sem dar lances.</p><button class="b" data-f="papel" data-v="0">Quero jogar</button>`
    : `<h2>Seu time</h2><div class="escolhe">${D.TIMES.map(t => { const de = S.vagas.find(v => !v.bot && v.k === t.k); return `<button data-f="time" data-k="${t.k}" aria-pressed="${meu.k === t.k}" ${de && de.id !== S.eu ? 'disabled' : ''}>${escudo(t)}<span>${esc(t.nome)}</span></button>`; }).join('')}</div><div class="dois"><button class="b" data-f="meutime">Criar meu time</button><button class="b" data-f="papel" data-v="1">Ir para a torcida</button></div>`);
  const d = dono(), op = S.n === 4 || S.n === 8, txt = S.n === 2 ? 'Com 2 times, é final direta.' : S.formato === 'mata' ? 'Perdeu, saiu. Sem fase de grupos.' : S.n === 3 ? 'Todos contra todos. Os 2 melhores fazem a final.' : 'Todos contra todos. Os 4 melhores vão à semifinal.';
  poe('s-regras', `<h2>Campeonato</h2><div class="linha"><span>Quantos times</span><div class="passos"><button data-f="n" data-v="-1" aria-label="Menos times" ${d && S.n > 2 && S.n > S.vagas.filter(v => !v.bot).length ? '' : 'disabled'}>${ico('menos')}</button><b>${S.n}</b><button data-f="n" data-v="1" aria-label="Mais times" ${d && S.n < 8 ? '' : 'disabled'}>${ico('mais')}</button></div></div>
  ${op ? `<div class="seg" role="group" aria-label="Formato">${[['grupo', 'Fase de grupos'], ['mata', 'Mata-mata direto']].map(([k, t]) => `<button data-f="formato" data-v="${k}" aria-pressed="${S.formato === k}" ${d ? '' : 'disabled'}>${t}</button>`).join('')}</div>` : ''}<p>${txt} As vagas que sobrarem viram robôs.</p><button class="b" data-f="lista">Ver jogadores (${S.listaN})${S.listaV ? ' · lista editada' : ''}</button>`);
  poe('s-ir', d ? `${S.falta ? `<p class="alerta">${esc(S.falta)}</p>` : ''}<button class="b forte grande" data-f="comeca" ${S.falta ? 'disabled' : ''}>Começar o leilão</button>` : `<p>Esperando ${esc((S.gente.find(m => m.id === S.dono) || {}).nome || '')} começar</p>`);
};
/* ---------- leilao ---------- */
const REACAO = { rindo: 'Pagou caro', palhaco: 'Micou', bravo: 'Era meu!', triste: 'Eu queria', boa: 'Boa!', frio: 'Tô de olho' };
function reacoes(l, m) {
  $('#l-reage').hidden = !m;
  if (l.n <= 1 && !l.reacoes.length) vistoReacao = -1; // leilao novo
  const novas = l.reacoes.filter(r => r.n > vistoReacao); if (!novas.length) return; vistoReacao = novas[novas.length - 1].n;
  const box = $('#l-falas');
  for (const r of novas) {
    if (relogio() - r.em > 4000 * S.vel) continue; // quem acabou de chegar nao ve as antigas
    const p = P(r.de), a = r.para && P(r.para), e = document.createElement('div'); e.className = 'balao' + (r.de === S.eu ? ' eu' : '') + (r.para === S.eu ? ' mim' : ''); e.style.setProperty('--c', p.cor);
    e.innerHTML = `${rosto(r.q)}<div><small>${r.de === S.eu ? 'Você' : esc(p.bot ? p.time : p.nome)}${a ? ` para ${r.para === S.eu ? 'você' : esc(a.bot ? a.time : a.nome)}` : ''}</small><b>${esc(r.txt)}</b></div>`;
    box.append(e); while (box.children.length > (innerWidth < 900 ? 2 : 3)) box.firstChild.remove(); setTimeout(() => { e.classList.add('vai'); setTimeout(() => e.remove(), 260); }, 4200);
    Som.toca('zoa'); if (a) atira(r);
  }
}
function atira(r) { // a carinha voa ate quem fez a compra
  if (calmo.matches || document.hidden) return; const cx = id => (id === S.eu ? $('#l-meu') : document.getElementById('r-' + id)), de = cx(r.de), pa = cx(r.para); if (!de || !pa) return;
  const a = de.getBoundingClientRect(), b = pa.getBoundingClientRect(), i = document.createElement('i'), t = (q, e) => `translate(${q.x + q.width / 2 - 22}px,${q.y + q.height / 2 - 22}px) scale(${e})`; i.innerHTML = rosto(r.q); $('#voo').append(i);
  i.animate([{ transform: t(a, .4) }, { transform: t(b, 1.5), offset: .55 }, { transform: t(b, 1.2), offset: .85 }, { transform: t(b, .2), opacity: 0 }], { duration: 1300, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'both' }).onfinish = () => i.remove(); anima(pa, 'treme');
}
CASCA.leilao = () => cab(convite()) + `<main class="leilao"><section class="palco"><div id="l-fig"></div><div class="painel"><div class="lote" id="l-lote"></div><div class="placar"><div id="l-lance"></div><div id="l-seg"></div></div><div id="l-lider"></div></div><div class="barra"><i id="l-barra"></i></div><p class="fala" id="l-fala"></p>
<div class="lances" id="l-bot"><button class="b lance" data-f="lance" data-m="1"><b>+1</b><small></small></button><button class="b lance" data-f="lance" data-m="5"><b>+5</b><small></small></button><button class="b lance" data-f="lance" data-m="10"><b>+10</b><small></small></button><button class="b lance tudo" data-f="lance" data-m="tudo"><b>TUDO</b><small></small></button><button class="b passar" data-f="passa">Passar</button></div><p class="veto" id="l-veto"></p><div class="reage" id="l-reage" role="group" aria-label="Reagir à última compra">${Object.entries(REACAO).map(([q, n]) => `<button data-f="reage" data-q="${q}">${rosto(q)}<small>${n}</small></button>`).join('')}</div></section><div id="l-falas" aria-live="polite"></div>
<section class="meu" id="l-meu"></section><section class="rivais" id="l-rivais"></section><section class="hist" id="l-hist"></section></main>`;
const pinos = p => { const g = p.elenco.some(j => j.pos === 'GOL'), n = p.elenco.length - g; return `<span class="pinos" aria-label="${p.elenco.length} de 5 jogadores"><i class="g ${g ? 'on' : ''}"></i>${[0, 1, 2, 3].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`; };
const elenco = p => { const g = p.elenco.find(j => j.pos === 'GOL'), l = p.elenco.filter(j => j !== g); return [g, ...[0, 1, 2, 3].map(i => l[i])].map((j, i) => j ? `<li>${mini(j)}<b>${esc(j.nome.split(' ')[0])}</b><small>${j.pos} · ${moeda}${j.preco}</small></li>` : `<li class="vazio"><span class="mini">${i ? '' : 'GOL'}</span><b>${i ? 'Vaga' : 'Goleiro'}</b></li>`).join(''); };
PINTA.leilao = () => {
  const l = S.jogo.l, m = eu(), lid = l.lider && P(l.lider), v = l.vendido, meu = l.lider === S.eu;
  const antes = A && A.jogo && A.jogo.l;
  if (poe('l-fig', figurinha(l.j) ) || marca !== l.n) { if (marca !== null || !antes) Som.toca('carta'); marca = l.n; const f = $('#l-fig .fig'); f.classList.add('chega'); }
  $('#l-fig').classList.toggle('vendido', v);
  let selo = $('#l-fig .selo');
  if (v && !selo) { selo = document.createElement('div'); selo.className = 'selo'; selo.innerHTML = lid ? `<b>Vendido!</b>` : `<b>Ninguém quis</b>`; selo.style.setProperty('--c', lid ? lid.cor : '#c9d2ea'); $('#l-fig').append(selo); } else if (!v && selo) selo.remove();
  poe('l-lote', `<span>Lote ${l.n}</span>${l.repesca ? '<span class="tag">Repescagem</span>' : ''}`);
  if (poe('l-lance', led(l.lance, 3) + '<small>moedas</small>') && l.lance) anima($('#l-lance'), 'pula');
  poe('l-lider', lid ? `<div class="lider ${meu ? 'eu' : ''}">${escudo(lid)}<div><b>${meu ? 'O lance é seu!' : esc(lid.time)}</b><small>${v ? 'Levou o craque' : meu ? 'Torça para ninguém cobrir' : lid.bot ? 'Robô' : esc(lid.nome)}</small></div></div>` : `<div class="lider sem"><div><b>${v ? 'Sem lances' : 'Sem lances ainda'}</b><small>${v ? 'Volta na repescagem' : 'Quem abre a disputa?'}</small></div></div>`);
  if (antes && antes.n === l.n) {
    if (v && !antes.vendido) { Som.toca(meu ? 'meu' : 'martelo'); if (lid) voaMoedas(lid.id); }
    else if (l.lance > antes.lance) Som.toca(meu ? 'lance' : antes.lider === S.eu ? 'passaram' : 'rival');
  }
  // os botoes nunca sao trocados, so ligados e desligados: assim nenhum clique se perde
  const passei = m && l.passou.includes(m.id), veto = !m ? 'Você está na torcida.' : l.naoCabe ? l.naoCabe : passei ? 'Você passou neste jogador.' : '';
  $('#l-bot').hidden = !m; 
  if (m) for (const b of document.querySelectorAll('#l-bot button')) {
    const k = b.dataset.m, val = k === 'tudo' ? l.teto : l.lance + +k, ruim = v || meu || passei || !!l.naoCabe || (k ? val > l.teto || val <= l.lance : false);
    b.setAttribute('aria-disabled', ruim); if (k) poe(b.lastElementChild, l.naoCabe ? '&nbsp;' : k === 'tudo' ? `${l.teto} moedas` : `vai a ${val}`);
  }
  poe('l-veto', esc(veto)); reacoes(l, m);
  if (m) poe('l-meu', `<h2>${escudo(m)}<span>${esc(m.time)}</span><b class="saldo">${moeda}${m.moedas}</b></h2><ul class="elenco">${elenco(m)}</ul>`); else $('#l-meu').hidden = true;
  const r = S.jogo.ps.filter(p => p.id !== S.eu); $('#l-rivais').style.setProperty('--n', Math.min(4, r.length)); $('#l-rivais').classList.toggle('muitos', r.length > 4);
  poe('l-rivais', r.map(p => { const cheio = p.elenco.length === 5, e = cheio ? 'Completo' : l.lider === p.id ? (v ? 'Levou!' : 'Liderando') : l.passou.includes(p.id) ? 'Passou' : p.fora ? 'Automático' : ''; return `<button class="rival ${l.lider === p.id ? 'lid' : ''} ${cheio || l.passou.includes(p.id) ? 'off' : ''}" data-f="ver" data-id="${p.id}" id="r-${p.id}">${escudo(p)}<span class="rn"><b>${esc(p.time)}</b><small>${e || (p.bot ? 'Robô' : esc(p.nome))}</small></span><b class="saldo">${moeda}${p.moedas}</b>${pinos(p)}</button>`; }).join(''));
  poe('l-hist', `<h2>Últimos lotes</h2><ol>${[...l.hist].reverse().map(h => { const p = h.quem && P(h.quem); return `<li><b>${esc(h.nome)}</b><span>${p ? `${esc(p.time)} · ${h.preco}` : 'ninguém quis'}</span></li>`; }).join('') || '<li><span>O primeiro craque está na mesa.</span></li>'}</ol>`);
};
/* ---------- escalacao ---------- */
const NOMES = { estilo: { toque: ['Toque de bola', 'Vence o contra-ataque'], contra: ['Contra-ataque', 'Vence a pressão'], pressao: ['Pressão', 'Vence o toque de bola'] }, postura: { defensiva: ['Defensiva', 'Segura atrás'], equilibrada: ['Equilibrada', 'Meio a meio'], ofensiva: ['Ofensiva', 'Vai para cima'] }, formacao: { '1-2-1': ['1-2-1', 'Losango'], '2-1-1': ['2-1-1', 'Mais defesa'], '1-1-2': ['1-1-2', 'Mais ataque'] } };
const LUG = { '1-2-1': [[50, 87], [50, 65], [18, 42], [82, 42], [50, 17]], '2-1-1': [[50, 87], [25, 64], [75, 64], [50, 41], [50, 17]], '1-1-2': [[50, 87], [50, 64], [50, 41], [24, 19], [76, 19]] };
let pego = null;
const opcoes = (k, atual) => `<fieldset><legend>${{ estilo: 'Estilo', postura: 'Postura', formacao: 'Formação' }[k]}</legend><div class="seg tres">${Object.entries(NOMES[k]).map(([v, [a, b]]) => `<button data-f="tat" data-k="${k}" data-v="${v}" aria-pressed="${atual === v}"><b>${a}</b><small>${b}</small></button>`).join('')}</div></fieldset>`;
CASCA.escala = () => cab(convite()) + `<main class="escala"><div class="tit"><h1>Monte o time</h1><div id="e-seg"></div></div><section class="prancheta" id="e-quadra"></section><section class="tatica" id="e-tat"></section><section class="quadro" id="e-rivais"></section></main>`;
PINTA.escala = () => {
  const m = eu(), r = S.jogo.ps.filter(p => p.id !== S.eu);
  poe('e-rivais', `<h2>Os rivais</h2><ul class="times">${r.map(p => `<li><button data-f="ver" data-id="${p.id}">${escudo(p)}<div><b>${esc(p.time)}</b><small>${p.pronto || p.bot || p.fora ? 'Pronto' : 'Escalando…'}</small></div></button></li>`).join('')}</ul>`);
  if (!m) { $('#e-quadra').hidden = $('#e-tat').hidden = true; return; }
  const e = m.esc, pos = D.FORM[e.formacao];
  poe('e-quadra', `<svg class="qv" viewBox="0 0 200 260" preserveAspectRatio="none" aria-hidden="true"><rect width="200" height="260" fill="#1c55cf"/><path d="M50 256V250Q54 200 100 200Q146 200 150 250V256z" fill="#ff6b2c"/><g fill="none" stroke="#fff" stroke-width="2"><rect x="4" y="4" width="192" height="252"/><path d="M50 256V250Q54 200 100 200Q146 200 150 250V256M66 4A34 30 0 0 0 134 4"/></g></svg>` + e.vagas.map((id, i) => { const j = m.elenco.find(x => x.id === id), n = D.nota(j, pos[i]), [x, y] = LUG[e.formacao][i]; return `<button class="peca ${pego === i ? 'pego' : ''} ${n < j.ovr ? 'ruim' : ''}" style="left:${x}%;top:${y}%" data-f="peca" data-i="${i}">${camisa(D.kit(j.time), j.nome, j.ovr, j.pos === 'GOL')}<b>${esc(j.nome.split(' ')[0])}</b><small>${pos[i]}${n < j.ovr ? ` · rende ${n}` : ''}</small></button>`; }).join(''));
  poe('e-tat', opcoes('formacao', e.formacao) + opcoes('estilo', e.estilo) + opcoes('postura', e.postura) + `<button class="b forte grande" data-f="pronto" ${m.pronto ? 'disabled' : ''}>${m.pronto ? 'Esperando os outros…' : 'Time pronto'}</button><p>Toque em dois jogadores para trocar de lugar.</p>`);
};
/* ---------- copa ---------- */
CASCA.copa = () => cab(convite()) + `<main class="copa"><div class="tit"><h1 id="c-tit"></h1><span id="c-prox"></span></div><nav class="jogos" id="c-jogos"></nav><section class="tv"><div class="painelj" id="c-placar"></div><div class="arena" id="c-arena"></div><div id="c-pen"></div><div id="c-grito" aria-live="assertive"></div></section><section class="narra"><h2>Narração</h2><ol id="c-narra" aria-live="polite"></ol></section><section class="tatica" id="c-tat"></section><section class="quadro" id="c-tab"></section><section class="quadro" id="c-chave"></section><section class="quadro" id="c-art"></section></main>`;
PINTA.copa = () => {
  const c = S.jogo.c, da = c.ms.filter(m => m.rod === c.rod), m0 = da.find(m => [m.a, m.b].includes(S.eu)), mp = meuPen();
  if (focoRod !== c.rod || !da.some(m => m.id === foco)) { focoRod = c.rod; foco = (m0 || da.find(m => m.nome === 'Final') || da[0]).id; marca = null; }
  if (mp && foco !== mp.id) { foco = mp.id; marca = null; }
  const m = da.find(x => x.id === foco), a = P(m.a), b = P(m.b);
  poe('c-tit', m.nome === 'Disputa do bronze' ? m.nome : da[0].nome === 'Semifinal' ? 'Semifinais' : da[0].nome);
  poe('c-jogos', da.length < 2 ? '' : da.map(x => `<button data-f="foco" data-id="${x.id}" aria-pressed="${x.id === foco}" class="${x.pen ? 'pen' : ''}">${escudo(P(x.a))}<b>${x.g[0]}<i>x</i>${x.g[1]}</b>${escudo(P(x.b))}<small>${x.nome === 'Final' ? 'Final' : x.nome === 'Disputa do bronze' ? 'Bronze' : ''} ${x.pen ? (x.pen.livre ? 'tiro livre!' : 'pênalti!') : x.st === 'fim' ? 'fim' : x.min + "'"}</small></button>`).join(''));
  const disp = m.cob[0].length || (m.pen && m.pen.disputa), ser = l => `<span class="serie">${[...Array(Math.max(5, m.cob[l].length))].map((_, i) => `<i class="${m.cob[l][i] === 1 ? 'ok' : m.cob[l][i] === 0 ? 'no' : ''}"></i>`).join('')}</span>`;
  const lado = (p, l) => `<div class="lado ${p.id === S.eu ? 'eu' : ''}">${escudo(p)}<b>${esc(p.time)}</b><small>${p.bot ? 'Robô' : esc(p.nome)}</small>${disp ? ser(l) : `<span class="fal">Faltas ${m.f[l] % 5}</span>`}</div>`;
  poe('c-placar', lado(a, 0) + `<div class="meio">${led(m.g[0], 1)}<i>x</i>${led(m.g[1], 1)}<small>${m.st === 'fim' ? 'Fim de jogo' : disp ? 'Pênaltis' : m.min === 20 ? 'Intervalo' : (m.min <= 20 ? '1º tempo' : '2º tempo') + ` · ${m.min}'`}</small></div>` + lado(b, 1));
  arena(m, a, b); penalti(m, a, b);
  poe('c-narra', [...m.ev].reverse().map((e, i) => `<li class="${e.tipo} ${i ? '' : 'nova'}"><span>${e.min}'</span>${e.lado != null ? `<i style="background:${(e.lado ? b : a).cor}"></i>` : '<i></i>'}<p>${esc(e.txt)}</p></li>`).join(''));
  const ult = m.ev[m.ev.length - 1];
  if (marca === null) marca = ult ? ult.n : -1;
  else if (ult && ult.n > marca) { const novos = m.ev.filter(e => e.n > marca), g = novos.find(e => e.tipo === 'gol') || ult; marca = ult.n; reage(g, m, a, b); }
  const me = eu(), jogo = m0 && m0.st === 'vivo';
  poe('c-tat', me && jogo ? `<h2>Sua tática <small>muda na hora</small></h2>` + opcoes('estilo', me.esc.estilo) + opcoes('postura', me.esc.postura) + opcoes('formacao', me.esc.formacao) : ''); $('#c-tat').hidden = !(me && jogo);
  poe('c-tab', c.tabela ? `<h2>Classificação</h2>${tabela(c)}` : ''); $('#c-tab').hidden = !c.tabela;
  chave(c); artilheiros(c);
  const px = $('#c-prox'); if (!c.prox) poe(px, '');
};
const tabela = c => `<table><thead><tr><th></th><th>Time</th><th>P</th><th>J</th><th>V</th><th>SG</th><th>GP</th></tr></thead><tbody>${c.tabela.map((t, i) => { const p = P(t.id), q = i < (c.tabela.length === 3 ? 2 : 4); return `<tr class="${t.id === S.eu ? 'eu' : ''} ${q ? 'passa' : ''}"><td>${i + 1}</td><td><span>${escudo(p)}<b>${esc(p.time)}</b></span></td><td><b>${t.pts}</b></td><td>${t.j}</td><td>${t.v}</td><td>${t.gp - t.gc > 0 ? '+' : ''}${t.gp - t.gc}</td><td>${t.gp}</td></tr>`; }).join('')}</tbody></table>`;
function chave(c) {
  const ms = c.ms.filter(m => m.fase === 'mata'), n = S.jogo.ps.length;
  if (!ms.length) { $('#c-chave').hidden = true; return; } $('#c-chave').hidden = false;
  const lin = (m, l) => { const id = l ? m.b : m.a, p = P(id); return `<span class="${m.venc === id ? 'v' : m.venc ? 'x' : ''}">${escudo(p)}<b>${esc(p.time)}</b><em>${m.g[l]}${m.cob[0].length ? ` (${m.cob[l].reduce((s, x) => s + x, 0)})` : ''}</em></span>`; };
  const fases = [['Quartas de final', 'Quartas'], ['Semifinal', 'Semifinais'], ['Final', 'Final'], ['Disputa do bronze', 'Bronze']].filter(([k]) => ms.some(m => m.nome === k) || (k === 'Final') || (k === 'Semifinal' && n > 4 && ms.some(m => m.nome === 'Quartas de final')));
  poe('c-chave', `<h2>Mata-mata</h2><div class="chave">${fases.map(([k, t]) => { const q = ms.filter(m => m.nome === k); return `<div><h3>${t}</h3>${q.map(m => `<div class="cj">${lin(m, 0)}${lin(m, 1)}</div>`).join('') || '<div class="cj vago">A definir</div>'}</div>`; }).join('')}</div>`);
}
function artilheiros(c) { $('#c-art').hidden = !c.artilharia.length; poe('c-art', `<h2>Artilharia</h2><ol class="art">${c.artilharia.map(x => `<li>${escudo(P(x.de))}<b>${esc(x.nome)}</b><em>${x.n} ${x.n > 1 ? 'gols' : 'gol'}</em></li>`).join('')}</ol>`); }

/* quadra animada: os lances da narracao movem a bola e os jogadores */
const BASE = [[18, 100], [70, 100], [130, 45], [130, 155], [172, 100]];
function arena(m, a, b) {
  const el = $('#c-arena'), k = 'q' + m.id;
  if (el.dataset.k !== k) { el.dataset.k = k; el.innerHTML = `<svg viewBox="0 0 400 200" role="img" aria-label="Quadra">${QUADRA}<path class="rede" d="M4 78H-4V122H4M396 78H404V122H396" fill="none" stroke="#fff" stroke-width="4"/>${[a, b].map((p, l) => BASE.map((_, i) => `<g class="pt" id="pt${l}${i}"><circle r="${i ? 8.5 : 9}" fill="${i ? p.cor : p.cor2}" stroke="${i ? p.cor2 : p.cor}" stroke-width="3"/></g>`).join('')).join('')}<g id="bola">${BOLA}</g></svg>`; el.dataset.n = ''; }
  const e = m.ev[m.ev.length - 1], n = e ? e.n : 0; if (el.dataset.n === String(n)) return; el.dataset.n = n;
  let h = n * 7919 + 13; const rnd = () => (h = (h * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, r = v => (rnd() - .5) * v;
  const lado = e ? e.lado : null, parado = !e || lado == null, av = parado ? 0 : { gol: 70, chance: 65, defesa: 60, escanteio: 75, falta: 35, penalti: 20 }[e.tipo] || 30;
  const pos = [0, 1].map(l => BASE.map(([x, y], i) => { let X = x, Y = y; if (!parado) { const ataca = l === lado; X += i ? (ataca ? av * (.6 + i * .22) : -i * 14) : ataca ? 12 : 0; if (i) { X += r(36); Y += r(46); } else Y += r(24); } X = Math.max(14, Math.min(372, X)); Y = Math.max(16, Math.min(184, Y)); return [l ? 400 - X : X, Y]; }));
  pos.forEach((t, l) => t.forEach(([x, y], i) => { $(`#pt${l}${i}`).style.transform = `translate(${x}px,${y}px)`; }));
  let bx = 200, by = 100;
  if (!parado) { const dir = x => lado ? 400 - x : x; [bx, by] = { gol: [dir(400), 100 + r(30)], chance: [dir(398), rnd() < .5 ? 62 : 138], defesa: [dir(374), 100 + r(40)], escanteio: [dir(394), rnd() < .5 ? 8 : 192], falta: [dir(235 + rnd() * 60), 50 + rnd() * 100] }[e.tipo] || [dir(328), 100]; }
  $('#bola').style.transform = `translate(${bx}px,${by}px)`;
}
function reage(e, m, a, b) {
  if (e.tipo === 'gol') { if (!e.pen) { Som.toca('chute'); setTimeout(() => Som.toca('gol'), 420); grito('GOOOL!', (e.lado ? b : a).cor, e.autor); } }
  else if (e.tipo === 'fim') Som.toca('fimjogo'); else if (['apito', 'falta', 'penalti', 'livre'].includes(e.tipo)) { Som.toca('apito'); if (e.tipo === 'penalti') grito('PÊNALTI!', '#ff6b2c'); if (e.tipo === 'livre') grito('TIRO LIVRE!', '#ffce2e'); }
  else if (!e.pen) Som.toca('uh');
}
function grito(t, cor, sub) { const g = $('#c-grito'); if (!g) return; g._h = null; g.innerHTML = `<div style="--c:${cor}"><b>${t}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`; clearTimeout(grito.t); grito.t = setTimeout(() => { g.innerHTML = ''; }, 2300); }

/* gol com cinco zonas */
const Z = { se: [92, 62, 'Canto alto esquerdo'], sd: [308, 62, 'Canto alto direito'], ie: [92, 140, 'Canto baixo esquerdo'], id: [308, 140, 'Canto baixo direito'], meio: [200, 100, 'Meio'], esq: [92, 100, 'Lado esquerdo'], dir: [308, 100, 'Lado direito'] };
let penK = '';
const TRACO = 'stroke-linecap="round" stroke-linejoin="round"', LUVA = '<circle cx="-49" cy="-32" r="9" fill="#fff" stroke="#0a1a52" stroke-width="4"/>';
const membro = (d, cor, l = 9) => `<path d="${d}" stroke="#0a1a52" stroke-width="${l + 7}" ${TRACO}/><path d="${d}" stroke="${cor}" stroke-width="${l}" ${TRACO}/>`;
const espelha = s => `<g transform="scale(-1 1)">${s}</g>`;
const goleiro = t => { const br = c => `<g class="${c}">${membro('M-15 -14L-46 -30', t.cor, 10)}${LUVA}</g>`, pe = c => `<g class="${c}">${membro('M-8 20L-15 58', '#fff', 8)}</g>`;
  return `<g id="gk"><g class="gk-c">${pe('gk-p')}${espelha(pe('gk-p'))}<path d="M-19 -22H19L15 24H-15z" fill="${t.cor}" stroke="#0a1a52" stroke-width="4" stroke-linejoin="round"/><circle cy="-38" r="14" fill="#e9b48a" stroke="#0a1a52" stroke-width="4"/><path d="M-14 -40Q-13 -56 0 -55Q13 -56 14 -40Q0 -47 -14 -40z" fill="#2a1a14"/>${br('gk-b')}${espelha(br('gk-b'))}</g></g>`; };
// quem bate aparece de costas: corre, arma a perna e chuta
const batedor = (t, n) => { const pe = c => `<g class="${c}">${membro('M9 32L11 56', '#c98d63', 8)}<path d="M11 58H16" stroke="#0a1a52" stroke-width="15" ${TRACO}/><path d="M11 58H16" stroke="#ffce2e" stroke-width="8" ${TRACO}/></g>`, br = c => `<g class="${c}">${membro('M17 -15L33 7', '#c98d63', 8)}</g>`;
  return `<g id="bt"><ellipse cy="64" rx="26" ry="6" fill="#0a1a52" opacity=".3"/><g class="bt-c">${espelha(pe('bt-pe'))}${pe('bt-pd')}${espelha(br('bt-be'))}${br('bt-bd')}<path d="M-16 18H16L19 37H3L0 29L-3 37H-19z" fill="${t.cor2}" stroke="#0a1a52" stroke-width="4" stroke-linejoin="round"/><path d="M-13 -24H13L24 -13L17 -3L16 21H-16L-17 -3L-24 -13z" fill="${t.cor}" stroke="#0a1a52" stroke-width="4" stroke-linejoin="round"/><text y="13" text-anchor="middle" class="bt-n">${n}</text><circle cy="-39" r="14" fill="#2a1a14" stroke="#0a1a52" stroke-width="4"/></g></g>`; };
// o corpo do goleiro para onde as luvas alcancam o canto escolhido
function pulo(z) {
  const [x, y] = Z[z]; if (z === 'meio') return { corpo: 'translate(200px,112px) rotate(0deg)', bola: [200, 116] };
  const l = x < 200 ? -1 : 1, g = y < 100 ? 52 : y > 100 ? 80 : 66, r = g * Math.PI / 180; return { corpo: `translate(${x - l * 62 * Math.sin(r)}px,${y + 62 * Math.cos(r)}px) rotate(${l * g}deg)`, bola: [x, y] };
}
const LANCE = 560, VOA = 420; // ms ate o pe tocar na bola, e da bola ate o gol
function animaPen(k, rapido) {
  const barra = k.barra, pega = barra || k.esc[k.bate] === k.esc[k.pega], p = pulo(k.esc[k.pega]), [x, y] = barra ? [200 + (Z[k.esc[k.bate]][0] - 200) * .24, 176] : pega ? p.bola : Z[k.esc[k.bate]], chao = Math.max(y, 164), meio = k.esc[k.pega] === 'meio', ls = [];
  const an = (el, q, op) => { if (typeof el === 'string') el = $('#c-pen ' + el); const a = el.animate(q, { fill: 'forwards', ...op }); ls.push(a); };
  const g = (r, e = 1) => ({ transform: `rotate(${r}deg) scale(${e})` });
  $('#c-pen').classList.add('vai');
  // batedor
  an('#bt', [{ transform: 'translate(104px,240px) scale(1.12)' }, { transform: 'translate(170px,216px) scale(1.08)' }], { duration: LANCE - 60, easing: 'cubic-bezier(.4,0,.7,1)' });
  an('.bt-c', [0, -7, 0, -7, 0].map(v => ({ transform: `translateY(${v}px)` })), { duration: LANCE - 60 });
  an('.bt-pe', [g(0), g(-26), g(22), g(-20), g(0)], { duration: LANCE - 60 });
  an('.bt-pd', [{ ...g(0), offset: 0 }, { ...g(24), offset: .2 }, { ...g(-22), offset: .42 }, { ...g(-58), offset: .7, easing: 'ease-in' }, { ...g(8), offset: .84 }, { ...g(62, .9), offset: 1 }], { duration: LANCE / .84 });
  an('.bt-be', [g(0), g(-30), g(20), g(-65)], { duration: LANCE }); an('.bt-bd', [g(0), g(25), g(-20), g(-50)], { duration: LANCE });
  // bola: vai ao canto; se for gol, bate na rede e cai
  const b = (X, Y, e, r) => `translate(${X}px,${Y}px) scale(${e}) rotate(${r}deg)`;
  an('#pb', [{ transform: b(200, 286, 1, 0) }, { transform: b(x, y, .66, 620) }], { duration: barra ? VOA * .6 : VOA, delay: LANCE, easing: 'cubic-bezier(.2,.55,.5,1)' });
  if (barra) an('#pb', [{ transform: b(x, y, .66, 620) }, { transform: b(x + (x < 200 ? -60 : 60), 250, .85, 300), offset: .55, easing: 'ease-out' }, { transform: b(x + (x < 200 ? -95 : 95), 296, 1, 120) }], { duration: 620, delay: LANCE + VOA * .6 });
  if (k.livre) an('#bar-c', [0, -16, -16, 0].map(v => ({ transform: `translateY(${v}px)` })), { duration: 620, delay: LANCE - 40, easing: 'ease-out' });
  if (!pega) { an('#pb', [{ transform: b(x, y, .66, 620), easing: 'ease-in' }, { transform: b(x, chao, .6, 700), offset: .6 }, { transform: b(x + (x < 200 ? 7 : -7), chao - 9, .6, 740), offset: .78 }, { transform: b(x + (x < 200 ? 12 : -12), chao, .6, 780) }], { duration: 620, delay: LANCE + VOA }); an('#rede', [0, 5, -3, 2, 0].map(v => ({ transform: `translate(0,${v}px)` })), { duration: 420, delay: LANCE + VOA }); }
  // goleiro: agacha e pula para o canto que escolheu
  an('#gk', [{ transform: 'translate(200px,120px) rotate(0deg)' }, { transform: 'translate(200px,130px) rotate(0deg)', offset: .3, easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: p.corpo }], { duration: VOA + 200, delay: LANCE - 200 });
  for (const el of document.querySelectorAll('#c-pen .gk-b')) an(el, [g(0), { ...g(-25), offset: .3 }, meio ? g(-150, .62) : g(50, 1.3)], { duration: VOA + 200, delay: LANCE - 200 });
  if (!meio) for (const [i, el] of document.querySelectorAll('#c-pen .gk-p').entries()) an(el, [g(0), { ...g(16), offset: .3 }, g(i ? -14 : 24)], { duration: VOA + 200, delay: LANCE - 200 });
  // comemora ou lamenta
  const q = { duration: 260, delay: LANCE + VOA + 240 };
  an('.bt-be', [g(pega ? 14 : -118)], q); an('.bt-bd', [g(pega ? 14 : -118)], q); an('.bt-pd', [g(0)], q);
  if (!pega) an('.bt-c', [0, -20, 0, -14, 0].map(v => ({ transform: `translateY(${v}px)` })), { duration: 800, delay: LANCE + VOA + 260 });
  if (rapido || matchMedia('(prefers-reduced-motion:reduce)').matches) for (const a of ls) a.finish(); else setTimeout(() => Som.toca('chute'), LANCE);
}
// tres jogadores na barreira, de frente
const barreira = t => `<g id="bar"><g id="bar-c">${[-38, 0, 38].map(x => `<g transform="translate(${x} 0)">${membro('M-7 22L-8 54', '#c98d63', 8)}${membro('M7 22L8 54', '#c98d63', 8)}<path d="M-15 14H15L17 32H3L0 26L-3 32H-17z" fill="${t.cor2}" stroke="#0a1a52" stroke-width="4" stroke-linejoin="round"/><path d="M-19 -22H19L16 18H-16z" fill="${t.cor}" stroke="#0a1a52" stroke-width="4" stroke-linejoin="round"/>${membro('M-18 -14L-4 10', '#c98d63', 7)}${membro('M18 -14L4 10', '#c98d63', 7)}<circle cy="-37" r="13" fill="#e9b48a" stroke="#0a1a52" stroke-width="4"/><path d="M-13 -39Q-12 -54 0 -53Q12 -54 13 -39Q0 -46 -13 -39z" fill="#2a1a14"/></g>`).join('')}</g></g>`;
function penalti(m, a, b) {
  const box = $('#c-pen'), k = m.pen; box.hidden = !k; $('#c-arena').hidden = !!k; if (!k) { penK = ''; box.innerHTML = ''; box._h = null; return; }
  const T = P(k.bate), G = P(k.pega), bato = k.bate === S.eu, pego = k.pega === S.eu, meu = bato || pego, foi = k.foi.includes(S.eu), id = k.id, nova = penK !== id;
  if (nova) {
    penK = id; box._vai = box._res = false; box.classList.remove('vai');
    box.innerHTML = `<svg viewBox="0 0 400 325" class="trave"><rect width="400" height="325" fill="#0a1a52"/><rect y="176" width="400" height="149" fill="#ff6b2c"/><path d="M0 178H400" stroke="#fff" stroke-width="4"/><g id="rede" stroke="#fff" stroke-width="1" opacity=".35">${[...Array(15)].map((_, i) => `<path d="M${50 + i * 20 + 10} 26V176"/>`).join('')}${[...Array(8)].map((_, i) => `<path d="M46 ${40 + i * 18}H354"/>`).join('')}</g><path d="M42 178V24H358V178" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round"/>
    ${goleiro(G)}
    <g id="zonas">${(k.livre ? D.LADOS : D.ZONAS).map(z => [z, Z[z]]).map(([z, [x, y, n]]) => `<g class="zona" data-f="zona" data-z="${z}" tabindex="0" role="button" aria-label="${n}"><ellipse cx="${x}" cy="${y}" rx="${k.livre ? 44 : 35}" ry="${k.livre ? 62 : 35}"/><circle cx="${x}" cy="${y}" r="13" class="alvo"/></g>`).join('')}</g>
    ${k.livre ? barreira(G) : ''}<circle cx="200" cy="290" r="5" fill="#fff"/>${batedor(T, k.nota)}<g id="pb"><g transform="scale(2)">${BOLA}</g></g></svg><div class="ptxt" id="p-txt"></div>`;
    $('#p-txt')._h = null; if (meu && !k.vai) Som.toca('vez');
  }
  box.classList.toggle('escolhe', meu && !foi && !k.vai);
  for (const z of box.querySelectorAll('.zona')) { z.classList.toggle('minha', k.esc[S.eu] === z.dataset.z && !k.vai); z.setAttribute('tabindex', meu && !foi && !k.vai ? 0 : -1); }
  const nomes = `<b>${esc(k.j)}</b> (${esc(T.time)}) contra <b>${esc(k.g)}</b> (${esc(G.time)})`;
  poe('p-txt', k.res ? `<strong class="${k.res}">${{ gol: 'GOL!', defesa: 'DEFENDEU!', barreira: 'NA BARREIRA!' }[k.res]}</strong><p>${nomes}</p>` : k.vai ? `<strong>Lá vai ${esc(k.j)}…</strong><p>${nomes}</p>` : `<strong>${bato ? (foi ? 'Escolha feita!' : k.livre ? 'Qual lado você bate?' : 'Onde você vai bater?') : pego ? (foi ? 'Escolha feita!' : k.livre ? 'Qual lado você defende?' : 'Para onde o goleiro pula?') : k.livre ? 'Tiro livre!' : 'Pênalti!'} <span id="p-seg"></span></strong><p>${nomes}</p>`);
  if (k.vai && !box._vai) { box._vai = true; animaPen(k, !!k.res || (nova && !A)); }
  if (k.res && !box._res) { box._res = true; if (A && !nova) Som.toca(k.res === 'gol' ? 'gol' : 'uh'); }
}
/* ---------- podio ---------- */
CASCA.fim = () => cab() + `<main class="fim"><h1 id="f-tit"></h1><section class="podio" id="f-podio"></section><div id="f-vale"></div><section class="quadro" id="f-time"></section><section class="quadro" id="c-art"></section><section class="quadro" id="c-tab"></section><section class="quadro" id="c-chave"></section><div class="rodape" id="f-ir"></div></main>`;
PINTA.fim = () => {
  const c = S.jogo.c, [o, p, b] = c.podio, O = P(o), meu = c.podio.indexOf(S.eu);
  poe('f-tit', meu === 0 ? 'O ouro é seu!' : meu > 0 ? `Você levou ${meu === 1 ? 'a prata' : 'o bronze'}!` : `${esc(O.time)} é ouro!`);
  if (poe('f-podio', [[p, 1], [o, 0], [b, 2]].filter(x => x[0]).map(([id, i]) => { const t = P(id); return `<div class="deg d${i + 1}">${medalha(i)}${escudo(t)}<b>${esc(t.time)}</b><small>${t.bot ? 'Robô' : esc(t.nome)}</small><span>${i + 1}º</span></div>`; }).join('')) && A && A.jogo && A.jogo.fase === 'copa') { Som.toca('festa'); confete(); }
  poe('f-time', `<h2>O time de ouro</h2><div class="figs">${O.esc.vagas.map(id => figurinha(O.elenco.find(j => j.id === id))).join('')}</div>`);
  artilheiros(c); $('#c-tab').hidden = !c.tabela; poe('c-tab', c.tabela ? '<h2>Fase de grupos</h2>' + tabela(c) : ''); chave(c);
  poe('f-vale', !S.contas ? '' : `<p>${S.vale ? 'Este título vale para o pódio do dia.' : 'Este não vale para o pódio do dia: precisa de pelo menos duas pessoas jogando.'}</p><button class="b" data-f="dia">${ico('trofeu')}Ver pódio do dia</button>`);
  poe('f-ir', dono() ? '<button class="b forte grande" data-f="denovo">Jogar de novo</button>' : `<p>Esperando ${esc((S.gente.find(m => m.id === S.dono) || {}).nome || '')} abrir outra rodada</p>`);
};

/* ---------- relogio da tela ---------- */
function bate() {
  if (!S || !S.jogo) return; const g = S.jogo, t = relogio();
  if (g.fase === 'leilao' && $('#l-barra')) {
    const l = g.l, f = Math.max(0, l.fim - t), s = l.vendido ? 0 : Math.ceil(f / 1000), pct = l.vendido ? 0 : Math.min(1, f / l.dur);
    $('#l-barra').style.transform = `scaleX(${pct})`; document.querySelector('.palco').classList.toggle('quente', !l.vendido && s <= 5);
    poe('l-seg', led(s, 2) + '<small>segundos</small>');
    const lid = l.lider && P(l.lider);
    poe('l-fala', l.vendido ? (lid ? `Vendido para <b>${esc(lid.time)}</b> por ${l.lance}!` : 'Fica para a próxima.') : !lid ? (s <= 4 ? 'Ninguém? Última chance!' : 'Quem dá o primeiro lance?') : f > 5200 ? `Eu tenho <b>${l.lance}</b>! Quem dá mais?` : f > 3500 ? 'Dou-lhe uma…' : f > 1800 ? 'Dou-lhe duas…' : 'Dou-lhe três…');
    if (s !== tiqueS && !l.vendido && s <= 5 && s > 0) Som.toca('tique'); tiqueS = s;
  } else if (g.fase === 'escala') { const s = Math.max(0, Math.ceil((g.fim - t) / 1000)); poe('e-seg', led(s, 2)); if (s !== tiqueS && s <= 5 && s > 0) Som.toca('tique'); tiqueS = s; }
  else if (g.fase === 'copa') {
    const m = g.c.ms.find(x => x.id === foco), sg = $('#p-seg'); if (m && m.pen && !m.pen.vai && sg) poe(sg, String(Math.max(0, Math.ceil((m.pen.fim - t) / 1000))));
    if (g.c.prox) poe($('#c-prox'), g.c.ms.some(x => x.nome === 'Final' && x.rod === g.c.rod) ? 'Pódio em instantes' : `Próxima fase em ${Math.max(0, Math.ceil((g.c.prox - t) / 1000))}`);
  }
}
setInterval(bate, 100);

/* ---------- animacoes ---------- */
const calmo = matchMedia('(prefers-reduced-motion:reduce)');
function anima(e, c) { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }
function voaMoedas(id) {
  if (calmo.matches || document.hidden) return; const de = $('#l-lance'), para = id === S.eu ? $('#l-meu') : document.getElementById('r-' + id); if (!de || !para) return;
  const a = para.getBoundingClientRect(), b = $('#l-fig').getBoundingClientRect();
  for (let i = 0; i < 7; i++) { const c = document.createElement('i'); c.innerHTML = moeda; $('#voo').append(c); c.animate([{ transform: `translate(${a.x + a.width / 2}px,${a.y + 20}px) scale(.6)` }, { transform: `translate(${b.x + b.width / 2 + (i - 3) * 9}px,${b.y + b.height / 2 - 20}px) scale(1.1)`, offset: .8 }, { transform: `translate(${b.x + b.width / 2}px,${b.y + b.height / 2}px) scale(.3)`, opacity: 0 }], { duration: 750, delay: i * 55, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'both' }).onfinish = () => c.remove(); }
}
function confete() {
  if (calmo.matches) return;
  for (let i = 0; i < 90; i++) { const c = document.createElement('i'); c.className = 'conf'; c.style.background = ['#ffce2e', '#ff6b2c', '#fff', '#22a45d', '#57a5ff'][i % 5]; $('#voo').append(c); const x = Math.random() * innerWidth; c.animate([{ transform: `translate(${x}px,-20px) rotate(0)` }, { transform: `translate(${x + (Math.random() - .5) * 200}px,${innerHeight + 30}px) rotate(${Math.random() * 1400}deg)` }], { duration: 2600 + Math.random() * 2600, delay: Math.random() * 1400, easing: 'cubic-bezier(.2,.4,.6,1)', fill: 'both' }).onfinish = () => c.remove(); }
}

/* ---------- janelas ---------- */
const janela = (q, tit, html, cls = '') => { const d = $('#dlg'); d.dataset.q = q; d.className = cls; d.innerHTML = `<div class="dt"><h2 id="dlg-t">${tit}</h2><button class="red" data-f="fecha" aria-label="Fechar">${ico('x')}</button></div>${html}`; if (!d.open) d.showModal(); d.scrollTop = 0; };
const COMO = `<ol class="como"><li><b>Leilão.</b> Cada técnico tem 100 moedas para montar um time de 5: um goleiro e quatro de linha. O número da camisa é a nota do jogador.</li><li><b>Lances.</b> Cada jogador fica 16 segundos na mesa e cada lance soma 3. O jogo guarda 1 moeda para cada vaga que falta. Moeda que sobra não vale nada.</li><li><b>Passar.</b> Se todo mundo passar, o martelo bate na hora.</li><li><b>Escalação.</b> 30 segundos para escolher formação, estilo e postura. Jogador fora de posição rende menos.</li><li><b>Estilos.</b> Contra-ataque vence pressão, pressão vence toque de bola, toque de bola vence contra-ataque.</li><li><b>Jogos.</b> Você pode mudar a tática com a bola rolando.</li><li><b>Pênalti.</b> Quem bate e quem defende escolhem um canto em segredo, em 10 segundos. O chute nunca vai para fora: só não é gol se o goleiro pular no mesmo canto. Empate no mata-mata vai direto para os pênaltis.</li><li><b>Tiro livre.</b> Mais difícil que o pênalti: só dá para bater na esquerda, no meio ou na direita, e a barreira ainda pode parar a bola. Quem tem nota maior erra menos.</li><li><b>Reações.</b> No leilão, as carinhas comentam a última compra. Dá para zoar, reclamar ou elogiar.</li><li class="so-conta"><b>Pódio do dia.</b> Conta os títulos de cada um, da meia-noite até as 23h59. Só vale campeonato com pelo menos duas pessoas.</li></ol>`;
let ed = null;
function abreLista() {
  if (dono() && !S.jogo) return editor();
  const times = [...new Set(lista.map(j => j.time))];
  janela('lista', `Jogadores (${lista.length})`, times.map(t => `<section class="lt"><h3>${escudo(D.kit(t))}${esc(t)}</h3><div class="minis">${lista.filter(j => j.time === t).sort((a, b) => b.ovr - a.ovr).map(j => `<div>${mini(j)}<b>${esc(j.nome)}</b><small>${j.pos}${j.sec.length ? '/' + j.sec.join('/') : ''}</small></div>`).join('')}</div></section>`).join(''), 'larga');
}
function editor() {
  ed = ed || lista.map(j => ({ ...j }));
  const op = (v, vazio) => (vazio ? ['', ...D.POS.filter(p => p !== 'GOL')] : D.POS).map(p => `<option value="${p}" ${p === v ? 'selected' : ''}>${p || '—'}</option>`).join('');
  janela('lista', `Jogadores (${ed.length})`, `<p>Mude nome, posição e nota, ou acrescente gente. Vale para esta sala e fica salvo neste aparelho.</p><div class="edt"><button class="b forte" data-f="edsalva">Salvar lista</button><button class="b" data-f="ednovo">${ico('mais')}Novo jogador</button><button class="b" data-f="edvolta">Lista original</button></div><datalist id="tt">${[...new Set(ed.map(j => j.time))].map(t => `<option value="${esc(t)}">`).join('')}</datalist><div class="ed">${ed.map((j, i) => `<div class="el" data-i="${i}"><input data-c="nome" aria-label="Nome" maxlength="22" value="${esc(j.nome)}" placeholder="Nome"><input data-c="time" aria-label="Time" list="tt" maxlength="18" value="${esc(j.time)}" placeholder="Time"><select data-c="pos" aria-label="Posição">${op(j.pos)}</select><select data-c="sec" aria-label="Segunda posição">${op(j.sec[0] || '', true)}</select><input data-c="ovr" aria-label="Nota" type="number" min="1" max="99" inputmode="numeric" value="${j.ovr}"><button class="red" data-f="edtira" aria-label="Remover ${esc(j.nome)}">${ico('x')}</button></div>`).join('')}</div>`, 'larga');
}
$('#dlg').addEventListener('input', e => { const l = e.target.closest('.el'), c = e.target.dataset.c; if (!l || !c) return; const j = ed[+l.dataset.i]; if (c === 'sec') j.cheio = false; j[c] = c === 'ovr' ? +e.target.value : c === 'sec' ? (e.target.value ? [e.target.value] : []) : e.target.value; });
$('#dlg').addEventListener('close', () => { ed = null; });
$('#dlg').addEventListener('click', e => { if (e.target === $('#dlg')) $('#dlg').close(); });

/* ---------- toques ---------- */
const nome = () => { const v = $('#nome').value.trim(); if (!v) { aviso('Escreva seu nome.'); $('#nome').focus(); return null; } guarda.poe('nome', v); return v; };
const chega = t => { const n = nome(); if (!n) return; const cod = $('#cod').value.trim(); if (t !== 'cria' && cod.length !== 5) { aviso('O código tem 5 letras.'); $('#cod').focus(); return; } criei = t === 'cria'; if (!ligado) return aviso('Conectando ao servidor. Tente de novo em instantes.'); tx({ t, nome: n, cod }); };
const F = {
  aba(b) { const n = $('#nome').value; nova = b.dataset.v === '1'; if (n) guarda.poe('nome', n); redesenha(); $(n ? '#senha' : '#nome').focus(); },
  contaok(b) { const n = nome(), s = $('#senha').value; if (!n) return; if (s.length < 6) { aviso('A senha precisa ter pelo menos 6 caracteres.'); return $('#senha').focus(); } if (!ligado) return aviso('Conectando ao servidor. Tente de novo em instantes.'); $('#contaok').disabled = true; setTimeout(() => { const x = $('#contaok'); if (x) x.disabled = false; }, 8000); tx({ t: 'conta', nova, nome: n, senha: s }); },
  desloga() { tx({ t: 'deslogar', ficha: conta && conta.ficha }); nova = false; },
  dia() { janela('dia', 'Pódio do dia', '<p>Quem mais ganhou campeonatos hoje. Zera à meia-noite.</p><div id="j-dia"></div>'); pintaDia(); pegaDia(); },
  reage(b) { if (b.getAttribute('aria-disabled') === 'true') return; tx({ t: 'reage', q: b.dataset.q }); anima(b, 'foi'); const t = document.querySelectorAll('#l-reage button'); for (const x of t) x.setAttribute('aria-disabled', 'true'); setTimeout(() => { for (const x of t) x.removeAttribute('aria-disabled'); }, 2600); },
  nada() {}, cria: () => chega('cria'), entra: () => chega($('#cod').value.trim() || document.activeElement !== $('#nome') ? 'entra' : 'cria'), assiste: () => chega('assiste'),
  como: () => janela('como', 'Como jogar', COMO), fecha: () => $('#dlg').close(),
  som() { Som.troca(); $('#bsom').innerHTML = ico(Som.ligado ? 'som' : 'mudo'); aviso(Som.ligado ? 'Som ligado' : 'Som desligado'); },
  sair: () => janela('sair', 'Sair da sala?', `<p>${S.jogo && S.jogo.fase !== 'fim' && eu() ? 'Seu time continua no automático e você não volta para ele.' : 'Você pode entrar de novo pelo código.'}</p><div class="dois"><button class="b forte" data-f="saiu">Sair</button><button class="b" data-f="fecha">Ficar</button></div>`),
  saiu() { $('#dlg').close(); tx({ t: 'sair' }); },
  async convida() { const url = location.origin + '/?sala=' + S.cod; if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title: 'Leilão Olimpíadas Jataí', text: `Entra na minha sala: ${S.cod}`, url }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(url); aviso('Link copiado! Mande para os amigos.'); } catch { janela('elo', 'Link da sala', `<p>Copie e mande para os amigos:</p><input readonly value="${esc(url)}" onfocus="this.select()">`); } },
  time: b => tx({ t: 'time', k: b.dataset.k }), papel: b => tx({ t: 'papel', ver: b.dataset.v === '1' }),
  meutime: () => janela('meutime', 'Criar meu time', `<label for="mt">Nome do time</label><input id="mt" maxlength="16" placeholder="Ex.: Pé Quente"><fieldset><legend>Cor</legend><div class="cores">${D.CORES.map((c, i) => `<label><input type="radio" name="cor" value="${c}" ${i ? '' : 'checked'}><span style="background:${c}"></span></label>`).join('')}</div></fieldset><button class="b forte" data-f="mtok">Usar esse time</button>`),
  mtok() { const n = $('#mt').value.trim(); if (!n) return aviso('Escreva o nome do seu time.'); tx({ t: 'time', nome: n, cor: $('[name=cor]:checked').value }); $('#dlg').close(); },
  n: b => tx({ t: 'ajuste', n: S.n + +b.dataset.v }), formato: b => tx({ t: 'ajuste', formato: b.dataset.v }), comeca: () => tx({ t: 'comeca' }), denovo: () => tx({ t: 'denovo' }), lista: () => abreLista(),
  ednovo() { ed.unshift({ nome: '', time: ed[0] ? ed[0].time : 'CBC', pos: 'ALA', sec: [], ovr: 80 }); editor(); $('.el input').focus(); },
  edtira(b) { ed.splice(+b.closest('.el').dataset.i, 1); const y = $('#dlg').scrollTop; editor(); $('#dlg').scrollTop = y; },
  edsalva() { const i = ed.findIndex(j => !j.nome.trim() || !j.time.trim() || !(j.ovr >= 1 && j.ovr <= 99)); if (i >= 0) { aviso('Falta nome, time ou nota de 1 a 99.'); document.querySelectorAll('.el')[i].querySelector('input').focus(); return; } guarda.poe('lista', ed); tx({ t: 'lista', lista: ed }); $('#dlg').close(); aviso('Lista salva.'); },
  edvolta() { guarda.poe('lista', null); tx({ t: 'lista', lista: null }); $('#dlg').close(); aviso('Lista original de volta.'); },
  lance(b) {
    const l = S.jogo.l; if (b.getAttribute('aria-disabled') === 'true') { if (!l.vendido && l.lider === S.eu) aviso('O maior lance já é seu.'); else if (!l.vendido && !l.naoCabe && !l.passou.includes(S.eu)) aviso(`Seu limite neste jogador é ${l.teto}.`); return; }
    const m = { t: 'lance', lote: l.n, mais: b.dataset.m === 'tudo' ? 'tudo' : +b.dataset.m, id: Date.now().toString(36) + '.' + ++nClique }; pend.set(m.id, m); if (pend.size > 40) pend.clear(); tx(m); anima(b, 'foi');
  },
  passa(b) { if (b.getAttribute('aria-disabled') !== 'true') tx({ t: 'passa', lote: S.jogo.l.n }); },
  ver: b => { const p = P(b.dataset.id); janela('ver', esc(p.time), `<p>${p.bot ? 'Robô' : esc(p.nome)} · ${p.moedas} moedas</p><ul class="elenco">${elenco(p)}</ul>`); },
  peca(b) { const i = +b.dataset.i, m = eu(); if (i === 0) return aviso('O goleiro fica no gol.'); if (pego === null) pego = i; else { if (pego !== i) { const v = [...m.esc.vagas]; [v[pego], v[i]] = [v[i], v[pego]]; tx({ t: 'escala', vagas: v }); } pego = null; } PINTA.escala(); },
  tat: b => tx({ t: 'escala', [b.dataset.k]: b.dataset.v }), pronto: () => tx({ t: 'escala', pronto: true }),
  foco(b) { foco = +b.dataset.id; marca = null; PINTA.copa(); },
  zona(b) { const m = meuPen(); if (m && m.id === foco) tx({ t: 'zona', jogo: m.id, z: b.dataset.z }); },
};
Object.assign(F, FOTOF);
document.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b || b.disabled) return; e.preventDefault(); F[b.dataset.f](b); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.zona')) { e.preventDefault(); F.zona(e.target); } });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.dataset.q === 'conta') F.contaok(); else F.entra(); });
mostra(); liga();

// Fotos dos jogadores: enviar, recortar e, para o dono do jogo, aprovar.
let leque = [], fechaEm = 0, meu = null, alvo = null, corte = null, ocupado = false, rolou = 0;
const FW = 400, FH = 440;
const aberto = () => fechaEm > performance.now();
const faltaTempo = () => { const h = (fechaEm - performance.now()) / 36e5; return h >= 48 ? `${Math.round(h / 24)} dias` : h >= 1.5 ? `${Math.round(h)} horas` : `${Math.max(1, Math.round(h * 60))} minutos`; };
const nomeJ = k => DADOS.JOGADORES.find(j => DADOS.chaveJ(j) === k) || { nome: k.split('|')[0], time: k.split('|')[1] };

function recebeFotos(m) { FOTOS = m.fotos; fechaEm = performance.now() + (m.resta || 0); if (!m.resta) fechaEm = 0; if (m.minhas) meu = m; pintaFotos(); }
async function pegaFotos() {
  if (!contas) return; if (conta && conta.chefe) return void pedeFotos({ a: 've' }, true); meu = null;
  try { const r = await fetch('/fotos', { cache: 'no-store' }); if (r.ok) recebeFotos(await r.json()); } catch {}
}
async function pedeFotos(o, quieto) {
  try {
    const r = await fetch('/fotos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...o, ficha: conta && conta.ficha }) }), m = await r.json();
    if (!r.ok) { if (!quieto) aviso(m.erro || 'Não deu certo. Tente de novo.'); return false; } recebeFotos(m); return true;
  } catch { if (!quieto) aviso('Sem conexão. Tente de novo.'); return false; }
}
function pintaFotos() {
  if ($('#i-leque')) poe('i-leque', leque.map(j => figurinha(j)).join(''));
  const chefe = conta && conta.chefe, n = chefe && meu ? meu.nEspera : 0;
  if ($('#i-fotos')) poe('i-fotos', contas && (aberto() || chefe) ? `<section class="quadro"><h2>Fotos dos jogadores</h2><p>${chefe ? (n ? `${n} ${n > 1 ? 'fotos esperando' : 'foto esperando'} você aprovar.` : aberto() ? `Envio aberto por mais ${faltaTempo()}. Nada para aprovar agora.` : 'O envio está fechado. Só você vê este quadro.') : `Coloque sua foto na figurinha. O envio fecha em ${faltaTempo()}.`}</p><button class="b" data-f="fotos">${ico('foto')}${chefe ? 'Cuidar das fotos' : 'Mandar foto'}</button></section>` : '');
}
function telaFotos() {
  const chefe = conta.chefe, y = $('#dlg').open && $('#dlg').dataset.q === 'fotos' ? $('#dlg').scrollTop : rolou, pode = chefe || aberto(), times = [...new Set(DADOS.JOGADORES.map(j => j.time))];
  const painel = !chefe ? '' : `<section class="fprazo"><p>${aberto() ? `Envio <b>aberto</b> por mais ${faltaTempo()}. Mudar o prazo para:` : 'Envio <b>fechado</b>. Abra por quanto tempo quiser:'}</p><div class="edt">${[[24, '1 dia'], [72, '3 dias'], [168, '7 dias']].map(([h, t]) => `<button class="b" data-f="fotoprazo" data-h="${h}">${aberto() ? '' : 'Abrir '}${t}</button>`).join('')}${aberto() ? '<button class="b forte" data-f="fotoprazo" data-h="0">Fechar agora</button>' : ''}</div></section>
  ${meu.nEspera ? `<h3>Para aprovar (${meu.nEspera})</h3><div class="fila">${meu.espera.map(f => { const j = nomeJ(f.j); return `<div><img src="data:image/jpeg;base64,${f.img}" alt="Foto enviada para ${esc(j.nome)}"><b>${esc(j.nome)}</b><small>${esc(j.time)} · enviada por ${esc(f.de)}${FOTOS[f.j] ? ' · troca a atual' : ''}</small><div class="dois"><button class="b forte" data-f="fotosim" data-id="${f.id}">Aprovar</button><button class="b" data-f="fotonao" data-id="${f.id}">Recusar</button></div></div>`; }).join('')}</div>${meu.nEspera > meu.espera.length ? '<p>As próximas aparecem conforme você decide.</p>' : ''}` : ''}`;
  const cada = j => {
    const k = DADOS.chaveJ(j), ok = FOTOS[k], m = meu.minhas.find(f => f.jogador === k && f.estado === 'espera'), minha = meu.minhas.find(f => f.id === ok), tira = m ? m.id : chefe || minha ? ok : null;
    return `<div>${ok ? `<img src="/foto/${ok}" alt="" loading="lazy">` : mini(j)}<b>${esc(j.nome)}</b><small>${m ? 'Esperando aprovação' : ok ? 'Com foto' : 'Sem foto'}</small>${pode ? `<span class="arq">${ok || m ? 'Trocar' : 'Mandar'}<input type="file" accept="image/*" data-j="${esc(k)}" aria-label="${ok || m ? 'Trocar' : 'Mandar'} foto de ${esc(j.nome)}"></span>` : ''}${tira ? `<button data-f="fototira" data-id="${tira}" aria-label="Apagar foto de ${esc(j.nome)}">Apagar</button>` : ''}</div>`;
  };
  janela('fotos', 'Fotos dos jogadores', painel + `<p>${pode ? `Ache o jogador e mande a foto.${chefe ? ' As suas entram na hora.' : ' Ela aparece no jogo depois de aprovada.'} Mande só a sua, ou a de quem deixou. De menor de 18 anos, só com o OK dos pais: qualquer pessoa com o link vê.` : 'O envio de fotos está fechado.'}</p>` + times.map(t => `<section class="lt"><h3>${escudo(DADOS.kit(t))}${esc(t)}</h3><div class="minis fotos">${DADOS.JOGADORES.filter(j => j.time === t).map(cada).join('')}</div></section>`).join(''), 'larga');
  $('#dlg').scrollTop = y; rolou = 0;
  // o dedo toca no proprio campo de arquivo: varios celulares ignoram um campo escondido apertado pelo codigo
  for (const c of document.querySelectorAll('#dlg .arq input')) { c.onclick = () => { c.value = ''; }; c.onchange = () => { const f = c.files[0]; if (!f) return; alvo = c.dataset.j; rolou = $('#dlg').scrollTop; aviso('Abrindo a foto…'); abreCorte(f); }; }
}
async function abreCorte(arq) {
  const url = URL.createObjectURL(arq), i = new Image();
  try { await new Promise((ok, nao) => { i.onload = ok; i.onerror = nao; i.src = url; }); if (!i.naturalWidth) throw 0; } catch { URL.revokeObjectURL(url); return aviso('Não consegui abrir essa foto. Tente outra, em JPG ou PNG.'); }
  const e = Math.min(1, 1400 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * e)); c.height = Math.max(1, Math.round(i.naturalHeight * e));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
  corte = { c, min: Math.max(FW / c.width, FH / c.height), z: 1, x: c.width / 2, y: c.height / 2 };
  janela('corte', `Foto de ${esc(nomeJ(alvo).nome)}`, `<p>Arraste para centralizar o rosto e aproxime na barra.</p><canvas id="corte" width="${FW}" height="${FH}" aria-label="Recorte da foto"></canvas><label class="zoom">Aproximar<input type="range" id="zoom" min="1" max="4" step="0.02" value="1"></label><div class="dois"><button class="b forte" data-f="fotovai">Enviar foto</button><button class="b" data-f="fotos">Voltar</button></div>`);
  const t = $('#corte'); let p = null;
  t.onpointerdown = q => { p = [q.clientX, q.clientY]; t.setPointerCapture(q.pointerId); };
  t.onpointermove = q => { if (!p) return; const k = FW / t.clientWidth / (corte.min * corte.z); corte.x -= (q.clientX - p[0]) * k; corte.y -= (q.clientY - p[1]) * k; p = [q.clientX, q.clientY]; pintaCorte(); };
  t.onpointerup = t.onpointercancel = () => { p = null; };
  $('#zoom').oninput = q => { corte.z = +q.target.value; pintaCorte(); }; pintaCorte();
}
function pintaCorte() {
  const { c, min, z } = corte, e = min * z, w = FW / e, h = FH / e; corte.x = Math.min(c.width - w / 2, Math.max(w / 2, corte.x)); corte.y = Math.min(c.height - h / 2, Math.max(h / 2, corte.y));
  const x = $('#corte').getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, corte.x - w / 2, corte.y - h / 2, w, h, 0, 0, FW, FH);
}
const umaVez = async f => { if (ocupado) return; ocupado = true; try { await f(); } finally { ocupado = false; } };
const FOTOF = {
  fotos: () => umaVez(async () => { if (tela && !$('#dlg').open) rolou = 0; if (!conta) { aviso('Entre na sua conta para mandar a foto.'); const s = $('#nome'); if (s) s.focus(); return; } if (await pedeFotos({ a: 've' })) telaFotos(); }),
  fotovai: b => umaVez(async () => {
    b.disabled = true; let d; for (const q of [.86, .7, .5, .3]) { d = $('#corte').toDataURL('image/jpeg', q).split(',')[1]; if (d.length < 115000) break; }
    if (await pedeFotos({ a: 'manda', j: alvo, img: d })) { aviso(conta.chefe ? 'Foto no jogo!' : 'Foto enviada! Falta aprovar.'); telaFotos(); } else b.disabled = false;
  }),
  fotosim: b => umaVez(async () => { if (await pedeFotos({ a: 'aprova', id: b.dataset.id })) telaFotos(); }),
  fotonao: b => umaVez(async () => { if (await pedeFotos({ a: 'apaga', id: b.dataset.id })) telaFotos(); }),
  fototira: b => umaVez(async () => { if (confirm('Apagar essa foto? Não dá para desfazer.') && await pedeFotos({ a: 'apaga', id: b.dataset.id })) telaFotos(); }),
  fotoprazo: b => umaVez(async () => { if (await pedeFotos({ a: 'prazo', horas: +b.dataset.h })) { aviso(+b.dataset.h ? 'Envio aberto!' : 'Envio fechado.'); telaFotos(); } }),
};

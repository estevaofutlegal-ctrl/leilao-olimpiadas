// Desenhos do jogo, todos em SVG.
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let _u = 0;
// estampa do uniforme dentro de um quadro w x h
function estampa(t, w, h, a = t.cor, b = t.cor2) {
  const f = `<rect width="${w}" height="${h}" fill="${a}"/>`, r = (x, y, l, k) => `<rect x="${x}" y="${y}" width="${l}" height="${k}" fill="${b}"/>`;
  return f + ({
    listras: () => [.13, .43, .73].map(x => r(w * x, 0, w * .14, h)).join(''),
    faixa: () => `<path d="M0 ${h * .1}L${w} ${h * .72}V${h}L0 ${h * .38}z" fill="${b}"/>`,
    metade: () => r(w / 2, 0, w / 2, h),
    argolas: () => [.16, .46, .76].map(y => r(0, h * y, w, h * .13)).join(''),
    seta: () => `<path d="M0 ${h * .18}L${w / 2} ${h * .55}L${w} ${h * .18}V${h * .4}L${w / 2} ${h * .77}L0 ${h * .4}z" fill="${b}"/>`,
    ombro: () => r(0, 0, w, h * .3),
    peito: () => r(0, h * .36, w, h * .3),
  }[t.padrao] || (() => ''))();
}
function escudo(t, cls = '') {
  const id = 'e' + ++_u, p = 'M4 5Q32 -2 60 5V38Q58 58 32 70Q6 58 4 38z';
  return `<svg class="escudo ${cls}" viewBox="0 0 64 72" aria-hidden="true"><clipPath id="${id}"><path d="${p}"/></clipPath><g clip-path="url(#${id})">${estampa(t, 64, 72)}<path d="M0 24H64V46H0z" fill="#0a1a52"/></g><path d="${p}" fill="none" stroke="#fff" stroke-width="4"/><text x="32" y="42.500" text-anchor="middle" font-size="21" fill="#fff" ${t.sigla.length > 2 ? 'textLength="42" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(t.sigla)}</text></svg>`;
}
// camisa vista de costas, com nome e nota; goleiro usa manga comprida e luvas
function camisa(t, nome, num, gol) {
  const id = 'c' + ++_u, a = gol ? t.cor2 : t.cor, b = gol ? t.cor : t.cor2;
  const corpo = gol ? 'M70 12Q100 30 130 12L160 22Q176 36 181 72L193 134L168 141L153 84L154 182Q100 191 46 182L47 84L32 141L7 134L19 72Q24 36 40 22z' : 'M70 12Q100 30 130 12L160 22Q172 30 197 72L169 91L153 72L154 182Q100 191 46 182L47 72L31 91L3 72Q28 30 40 22z';
  const n = nome.split(' ')[0].toUpperCase(), larg = Math.min(92, n.length * 12.5);
  const luva = x => `<g transform="translate(${x} 150)" fill="#fff" stroke="#0a1a52" stroke-width="3"><path d="M-12 -12H12V6Q12 20 0 20Q-12 20 -12 6z"/><path d="M-4 6V19M4 6V19" fill="none"/></g>`;
  return `<svg class="camisa" viewBox="0 0 200 196" aria-hidden="true"><clipPath id="${id}"><path d="${corpo}"/></clipPath>${gol ? luva(20) + luva(180) : ''}<g clip-path="url(#${id})">${estampa(t, 200, 196, a, b)}<path d="M47 60Q54 120 46 196H0V60zM153 60Q146 120 154 196H200V60z" fill="#000" opacity=".13"/><path d="M62 0Q100 44 138 0" fill="none" stroke="#fff" stroke-width="9"/></g><path d="${corpo}" fill="none" stroke="#0a1a52" stroke-width="5" stroke-linejoin="round"/><g text-anchor="middle" fill="#fff" stroke="#0a1a52" paint-order="stroke" stroke-linejoin="round"><text x="100" y="63" font-size="23" stroke-width="7" textLength="${larg}" lengthAdjust="spacingAndGlyphs">${esc(n)}</text><text x="100" y="152" font-size="104" stroke-width="12" class="num">${num}</text></g></svg>`;
}
const NIVEL = o => o >= 88 ? 'ouro' : o >= 85 ? 'prata' : 'bronze';
let FOTOS = {}; // jogador -> foto aprovada
const fotoFig = j => { const id = FOTOS[DADOS.chaveJ(j)]; return id ? `<div class="fig-foto"><img src="/foto/${id}" alt="" onerror="this.parentNode.remove()"><b>${j.ovr}</b></div>` : ''; }; // sem a foto, aparece a camisa que esta embaixo
function figurinha(j, cls = '') {
  const t = DADOS.kit(j.time);
  return `<article class="fig ${NIVEL(j.ovr)} ${cls}" style="--c:${t.cor};--c2:${t.cor2}"><div class="fig-in"><span class="fig-pos">${j.pos}</span>${escudo(t)}${camisa(t, j.nome, j.ovr, j.pos === 'GOL')}${fotoFig(j)}<div class="fig-nome"><b style="--k:${Math.min(1, 10.5 / j.nome.length).toFixed(2)}">${esc(j.nome)}</b><small>${esc(j.time)}${j.sec.length ? ' · também ' + j.sec.join(' e ').toLowerCase() : ''}</small></div></div></article>`;
}
const mini = (j, cls = '') => `<span class="mini ${cls}" title="${esc(j.nome)}">${camisa(DADOS.kit(j.time), j.nome, j.ovr, j.pos === 'GOL')}</span>`;
// placar luminoso de sete segmentos
const SEG = ['M2.500 1H9.500L8 3H4z', 'M10.500 2V9L8.700 8V3.800z', 'M10.500 11V18L8.700 16.200V12z', 'M2.500 19H9.500L8 17H4z', 'M1.500 11V18L3.300 16.200V12z', 'M1.500 2V9L3.300 8V3.800z', 'M2.800 10L4 9H8L9.200 10L8 11H4z'];
const DIG = { 0: '1111110', 1: '0110000', 2: '1101101', 3: '1111001', 4: '0110011', 5: '1011011', 6: '1011111', 7: '1110000', 8: '1111111', 9: '1111011', '-': '0000001', ' ': '0000000' };
const led = (v, n = 2) => `<span class="led" role="img" aria-label="${v}">${String(v).padStart(n, ' ').split('').map(c => `<svg viewBox="0 0 12 20" aria-hidden="true">${SEG.map((d, i) => `<path d="${d}" class="${DIG[c][i] === '1' ? 'on' : ''}"/>`).join('')}</svg>`).join('')}</span>`;
const BOLA = '<g class="bola"><circle r="7" fill="#fff" stroke="#0a1a52" stroke-width="1.800"/><path d="M0 -3.500L3.300 -1L2 3H-2L-3.300 -1z" fill="#0a1a52"/></g>';
const moeda = '<svg class="ico moeda" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="#ffce2e" stroke="#9a6200" stroke-width="2"/><circle cx="12" cy="12" r="6.500" fill="none" stroke="#c98a00" stroke-width="1.800"/></svg>';
const medalha = i => `<svg class="medalha" viewBox="0 0 48 64" aria-hidden="true"><path d="M8 0H22L30 30H18z" fill="#e5434a"/><path d="M40 0H26L18 30H30z" fill="#fff"/><circle cx="24" cy="43" r="19" fill="${['#ffce2e', '#d5dbe6', '#dd8a4b'][i]}" stroke="${['#9a6200', '#6d7890', '#7c4115'][i]}" stroke-width="3"/><text x="24" y="53" text-anchor="middle" font-size="29" fill="#0a1a52">${i + 1}</text></svg>`;
const martelo = '<svg class="martelo" viewBox="0 0 100 100" aria-hidden="true"><g class="cabo"><rect x="42" y="38" width="52" height="11" rx="5" fill="#c9803d" stroke="#0a1a52" stroke-width="4"/><rect x="18" y="16" width="30" height="54" rx="6" fill="#a65a22" stroke="#0a1a52" stroke-width="4"/><path d="M18 28H48M18 58H48" stroke="#ffce2e" stroke-width="5"/></g><rect x="8" y="80" width="52" height="13" rx="5" fill="#7a3f14" stroke="#0a1a52" stroke-width="4"/></svg>';
const trofeu = '<svg class="trofeu" viewBox="0 0 120 130" aria-hidden="true"><g stroke="#0a1a52" stroke-width="5" stroke-linejoin="round"><path d="M30 22H12Q10 56 40 60M90 22H108Q110 56 80 60" fill="none" stroke-width="13"/><path d="M30 22H12Q10 56 40 60M90 22H108Q110 56 80 60" fill="none" stroke="#ffce2e" stroke-width="5"/><path d="M28 10H92Q94 66 66 78V94H54V78Q26 66 28 10z" fill="#ffce2e"/><path d="M34 96H86V120H34z" fill="#e5434a"/></g><path d="M41 18Q41 48 52 62" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75"/></svg>';
const I = { foto: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>',
  elo: '<path d="M10 14a4.500 4.500 0 0 0 6.400 0l3-3a4.500 4.500 0 0 0-6.400-6.400l-1 1M14 10a4.500 4.500 0 0 0-6.400 0l-3 3a4.500 4.500 0 0 0 6.400 6.400l1-1"/>',
  livro: '<path d="M12 6Q8 3.500 3 4.500V19Q8 18 12 20.500Q16 18 21 19V4.500Q16 3.500 12 6zM12 6V20"/>',
  som: '<path d="M4 9.500V14.500H8L13 19V5L8 9.500zM16.500 9Q18.500 12 16.500 15M19 6.500Q22.500 12 19 17.500"/>',
  mudo: '<path d="M4 9.500V14.500H8L13 19V5L8 9.500zM16.500 9.500L21.500 14.500M21.500 9.500L16.500 14.500"/>',
  sair: '<path d="M10 4H5V20H10M9 12H21M17 8L21 12L17 16"/>',
  x: '<path d="M5 5L19 19M19 5L5 19"/>', mais: '<path d="M12 4V20M4 12H20"/>', menos: '<path d="M4 12H20"/>',
  trofeu: '<path d="M7 4H17V10Q17 15 12 15Q7 15 7 10zM7 6H3.500Q3.500 11 7.500 11.500M17 6H20.500Q20.500 11 16.500 11.500M12 15V19M8 20.500H16"/>',
  certo: '<path d="M4 13L10 19L20 6"/>', gente: '<circle cx="9" cy="8" r="4"/><path d="M2 20Q2 14 9 14Q16 14 16 20M16 4.500Q20 5 20 8.500Q20 12 16.500 12M18.500 14.500Q22 16 22 20"/>',
};
const ico = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;
// quadra deitada 400x200
const QUADRA = '<rect width="400" height="200" fill="#1c55cf"/><path d="M4 48H8Q72 52 72 100Q72 148 8 152H4zM396 48H392Q328 52 328 100Q328 148 392 152H396z" fill="#ff6b2c"/><g fill="none" stroke="#fff" stroke-width="2.500"><rect x="4" y="4" width="392" height="192"/><path d="M200 4V196M4 48H8Q72 52 72 100Q72 148 8 152H4M396 48H392Q328 52 328 100Q328 148 392 152H396"/><circle cx="200" cy="100" r="34"/></g><g fill="#fff"><circle cx="200" cy="100" r="3.500"/><circle cx="72" cy="100" r="2.500"/><circle cx="328" cy="100" r="2.500"/></g>';

// carinhas das reacoes do leilao
const ROSTO = (() => {
  const t = 'stroke="#0a1a52" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"', cara = (cor, x) => `<circle cx="24" cy="25" r="19" fill="${cor}" ${t}/>${x}`, olhos = (y = 22) => `<g fill="#0a1a52"><circle cx="17" cy="${y}" r="2.600"/><circle cx="31" cy="${y}" r="2.600"/></g>`;
  return {
    rindo: cara('#ffce2e', `<path d="M12.500 22Q16 17.500 19.500 22M28.500 22Q32 17.500 35.500 22" fill="none" ${t}/><path d="M13 27H35Q34 38 24 38Q14 38 13 27z" fill="#a3230a" ${t}/><path d="M16.500 28.500H31.500V31H16.500z" fill="#fff"/><path d="M9.500 23Q4 28 7 31Q10.500 32 11 26zM38.500 23Q44 28 41 31Q37.500 32 37 26z" fill="#57a5ff" stroke="#0a1a52" stroke-width="1.500"/>`),
    palhaco: `<g fill="#ff6b2c" ${t}><circle cx="7.500" cy="17" r="6.500"/><circle cx="40.500" cy="17" r="6.500"/><circle cx="6" cy="27" r="5"/><circle cx="42" cy="27" r="5"/></g>` + cara('#fff6e6', `<path d="M17 14V26M31 14V26" stroke="#57a5ff" stroke-width="4" stroke-linecap="round"/>${olhos(20)}<path d="M12 29Q24 43 36 29Q24 34 12 29z" fill="#e0344a" ${t}/><circle cx="24" cy="26" r="5" fill="#e0344a" ${t}/><path d="M18 7L24 -1L30 7z" fill="#22a45d" ${t}/>`),
    bravo: cara('#ff6b3d', `<path d="M11 16L20 20.500M37 16L28 20.500" ${t} stroke-width="3.600"/>${olhos(24)}<path d="M15 35Q24 27.500 33 35z" fill="#fff" ${t}/><path d="M7 9Q5 5 9 2M41 9Q43 5 39 2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`),
    triste: cara('#ffce2e', `<path d="M12 17Q15 14.500 19 15.500M36 17Q33 14.500 29 15.500" fill="none" ${t}/>${olhos(22)}<path d="M17 35Q24 28.500 31 35" fill="none" ${t}/><path d="M14 26V40Q17 43 20 40V26zM28 26V40Q31 43 34 40V26z" fill="#57a5ff" stroke="#0a1a52" stroke-width="1.500"/>`),
    boa: cara('#ffce2e', `<path d="M16.500 14L18.500 18.500L23 19L19.500 22L20.500 26.500L16.500 24L12.500 26.500L13.500 22L10 19L14.500 18.500zM31.500 14L33.500 18.500L38 19L34.500 22L35.500 26.500L31.500 24L27.500 26.500L28.500 22L25 19L29.500 18.500z" fill="#ff6b2c" stroke="#0a1a52" stroke-width="1.600" stroke-linejoin="round"/><path d="M15 30Q24 40 33 30z" fill="#a3230a" ${t}/>`),
    frio: cara('#8fd0ff', `<path d="M9 18H39L37 24Q31 28 27 23L24 20.500L21 23Q17 28 11 24z" fill="#0a1a52" ${t}/><path d="M13 20L17 20" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M17 33H27Q31 33 32 30" fill="none" ${t}/>`),
  };
})();
const rosto = q => `<svg class="rosto" viewBox="0 -3 48 50" aria-hidden="true">${ROSTO[q]}</svg>`;

// Fotos dos jogadores: qualquer conta envia enquanto o envio esta aberto, e so aparecem depois que o chefe aprova.
const { randomUUID } = require('crypto'), D = require('./public/dados.js');
const LARG = 400, ALT = 440, PESO = 90000, POR_CONTA = 6, TOTAL = 400, HORA = 36e5;
const JOGADORES = new Set(D.JOGADORES.map(D.chaveJ));

// So JPEG de 400 x 440, que e o que a tela de recorte do jogo gera. Devolve null se for outra coisa.
function leFoto(b64) {
  if (typeof b64 !== 'string' || b64.length > PESO * 1.4 || !/^[A-Za-z0-9+/]+=*$/.test(b64)) return null;
  const b = Buffer.from(b64, 'base64'); if (b.length > PESO || b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1]; if (m === 0xff) { i++; continue; }
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return b.readUInt16BE(i + 5) === ALT && b.readUInt16BE(i + 7) === LARG ? b : null;
    if (m === 0xda || m === 0xd9) return null;
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

function abreFotos(contas, chefe) {
  const cheio = new Map(); let memo = null; // fotos aprovadas ficam na memoria
  const ehChefe = c => !!c && contas.chaveNome(c.nome) === chefe;
  const geral = async () => {
    if (!memo) { const b = await contas.banco(), [ok, ate] = await Promise.all([b.fotosOk(), b.leAjuste('fotos_ate')]); memo = { fotos: Object.fromEntries(ok.map(f => [f.jogador, f.id])), ate: Number(ate) || 0 }; }
    return { fotos: memo.fotos, resta: Math.max(0, memo.ate - Date.now()) };
  };
  const estado = async c => {
    const b = await contas.banco(), [g, minhas] = await Promise.all([geral(), b.fotosDe(c.id)]), o = { ...g, minhas };
    if (ehChefe(c)) { const e = await b.fotosEspera(8); o.chefe = true; o.nEspera = e.n; o.espera = e.lista.map(f => ({ id: f.id, j: f.jogador, de: f.nome, img: f.dado.toString('base64') })); }
    return o;
  };
  const ACOES = {
    async ve() {},
    async manda(c, m, b) {
      const dono = ehChefe(c); if (!dono && !(await geral()).resta) return 'O envio de fotos está fechado.';
      if (!JOGADORES.has(m.j)) return 'Esse jogador não está na lista oficial.';
      const dado = leFoto(m.img); if (!dado) return 'Não consegui usar essa foto. Tente outra.';
      const e = (await b.fotosDe(c.id)).filter(f => f.estado === 'espera' && f.jogador !== m.j);
      if (!dono && e.length >= POR_CONTA) return `Você já tem ${POR_CONTA} fotos esperando aprovação.`;
      if (!dono && (await b.fotosEspera(0)).n >= TOTAL) return 'Tem muita foto na fila. Tente mais tarde.';
      const id = randomUUID(); await b.guardaFoto({ id, jogador: m.j, conta: c.id, dado }); if (dono) await b.aprovaFoto(id);
    },
    async apaga(c, m, b) { // cada um apaga as suas; o chefe apaga qualquer uma
      if (!ehChefe(c) && !(await b.fotosDe(c.id)).some(f => f.id === m.id)) return 'Essa foto não é sua.';
      await b.apagaFoto(String(m.id)); cheio.delete(m.id);
    },
    async aprova(c, m, b) { if (!ehChefe(c)) return 'Só o dono do jogo aprova.'; await b.aprovaFoto(String(m.id)); },
    async prazo(c, m, b) {
      if (!ehChefe(c)) return 'Só o dono do jogo abre o envio.'; if (![0, 24, 72, 168].includes(m.horas)) return 'Prazo inválido.';
      await b.poeAjuste('fotos_ate', String(m.horas ? Date.now() + m.horas * HORA : 0));
    },
  };
  return {
    ehChefe, geral,
    async imagem(id) { if (!Object.values((await geral()).fotos).includes(id)) return null; if (!cheio.has(id)) cheio.set(id, await (await contas.banco()).foto(id)); return cheio.get(id); },
    async faz(c, m) {
      if (!Object.hasOwn(ACOES, m.a)) return { erro: 'Pedido inválido.' };
      const e = await ACOES[m.a](c, m, await contas.banco()); if (m.a !== 've') memo = null;
      return e ? { erro: e } : estado(c);
    },
  };
}
module.exports = { abreFotos, leFoto };

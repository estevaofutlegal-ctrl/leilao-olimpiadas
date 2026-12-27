// Times, jogadores e regras de posicao. Usado pelo servidor e pela tela.
(function (g) {
  const TIMES = [
    { k: 'CBC', nome: 'CBC', sigla: 'CBC', cor: '#ffc629', cor2: '#1a1a1a', padrao: 'listras' },
    { k: 'DINAMICO', nome: 'Dinâmico', sigla: 'DIN', cor: '#12b59a', cor2: '#ffffff', padrao: 'faixa' },
    { k: 'JOSE FELICIANO', nome: 'José Feliciano', sigla: 'JFC', cor: '#f4742f', cor2: '#6b1f0a', padrao: 'metade' },
    { k: 'IPSG', nome: 'IPSG', sigla: 'IPS', cor: '#57a5ff', cor2: '#ffffff', padrao: 'argolas' },
    { k: 'EXITO', nome: 'Êxito', sigla: 'EXT', cor: '#e5434a', cor2: '#ffffff', padrao: 'seta' },
    { k: 'MILITAR', nome: 'Militar', sigla: 'MIL', cor: '#7f9a5f', cor2: '#2c3a20', padrao: 'ombro' },
    { k: 'TAIS', nome: 'Tais', sigla: 'TAI', cor: '#f1f1f4', cor2: '#7a3fb5', padrao: 'peito' },
    { k: 'JATAI', nome: 'Seleção Jataí', sigla: 'JTI', cor: '#22a45d', cor2: '#ffd84a', padrao: 'faixa' },
  ];
  const CORES = ['#ffc629', '#12b59a', '#f4742f', '#57a5ff', '#e5434a', '#7f9a5f', '#f1f1f4', '#c07bff'];
  const POS = ['GOL', 'FIXO', 'ALA', 'PIVÔ'];
  const FORM = {
    '1-2-1': ['GOL', 'FIXO', 'ALA', 'ALA', 'PIVÔ'],
    '2-1-1': ['GOL', 'FIXO', 'FIXO', 'ALA', 'PIVÔ'],
    '1-1-2': ['GOL', 'FIXO', 'ALA', 'PIVÔ', 'PIVÔ'],
  };
  // "FIXO/PIVÔ" rende 3 a menos na segunda posicao; "FIXO=PIVÔ" rende igual nas duas.
  const LISTA = `CBC: Luiz 89 GOL; Rui 83 GOL; Pepe 84 FIXO; Gabriel Lazzarotto 88 FIXO; Piro 89 FIXO=PIVÔ; Ricardinho 86 ALA; Burrao 86 ALA; Luquinhas 85 ALA; Quirino 83 ALA
Dinâmico: Xavier 87 GOL; Robinho 88 FIXO=ALA; Matsukawa 87 ALA; Pitta 86 ALA; Pietro 83 PIVÔ; João Félix 82 ALA
José Feliciano: Pietro 85 GOL; Joazin 85 GOL; Caio Motta 85 FIXO; Vicente 83 FIXO; Cabral 81 FIXO; Beicin 88 ALA; Taturana 85 ALA; Itelmista 83 ALA; LPPK 82 ALA; Lucão 79 ALA; Joaquim 86 PIVÔ; Gabriel 84 PIVÔ
IPSG: Turista 83 GOL; Murici 83 FIXO; Arthur jery 70 ALA; Pele 84 ALA; Luquinhas 84 ALA; P10 85 PIVÔ
Êxito: Antônio 81 GOL; Furquim 83 FIXO; Fernando 82 FIXO; Samuel 81 FIXO; Mosquito 79 ALA; José Gabriel 79 ALA; Paulino 87 PIVÔ; Paulinho Fofinho 50 ALA
Militar: Amorim 80 GOL; Mayus 80 FIXO; Lazao 80 ALA; Paulin 80 ALA; Matheus 85 ALA; Latão 83 PIVÔ/ALA
Tais: Carnaval 80 GOL; Bracin 88 GOL; Bispo 87 FIXO; Estevão 89 ALA; Ryan 89 ALA; Brunin 89 ALA; Pedro Henrique 84 ALA; Gabrielzin 80 ALA; Mandioquinha 79 ALA`;
  const JOGADORES = LISTA.split('\n').flatMap(l => {
    const [time, resto] = l.split(': ');
    return resto.split('; ').map(s => {
      const [, nome, ovr, p] = s.match(/^(.+) (\d+) (\S+)$/), [pos, sec] = p.split(/[/=]/);
      return { nome, time, pos, sec: sec ? [sec] : [], cheio: p.includes('='), ovr: +ovr };
    });
  });
  const chave = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
  const chaveJ = j => chave(j.nome) + '|' + chave(j.time); // ha nomes repetidos em times diferentes
  // Uniforme de um time pelo nome; times que nao conhecemos ganham uma cor fixa.
  function kit(nome) {
    const k = chave(nome), t = TIMES.find(x => x.k === k);
    if (t) return t;
    let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return { k, nome, sigla: k.replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'TIM', cor: CORES[h % CORES.length], cor2: '#14204a', padrao: ['peito', 'faixa', 'argolas', 'seta'][h % 4] };
  }
  // Nota do jogador numa posicao do time.
  function nota(j, pos) {
    if (!j) return 0;
    if (j.pos === pos) return j.ovr;
    if (j.sec.includes(pos)) return j.cheio ? j.ovr : j.ovr - 3;
    if (pos === 'GOL' || j.pos === 'GOL') return j.ovr - 25;
    return j.ovr - 12;
  }
  const D = { TIMES, CORES, POS, FORM, JOGADORES, kit, chave, chaveJ, nota, ESTILOS: ['toque', 'contra', 'pressao'], POSTURAS: ['defensiva', 'equilibrada', 'ofensiva'], ZONAS: ['se', 'sd', 'ie', 'id', 'meio'], LADOS: ['esq', 'meio', 'dir'], MOEDAS: 100, ELENCO: 5 };
  if (typeof module !== 'undefined') module.exports = D; else g.DADOS = D;
})(this);

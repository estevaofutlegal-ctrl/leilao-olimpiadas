// Frases da narracao. {a} atacante, {d} defensor, {g} goleiro que defende, {t} time que ataca, {u} time que defende.
module.exports = {
  gol: ['GOOOL DO {t}! {a} recebe no pivô, gira e fuzila!', 'GOOOL DO {t}! {a} aparece no segundo pau e só empurra!', 'GOOOL DO {t}! Bomba de {a}, sem chance para {g}!', 'GOOOL DO {t}! {a} dá um toquinho por cima de {g}. Que golaço!', 'GOOOL DO {t}! Tabela rápida e {a} chega batendo!', 'GOOOL DO {t}! {a} rouba a bola, sai na cara e não perdoa!', 'GOOOL DO {t}! {a} bate de bico, a bola beija a trave e entra!'],
  chance: ['{a} limpa a marcação e chuta raspando a trave.', '{a} acelera pela ala e bate cruzado. Passou perto!', 'Boa troca de passes do {t}, mas {a} isola.', '{a} solta a bomba e a bola explode na trave!', '{a} tenta a caneta em {d} e a torcida levanta.', '{a} gira no pivô e finaliza para fora.'],
  defesa: ['{g} fecha o ângulo e salva o {u}!', '{a} bate forte e {g} espalma. Que defesa!', '{d} chega na hora certa e corta o passe para {a}.', '{g} sai nos pés de {a} e fica com ela.', '{d} rouba a bola e arma o contra-ataque do {u}.', 'Pressão do {t}, mas {d} afasta o perigo.'],
  escanteio: ['{a} chuta, desvia em {d} e é escanteio para o {t}.', '{g} manda para escanteio com a ponta dos dedos!', 'Escanteio para o {t}. {a} vai para a cobrança.'],
  falta: ['{d} segura {a} e o juiz apita falta.', 'Entrada dura de {d} em {a}. Falta para o {t}.', '{a} protege a bola e sofre a falta de {d}.'],
  livre: ['{d} derruba {a} na entrada da área!', '{a} ia sair na cara do gol e {d} faz a falta!', 'Falta perigosa de {d} em {a}!'],
  // Reacoes do leilao. {j} jogador vendido, {v} preco, {m} moeda(s), {t} time que comprou.
  reacoes: {
    rindo: { outro: ['{v} {m} em {j}? Pagou caro demais!', '{v} {m} em {j}! Fez a alegria da sala!', 'Alguém tira a carteira do {t}!'], dono: ['Chora mais: {j} é meu!', 'Hahaha! Comprei e ainda sobrou troco.'], geral: ['Hahaha! Já vi que vai dar ruim.'] },
    palhaco: { outro: ['{t} caiu direitinho nessa!', '{v} {m} em {j}… Quem deixou?', 'Palmas para a pior compra do dia: {j}!'], dono: ['Tá bom, em {j} eu exagerei…', '{v} {m} em {j}. Nem eu acredito.'], geral: ['Quem vai ser o primeiro a micar?'] },
    bravo: { outro: ['{j} era MEU, {t}!', 'Só cobriu para me irritar, {t}!', '{t}, você passou por cima de mim por {j}!'], dono: ['Quem me fez pagar {v} em {j}?!', 'Parem de subir o preço!'], geral: ['Ninguém encosta no meu craque!'] },
    triste: { outro: ['Eu queria tanto {j}…', 'Lá se foi {j}. Meu time acabou.', 'Me vende {j}, {t}? Por favor…'], dono: ['Minhas {v} {m}… voltem!', 'Fiquei sem dinheiro por causa de {j}.'], geral: ['Já estou com pena das minhas moedas.'] },
    boa: { outro: ['Baita compra, {t}!', '{j} por {v}? Foi de graça!', 'Respeito. {j} joga muito.'], dono: ['{j} por {v}. Que negócio!', 'Craque em casa: {j}!'], geral: ['Bora que esse leilão vai ser bom!'] },
    frio: { outro: ['Vai ter volta, {t}.', 'Pode levar {j}. O próximo é meu.', 'Guardei as moedas, {t}. Você vai ver.'], dono: ['Podem falar. Tô tranquilo com {j}.', 'Isso é visão de jogo.'], geral: ['Só observando…'] },
  },
};

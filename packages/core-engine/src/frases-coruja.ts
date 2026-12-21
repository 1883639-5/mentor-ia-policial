// SPEC 6.19 — banco de frases do Inspetor Coruja. Regras do tom: sem elogio vazio, sem número inventado,
// bronca é sobre o comportamento (nunca sobre a pessoa) e sempre vem com o caminho de saída.
import type { Causa } from './cebraspe'
import type { TomAvaliacao } from './avaliacao'

export const CONTRAMEDIDAS: Record<Causa, (alvo: string) => string> = {
  falta_atencao: () => 'antes de marcar, sublinhe o comando (CERTO, ERRADO, EXCETO) e diga em uma frase por que a sua alternativa está certa.',
  desconhecimento: (alvo) => `volte à teoria de ${alvo} antes da próxima bateria; questão sem base vira chute.`,
  esquecimento: (alvo) => `revise ${alvo} em 24 h e de novo em 7 dias, e passe os erros para a Arena.`,
  confusao_conceitual: () => 'monte um quadro comparativo dos conceitos que você troca e guarde no Bizu do tópico.',
  interpretacao: () => 'leia o enunciado duas vezes e marque o que a banca pede antes de olhar as alternativas.',
  falta_tempo: () => 'treine em bateria cronometrada: 2 min por item, e pule o que passar disso.'
}

/** Abertura por tom. {freq} dias estudados, {dias} do período, {horas} estudadas, {plano} previstas. */
export const ABERTURAS: Record<TomAvaliacao, string[]> = {
  reconhecimento: [
    'Regularidade de quem passa: {freq} de {dias} dias e {horas} estudadas.',
    'Cronograma de quem leva a sério: {freq} de {dias} dias, {horas} no relógio.',
    'Você fez o combinado: {freq} de {dias} dias e {horas} de estudo.'
  ],
  ajuste: [
    'Constância boa, {freq} de {dias} dias. Agora é acertar o que escapa.',
    'A base está de pé: {freq} de {dias} dias. O que falta é eficiência.',
    '{freq} de {dias} dias com estudo. Bom ponto de partida para ajustar o método.'
  ],
  alerta: [
    'Sinal amarelo: {horas} de {plano} no período.',
    'Atenção: o cronograma ficou abaixo do que a prova pede. {horas} de {plano}.',
    'Vou ser direto: assim a prova chega antes do edital. {horas} de {plano}.'
  ],
  bronca: [
    'Sem rodeio: isso não é ritmo de quem quer a vaga. {freq} de {dias} dias, {horas} de {plano}.',
    'Chega de prometer para a próxima. {freq} de {dias} dias e {horas} de {plano}.',
    'O papel não mente: {horas} de {plano}, {freq} de {dias} dias. Precisamos mudar agora.'
  ]
}

export const FECHOS: Record<TomAvaliacao, string[]> = {
  reconhecimento: ['Mantenha o passo. Eu confiro dia {data}.', 'Siga assim e eu cobro o acerto dia {data}.'],
  ajuste: ['Eu confiro dia {data}.', 'Dia {data} a gente mede de novo.'],
  alerta: ['Dia {data} eu quero ver o número subir.', 'Eu volto dia {data}. Faça o primeiro bloco de amanhã valer.'],
  bronca: ['Amanhã começa pelo primeiro item da lista, sem negociação. Dia {data} eu cobro.', 'O caminho está escrito abaixo: cumpra o primeiro item amanhã. Dia {data} eu cobro.']
}

export const FORTES = {
  semIgnoradas: ['Nada ficou pulado.', 'Nenhuma atividade ignorada, e isso conta.'],
  alSubiu: ['O acerto subiu {delta} pontos.', 'Acerto {delta} pontos acima da avaliação anterior.'],
  reforcos: ['Os reforços saíram no prazo.', 'Nenhum reforço venceu.']
}

export const CRITICOS = {
  horas: ['Faltaram {faltam} para o plano.', 'O plano pedia mais {faltam}.'],
  disciplina: ['{nome} segue em {al}: é a primeira frente.', 'O ponto fraco é {nome}, com {al}.'],
  excesso: ['{tipo} levou {razao} o previsto; o tempo está escapando ali.', '{tipo} passou do ponto: {razao} o tempo previsto.'],
  poucaPratica: ['Questões ficaram com só {pct} do tempo.', 'Só {pct} do tempo foi em questões; é nelas que o acerto sobe.']
}

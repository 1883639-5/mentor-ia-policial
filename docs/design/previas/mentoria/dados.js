// Dados de exemplo da prévia. Nada aqui toca no app.
const NAV = [['briefing', 'Briefing'], ['semana', 'Semana'], ['foco', 'Cronômetro'], ['arena', 'Arena'], ['paineis', 'Painéis'], ['conquistas', 'Conquistas'], ['materiais', 'Materiais'], ['historico', 'Histórico'], ['bateria', 'Registrar bateria'], ['erros', 'Caderno de erros'], ['simulados', 'Simulados'], ['concurso', 'Concurso'], ['edital', 'Edital'], ['config', 'Configurações']]
const TELAS = [['briefing', 'Briefing'], ['conquistas', 'Conquistas'], ['desafios', 'Desafios'], ['perfil', 'Perfil'], ['config', 'Mentor'], ['icone', 'Ícone']]
const NIVEL = {
  facil: { nome: 'Fácil', esp: 'suindara', extra: 0, tom: 'Orienta com paciência.', reforco: 'Só quando o acerto fica bem abaixo da régua', questoes: '10 a 15', prazo: 'Folgado' },
  medio: { nome: 'Médio', esp: 'gaviao', extra: 60, tom: 'Cobra sem rodeio.', reforco: 'Sempre que o acerto fica abaixo da régua', questoes: '10 a 20', prazo: 'Normal' },
  dificil: { nome: 'Difícil', esp: 'orelhudo', extra: 120, tom: 'Severo. Dá bronca.', reforco: 'Também quando você passa raspando', questoes: '20 a 30', prazo: 'Apertado' }
}
const TIPO = { reforco: 'Reforço', teoria: 'Teoria', questoes: 'Questões', lei: 'Lei Seca' }
const hoje = [
  { t: 'reforco', s: 'Contabilidade', nivel: 'intenso', nota: 'expira em 47 h', urg: 1, min: 30 },
  { t: 'teoria', s: 'Noções de sistema operacional', nota: 'Informática', min: 60 },
  { t: 'questoes', s: 'Conceito de internet e intranet', nota: 'Informática', min: 45 },
  { t: 'lei', s: 'Princípios básicos', nota: 'Direito Penal', min: 30 }
]
// Trilhas: m = marcas dos cinco níveis, v = quanto a pessoa já tem
const TRILHAS = [
  { id: 'constancia', ic: 'semana', n: 'Constância', u: 'dias seguidos', m: [3, 7, 15, 30, 60], v: 11 },
  { id: 'horas', ic: 'foco', n: 'Horas', u: 'horas de estudo', m: [20, 60, 150, 300, 600], v: 64 },
  { id: 'questoes', ic: 'questoes', n: 'Questões', u: 'questões', m: [100, 500, 1500, 4000, 10000], v: 1430 },
  { id: 'pontaria', ic: 'alvo', n: 'Pontaria', u: 'baterias na régua', m: [5, 20, 50, 120, 250], v: 14 },
  { id: 'edital', ic: 'edital', n: 'Edital', u: 'tópicos concluídos', m: [10, 30, 70, 120, 200], v: 22 },
  { id: 'reforcos', ic: 'reforco', n: 'Reforços', u: 'reforços no prazo', m: [3, 10, 25, 60, 120], v: 9 },
  { id: 'arena', ic: 'arena', n: 'Arena', u: 'cards revisados', m: [100, 500, 1500, 4000, 10000], v: 420 },
  { id: 'simulados', ic: 'simulados', n: 'Simulados', u: 'simulados', m: [1, 3, 6, 12, 20], v: 0 }
]
const PATENTES = [['Novato', 0], ['Vigia', 3], ['Sentinela', 7], ['Batedor', 11], ['Rastreador', 18], ['Veterano', 26], ['Guardião', 35]]
// Textos e números em [fácil, médio, difícil]
const IDX = { facil: 0, medio: 1, dificil: 2 }
const DESAFIOS = [
  { id: 'cont', ic: 'alvo', tec: 'tijolo', n: 'Balanço no azul', sel: ['30 Q', '45 Q', '60 Q'], porque: 'Contabilidade está em 18% líquido, a pior das suas matérias.', t: ['30 questões de Contabilidade em 7 dias, com 50% líquido', '45 questões de Contabilidade em 5 dias, com 60% líquido', '60 questões de Contabilidade em 4 dias, com 65% líquido'], prazo: [7, 5, 4], extra: ['Sem tempo extra', '40 min a mais na semana', '1h10 a mais na semana'] },
  { id: 'info', ic: 'questoes', tec: 'petroleo', n: 'Rede limpa', sel: ['25 Q', '40 Q', '60 Q'], porque: 'Você errou 7 de 12 em Redes por falta de atenção.', t: ['25 questões de Redes em 6 dias, com 50% líquido', '40 questões de Redes em 5 dias, com 60% líquido', '60 questões de Redes em 4 dias, com 70% líquido'], prazo: [6, 5, 4], extra: ['Sem tempo extra', '30 min a mais na semana', '1h a mais na semana'] },
  { id: 'manha', ic: 'foco', tec: 'musgo', n: 'Plantão da manhã', sel: ['3 DIAS', '4 DIAS', '5 DIAS'], porque: 'Seu primeiro bloco tem saído depois do meio-dia.', t: ['3 dias com o primeiro bloco feito até as 10h', '4 dias com o primeiro bloco feito até as 9h', '5 dias com o primeiro bloco feito até as 8h'], prazo: [7, 7, 7], extra: ['Sem tempo extra', 'Sem tempo extra', 'Sem tempo extra'] }
]
const CUMPRIDOS = [
  ['reforco', 'grafite', '48 H', 'Sem dever nada', '12 dez 2026', 'Três reforços, três no prazo. É assim que se fecha uma semana.'],
  ['semana', 'vinho', '7 DIAS', 'Semana cheia', '29 nov 2026', 'Sete de sete. Agora não me decepcione na próxima.'],
  ['edital', 'areia', '10 T', 'Terreno novo', '15 nov 2026', 'Dez tópicos que você nunca tinha aberto.']
]
const FRASE_DESAFIO = {
  oferta: ['Tenho um desafio para você.', 'Desafio da semana. Topa?', 'Desafio da semana. Quero ver se aguenta.'],
  aceito: ['Um pouco por dia e você chega lá.', 'Aceitou, agora cumpra.', 'Aceitou. Não quero desculpa.'],
  feito: ['Parabéns, você conseguiu.', 'Cumprido. O brasão é seu.', 'Cumpriu. O brasão é merecido.'],
  recusado: ['Sem problema. Na próxima semana tem outro.', 'Certo. Semana que vem tem outro.', 'Anotado. Semana que vem eu volto.']
}
const FALA = {
  manha: ['cobrando', ['São 4 blocos hoje. Comece pelo reforço de Contabilidade, que vence primeiro.', '4 blocos hoje. Contabilidade vence em 47 h: ela vem antes de tudo.', 'Contabilidade em 18% e o reforço aberto desde ontem. Resolva isso antes de abrir qualquer outra coisa.']],
  meio: ['neutro', ['Bom andamento. Faça uma pausa curta e siga para o próximo.', 'Começou bem. Próximo bloco.', 'Ainda não acabou. Volte para a mesa.']],
  fim: ['satisfeito', ['Dia completo. Descanse, amanhã tem mais.', 'Missão cumprida. Amanhã no mesmo horário.', 'Cumpriu o combinado. Quero ver repetir amanhã.']],
  atraso: ['cobrando', ['Faltam 2h desta semana. Cabe em dois dias, sem correria.', 'Faltam 2h desta semana. Coloque no sábado e resolva.', 'Você deve 2h a esta semana. Pague até domingo.']],
  ruim: ['bravo', ['18% em Contabilidade. Vamos reler o Bizu e tentar de novo.', '18% em Contabilidade não passa em prova nenhuma. Reforço aberto.', '18%. Isso é chute, não é estudo. Reforço intenso, 30 questões, hoje.']],
  bom: ['satisfeito', ['72% em Informática. Muito bem, continue.', '72% em Informática. Acima da régua.', '72%. Finalmente. Agora mantenha.']]
}

// Desenho 2026-12-19, seção 9: a palavra do Coruja no cronômetro.
// Versículos: Bíblia Livre (eBible porbr2018), © Diego Santos, Mario Sérgio e Marco Teles, 2018, CC BY 3.0 Brasil.
// Copiados das páginas de ebible.org/porbr2018 em 19/12/2026, nunca de memória. Da página saíram só as notas, as
// referências cruzadas e os espaços que sobravam em volta das palavras em itálico; Mateus 22:37-39 ganhou o
// fecha-aspas, porque a citação segue além do trecho. Ao mudar um texto, confira na fonte.

export type Palavra = { texto: string; ref?: string }

export const FRASES: Palavra[] = [
  'Hoje não precisa ser brilhante. Precisa ser feito. Abra o material e comece.',
  'Um bloco de cada vez. O edital inteiro não se estuda hoje; este assunto, sim.',
  'Cansaço é aviso, não é ordem. Reduza o alvo, mas não zere o dia.',
  'O erro de hoje pode ser o ponto que você não perde na prova. Anote e siga.',
  'Constância vence pressa. Volte amanhã, na mesma hora.',
  'Começar é a parte mais pesada. Cinco minutos já tiram o peso.',
  'Celular longe, material aberto. O resto se resolve um minuto de cada vez.',
  'Não espere a vontade chegar. Marque o horário e cumpra.',
  'Um erro bem estudado vale mais que dez acertos no automático.',
  'Dia ruim também conta. Faça um bloco curto e mantenha a sequência viva.',
  'Não compare o seu começo com o meio de ninguém. Compare com a sua semana passada.',
  'Releia menos, responda mais. É na questão que a memória trabalha.',
  'Travou? Marque a dúvida e avance. Voltar depois é método, não desistência.',
  'Descanso programado faz parte do plano. Noite mal dormida cobra na revisão.',
  'O que você revisa hoje não precisa reaprender na véspera.',
  'Quem estuda com relógio sabe para onde o tempo vai. Siga medindo.',
  'A farda começa muito antes da posse: em blocos como este.',
  'Lei seca cansa. Por isso mesmo, leia até o fim do trecho.',
  'Não negocie com a preguiça. Aperte iniciar e discuta depois.',
  'Melhor trinta minutos inteiros que duas horas de olho no telefone.',
  'O plano não precisa ser perfeito. Precisa ser cumprido hoje.',
  'Atrasou? Escolha o que mais pesa e comece por ele.',
  'A matéria que você evita é a que mais precisa de você.',
  'Água, cadeira, material. Três coisas e o bloco começa.',
  'Progresso pequeno e diário é o que aguenta até a prova.',
  'Termine o que abriu. Um assunto fechado vale mais que três começados.',
  'A disciplina que a carreira cobra se treina agora, neste bloco.',
  'Placar baixo é informação. Use-o para escolher o próximo bloco.',
  'Respire, leia o comando duas vezes e responda. Calma também se treina.',
  'Estudou ontem? Então não quebre a corrente hoje.'
].map((texto) => ({ texto }))

export const VERSICULOS: Palavra[] = [
  { ref: 'Josué 1:9', texto: 'Olha que te mando que te esforces e sejas valente: não temas nem desmaies, porque o SENHOR teu Deus será contigo onde quer que fores.' },
  { ref: 'Deuteronômio 31:6', texto: 'Esforçai-vos e tende ânimo; não temais, nem tenhais medo deles; porque o SENHOR, teu Deus, é o que vai contigo; ele não te deixará nem te desamparará.' },
  { ref: 'Êxodo 20:12', texto: 'Honra a teu pai e a tua mãe, para que teus dias se alarguem na terra que o SENHOR teu Deus te dá.' },
  { ref: 'Salmos 23:1', texto: 'O SENHOR é meu pastor, nada me faltará.' },
  { ref: 'Salmos 27:14', texto: 'Espera no SENHOR, encoraja-te, e que teu coração seja fortalecido; espera, pois, no SENHOR.' },
  { ref: 'Salmos 37:5', texto: 'Entrega teu caminho ao SENHOR; confia nele, e ele agirá,' },
  { ref: 'Salmos 46:1', texto: 'Deus é nosso refúgio e fortaleza, um socorro bem presente na angústia.' },
  { ref: 'Salmos 91:2', texto: 'Eu digo do SENHOR: “Ele é meu refúgio e minha fortaleza; meu Deus, em quem confio”.' },
  { ref: 'Salmos 121:1-2', texto: 'Levanto meus olhos aos montes. De onde virá meu socorro? Meu socorro vem do SENHOR, que fez o céu e a terra.' },
  { ref: 'Provérbios 3:5-6', texto: 'Confia no SENHOR com todo o teu coração, e não te apoies no teu próprio entendimento. Reconhece-o em todos os teus caminhos, e ele endireitará as tuas veredas.' },
  { ref: 'Provérbios 16:3', texto: 'Confia tuas obras ao SENHOR, e teus pensamentos serão firmados.' },
  { ref: 'Eclesiastes 9:10', texto: 'Tudo quanto vier à tua mão para fazer, faze conforme as tuas forças; porque no Xeol, para onde vais, não há trabalho, nem planos, nem conhecimento, nem sabedoria alguma.' },
  { ref: 'Isaías 40:31', texto: 'Mas os que confiam no SENHOR renovarão as forças, subirão com asas como águias; correrão, e não se cansarão; caminharão, e não se fatigarão.' },
  { ref: 'Isaías 41:10', texto: 'Não temas, porque eu estou contigo; não te assombres, porque eu sou teu Deus. Eu te fortaleço, te ajudo, e te sustento com a minha mão direita de justiça.' },
  { ref: 'Jeremias 29:11', texto: 'Porque eu sei os pensamentos que penso quanto a vós, diz o SENHOR, pensamentos de paz, e não de calamidade, para vos dar um futuro com esperança.' },
  { ref: 'Mateus 7:7', texto: 'Pedi, e vos será dado; buscai, e achareis; batei, e vos será aberto;' },
  { ref: 'Mateus 11:28', texto: 'Vinde a mim todos vós que estais cansados e sobrecarregados, e eu vos farei descansar.' },
  { ref: 'Mateus 22:37-39', texto: 'E Jesus lhe disse: “‘Amarás o Senhor teu Deus de todo o teu coração, de toda a tua alma, e de todo o teu entendimento’. Este é o primeiro e grande mandamento. E o segundo, semelhante a este, é: ‘Amarás teu próximo como a ti mesmo’.”' },
  { ref: 'Romanos 5:3-4', texto: 'E não somente isso, mas também nos alegramos nas tribulações, sabendo que a tribulação produz paciência; a paciência produz experiência, e a experiência produz esperança.' },
  { ref: 'Romanos 12:12', texto: 'Alegrai-vos na esperança. Sede pacientes na aflição. Perseverai na oração.' },
  { ref: '1 Coríntios 9:24', texto: 'Não sabeis vós que os que correm nas competições, realmente todos correm, mas somente um leva o prêmio? Correi de tal maneira, que o alcanceis.' },
  { ref: '1 Coríntios 16:13', texto: 'Vigiai, ficai firmes na fé, sede corajosos, e vos esforçai.' },
  { ref: 'Gálatas 6:9', texto: 'Porém não cansemos de fazer o bem, pois no tempo devido colheremos, se não desistirmos.' },
  { ref: 'Filipenses 4:13', texto: 'Posso todas as coisas em Cristo que me fortalece.' },
  { ref: 'Colossenses 3:23', texto: 'E tudo quanto fizerdes, fazei de coração, como para o Senhor, e não para as pessoas.' },
  { ref: '2 Timóteo 1:7', texto: 'Pois Deus não nos deu espírito de medo; mas sim de força, de amor, e de moderação.' },
  { ref: 'Hebreus 11:1', texto: 'Ora, a fé é a certeza das coisas que se esperam, e a prova das coisas que não se veem.' },
  { ref: 'Tiago 1:5', texto: 'Se algum de vós tem falta de sabedoria, peça a Deus, que concede generosamente a todos sem repreender, e lhe será dada.' },
  { ref: 'Tiago 1:12', texto: 'Bendito é o homem que suporta a provação; pois, quando for aprovado, receberá a coroa da vida, que o Senhor prometeu aos que o amam.' }
]

const mdc = (a: number, b: number): number => (b === 0 ? a : mdc(b, a % b))

/**
 * A palavra é uma só o dia inteiro: sai da data ('AAAA-MM-DD'), sem sorteio. O passo, sem divisor comum com o total,
 * percorre o conjunto todo antes de repetir e mistura frases e versículos.
 */
export function palavraDoDia(o: { versiculos: boolean; dia: string }): Palavra {
  const conjunto = o.versiculos ? [...FRASES, ...VERSICULOS] : FRASES
  let passo = 23
  while (mdc(passo, conjunto.length) !== 1) passo++
  return conjunto[((Date.parse(o.dia) / 86_400_000) * passo) % conjunto.length]!
}

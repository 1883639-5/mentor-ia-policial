// As vagas dos concursos da pessoa (subir edital, seção 8): cinco nomes fixos, os mesmos em todos os aparelhos.
// Sem trazer os editais: a página também importa este arquivo.
export const VAGAS = ['meu-1', 'meu-2', 'meu-3', 'meu-4', 'meu-5'] as const

export const ehVaga = (id: string): boolean => (VAGAS as readonly string[]).includes(id)

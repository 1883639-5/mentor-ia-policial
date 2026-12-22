// Um Worker abre os bancos de uma conta só (desenho da etapa 2, seção 3.3): trocar de conta é criar outro Worker.
/** Devolve quem confere a conta de cada `iniciar`: a primeira fica. O uid vira começo de chave no IndexedDB e nome da trava. */
export function umaConta(): (uid: unknown) => string {
  let conta: string | null = null
  return (uid) => {
    if (typeof uid !== 'string' || !/^[\w-]{1,128}$/.test(uid) || (conta !== null && uid !== conta)) throw new Error('Conta inválida. Saia e entre de novo.')
    return (conta = uid)
  }
}

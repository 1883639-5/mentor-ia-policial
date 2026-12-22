// Partes do app que só chegam quando são usadas. Depois de uma versão nova no ar, uma aba antiga pede arquivos que não existem mais.
export const NAO_CARREGOU = 'Esta parte do app não carregou. Confira a internet e recarregue a página.'

export async function carregarParte<T>(importar: () => Promise<T>): Promise<T> {
  try {
    return await importar()
  } catch (e) {
    throw new Error(NAO_CARREGOU, { cause: e })
  }
}

// Roda dentro de um utility process do Electron (SPEC 6.14): a indexação pesada fica fora da thread da interface.
// Abre a própria conexão com o banco (WAL permite leitura do app ao mesmo tempo) e avisa o progresso ao processo principal.
import { abrirBanco, indexarMateriais } from '@pf/database'
import { extrairDocumento } from './extratores'

type Pedido = { banco: string; pasta: string; pastaBackup: string }

process.parentPort.once('message', async (e) => {
  const p = e.data as Pedido
  const b = abrirBanco(p.banco)
  try {
    const resumo = await indexarMateriais(b, {
      pasta: p.pasta,
      pastaBackup: p.pastaBackup || undefined,
      extrair: extrairDocumento,
      agora: new Date().toISOString(),
      aoProgresso: (progresso) => process.parentPort.postMessage({ tipo: 'progresso', progresso })
    })
    process.parentPort.postMessage({ tipo: 'fim', resumo })
  } catch (x) {
    process.parentPort.postMessage({ tipo: 'erro', erro: (x as Error).message })
  } finally {
    b.fechar()
    process.exit(0)
  }
})

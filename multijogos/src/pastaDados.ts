// Prepara a pasta de dados da edicao antes de o Chromium abrir.
// Ate a 0.2.2 as edicoes usavam as mesmas pastas das versoes 0.1.x
// (poke-idle-multijogos e poke-idle-manager). Agora cada edicao tem a sua.
// No primeiro uso com a pasta nova, os dados da pasta antiga sao movidos com
// rename (instantaneo e atomico). Se a versao antiga estiver aberta, o rename
// falha e o retorno traz o erro, para o app avisar em vez de fechar sozinho.
import * as fs from 'node:fs'
import * as path from 'node:path'

export interface ResultadoPastaDados {
  pasta: string
  // Pasta antiga que foi renomeada para a nova. Vazio quando nao houve move.
  moveuDe: string
  erro?: string
}

export function prepararPastaDados(
  pastaAppData: string,
  pastaDados: string,
  pastasAntigas: string[],
): ResultadoPastaDados {
  const destino = path.join(pastaAppData, pastaDados)
  try {
    if (!fs.existsSync(destino)) {
      for (const antiga of Array.isArray(pastasAntigas) ? pastasAntigas : []) {
        if (!antiga || antiga === pastaDados) continue
        const origem = path.join(pastaAppData, antiga)
        if (!fs.existsSync(origem)) continue
        fs.renameSync(origem, destino)
        return { pasta: destino, moveuDe: origem }
      }
    }
    fs.mkdirSync(destino, { recursive: true })
    return { pasta: destino, moveuDe: '' }
  } catch (erro) {
    return { pasta: destino, moveuDe: '', erro: String((erro as Error)?.message || erro) }
  }
}

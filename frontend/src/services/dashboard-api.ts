import { getApiUrl } from '../config'

export interface ContractSummary { id: number; name: string; endDate: string | null }

export async function listContractSummaries(token: string): Promise<ContractSummary[]> {
  let response: Response
  try {
    response = await fetch(getApiUrl('/api/v1/contratos'), {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    })
  } catch {
    throw new Error('No se pudo conectar para consultar los contratos.')
  }
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null)
    const detail = isRecord(payload) && typeof payload.detail === 'string' ? payload.detail : null
    const status = `HTTP ${response.status}`
    throw new Error(detail
      ? `No se pudieron consultar las fechas de los contratos (${status}): ${detail}`
      : `No se pudieron consultar las fechas de los contratos (${status}).`)
  }
  const payload: unknown = await response.json().catch(() => null)
  if (!Array.isArray(payload) || !payload.every((item) => isRecord(item)
    && Number.isInteger(item.id) && typeof item.nombre === 'string'
    && (item.fecha_fin === null || typeof item.fecha_fin === 'string'))) {
    throw new Error('El backend devolvió un listado de contratos no válido.')
  }
  return payload.map((item) => ({ id: item.id as number, name: item.nombre as string, endDate: item.fecha_fin as string | null }))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

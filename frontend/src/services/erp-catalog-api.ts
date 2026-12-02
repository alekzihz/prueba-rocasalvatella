import { getApiUrl } from '../config'

export interface ErpSupplier { id: string; nombre: string; cif: string | null; sociedad_id: string; homologado: boolean }
export interface ErpCostCenter { id: string; nombre: string; sociedad_id: string }

export async function listErpSuppliers(token: string): Promise<ErpSupplier[]> {
  const data = await getJson('/api/v1/proveedores?sociedad_id=BL', token)
  if (!Array.isArray(data) || !data.every((item) => isRecord(item) && isText(item.id) && isText(item.nombre)
    && (item.cif === null || typeof item.cif === 'string') && item.sociedad_id === 'BL' && typeof item.homologado === 'boolean')) {
    throw new Error('El backend devolvió proveedores con un formato no válido.')
  }
  return data as ErpSupplier[]
}

export async function listErpCostCenters(token: string): Promise<ErpCostCenter[]> {
  const data = await getJson('/api/v1/centros-coste?sociedad_id=BL', token)
  if (!Array.isArray(data) || !data.every((item) => isRecord(item) && isText(item.id) && isText(item.nombre)
    && item.sociedad_id === 'BL')) {
    throw new Error('El backend devolvió centros de coste con un formato no válido.')
  }
  return data as ErpCostCenter[]
}

async function getJson(path: string, token: string): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(getApiUrl(path), { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } })
  } catch {
    throw new Error('No se pudo conectar con el backend para consultar el ERP.')
  }
  let body: unknown
  try { body = await response.json() } catch { throw new Error('El backend devolvió una respuesta no válida.') }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error('Tu sesión no permite consultar los datos del ERP.')
    throw new Error('No se pudieron cargar los datos del ERP. Puedes volver a intentarlo.')
  }
  return body
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isText(value: unknown): value is string { return typeof value === 'string' && value.length > 0 }

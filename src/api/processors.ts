import { getStoredToken } from "../lib/authSession"
import { authGet, authPost } from "./client"
import { getApiBaseUrl } from "./config"
import {
  getFloorProcessorLabel,
  type HandshakedProcessor,
  type ProcessorListItem,
  type ProcessorTableRow,
} from "../types/processor"

async function parseErrorResponse(response: Response): Promise<string> {
  let detail = `Request failed (${response.status})`
  try {
    const body = (await response.json()) as { detail?: string; message?: string }
    if (typeof body.detail === "string") detail = body.detail
    else if (typeof body.message === "string") detail = body.message
  } catch {
    // ignore non-JSON error bodies
  }
  return detail
}

function mapProcessorRow(processor: ProcessorListItem): ProcessorTableRow {
  return {
    id: processor.id,
    ipv4: processor.ipv4?.trim() || "—",
    system: processor.system?.trim() || "—",
    serial: processor.serial?.trim() || "—",
    handshakeStatus: processor.handshake_status,
  }
}

export async function fetchAllProcessors(): Promise<ProcessorTableRow[]> {
  const processors = await authGet<ProcessorListItem[]>("/processor/list_all")

  if (!Array.isArray(processors)) {
    throw new Error("Invalid processor response from server")
  }

  return processors.map(mapProcessorRow)
}

export async function discoverProcessors(): Promise<void> {
  const token = getStoredToken()
  const response = await fetch(`${getApiBaseUrl()}/processor/discover`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })

  if (!response.ok && response.status !== 404) {
    throw new Error(await parseErrorResponse(response))
  }
}

export async function addProcessorByIp(ipv4: string): Promise<void> {
  await authPost("/processor_discovery/manual_add", { ipv4 })
}

export async function toggleProcessorHandshakeStatus(
  processorId: number,
): Promise<boolean> {
  const result = await authPost<{ handshake_status: boolean }>(
    `/processor/toggle_handshake_status?processor_id=${processorId}`,
  )
  return result.handshake_status
}

export async function runProcessorHandshake(processorId: number): Promise<void> {
  await authPost(`/processor/processor_handshake?processor_id=${processorId}`)
}

export async function pingProcessor(processorId: number): Promise<void> {
  const token = getStoredToken()
  if (!token) throw new Error("Not authenticated")

  const response = await fetch(
    `${getApiBaseUrl()}/processor/ping_terminal?processor_id=${processorId}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    },
  )

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response))
  }
}

export async function fetchHandshakedProcessors(): Promise<HandshakedProcessor[]> {
  const processors = await authGet<ProcessorListItem[]>("/processor/list_all")

  if (!Array.isArray(processors)) {
    throw new Error("Invalid processor response from server")
  }

  return processors
    .filter((processor) => processor.handshake_status === true)
    .map((processor) => ({
      id: processor.id,
      label: getFloorProcessorLabel(processor),
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

export async function downloadProcessorAreasCsv(processorId: number): Promise<void> {
  const token = getStoredToken()
  if (!token) throw new Error("Not authenticated")

  const response = await fetch(
    `${getApiBaseUrl()}/processor/leaf_areas?processor_id=${processorId}`,
    { headers: { Authorization: `Bearer ${token}` } },
  )

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response))
  }

  const blob = await response.blob()
  const disposition = response.headers.get("Content-Disposition") ?? ""
  const filenameMatch = disposition.match(/filename="?([^"]+)"?/)
  const filename = filenameMatch?.[1] ?? `processor-${processorId}-areas.csv`

  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

async function fetchProcessorAreasCsvBlob(processorId: number): Promise<Blob> {
  const token = getStoredToken()
  if (!token) throw new Error("Not authenticated")

  const response = await fetch(
    `${getApiBaseUrl()}/processor/leaf_areas?processor_id=${processorId}`,
    { headers: { Authorization: `Bearer ${token}` } },
  )

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response))
  }

  return response.blob()
}

interface AreaTreeNode {
  area_code?: string
  area_id?: number
  children?: AreaTreeNode[]
}

function collectAreaIdsFromTree(nodes: AreaTreeNode[]): Map<string, number> {
  const codeToAreaId = new Map<string, number>()

  function walk(node: AreaTreeNode) {
    if (node.area_code && node.area_id) {
      codeToAreaId.set(String(node.area_code), node.area_id)
    }
    for (const child of node.children ?? []) walk(child)
  }

  for (const node of nodes) walk(node)
  return codeToAreaId
}

export function validateAreaCoordinatesCsv(
  csvText: string,
  expectedProcessorId: number,
): string | null {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim())
  if (lines.length < 2) {
    return "Coordinates file is empty or invalid"
  }

  const csvProcessorIds = new Set<number>()

  for (const line of lines.slice(1)) {
    const columns = line.split(",")
    if (columns.length < 6 || !columns[0]?.trim()) continue

    const processorId = Number(columns[0].trim())
    if (!Number.isFinite(processorId)) continue

    csvProcessorIds.add(processorId)
  }

  if (csvProcessorIds.size === 0) {
    return "No valid area rows found in the coordinates file"
  }
  if (csvProcessorIds.size > 1) {
    return "Coordinates file contains multiple processor IDs"
  }
  if (!csvProcessorIds.has(expectedProcessorId)) {
    return `Processor ID in file does not match the selected processor (${expectedProcessorId})`
  }

  return null
}

function parseAreaCodesWithCoordinates(csvText: string, processorId: number): string[] {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim())
  if (lines.length < 2) return []

  const codes: string[] = []

  for (const line of lines.slice(1)) {
    const columns = line.split(",")
    if (columns.length < 6) continue
    if (Number(columns[0]) !== processorId) continue

    const code = columns[4]?.trim()
    if (!code) continue

    const coordinateColumns = columns.slice(6)
    const hasCoordinates = coordinateColumns.some(
      (value) => value.includes("~") && value.trim() !== "",
    )

    if (hasCoordinates) codes.push(code)
  }

  return codes
}

export async function resolveProcessorAreaIdsWithCoordinates(
  processorId: number,
  floorId: number,
): Promise<number[]> {
  try {
    const [treeResponse, csvBlob] = await Promise.all([
      authGet<{ tree?: AreaTreeNode[] }>(`/floor/area_tree/${floorId}`),
      fetchProcessorAreasCsvBlob(processorId),
    ])

    const codeToAreaId = collectAreaIdsFromTree(treeResponse.tree ?? [])
    const csvText = await csvBlob.text()
    const codesWithCoordinates = parseAreaCodesWithCoordinates(csvText, processorId)

    const areaIds = codesWithCoordinates
      .map((code) => codeToAreaId.get(code))
      .filter((id): id is number => typeof id === "number")

    return [...new Set(areaIds)]
  } catch {
    return []
  }
}

export async function uploadProcessorAreaCoordinates(file: File): Promise<number[]> {
  const token = getStoredToken()
  if (!token) throw new Error("Not authenticated")

  const formData = new FormData()
  formData.append("file", file)

  const response = await fetch(`${getApiBaseUrl()}/processor/area_coord`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  })

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response))
  }

  const body = (await response.json()) as { area_id?: number[] }
  return Array.isArray(body.area_id) ? body.area_id : []
}

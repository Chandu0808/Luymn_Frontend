export interface ProcessorListItem {
  id: number
  ipv4: string | null
  server: string | null
  system: string | null
  serial: string | null
  handshake_status: boolean | null
}

export interface HandshakedProcessor {
  id: number
  label: string
  areaIds?: number[]
}

export interface ProcessorTableRow {
  id: number
  ipv4: string
  system: string
  serial: string
  handshakeStatus: boolean | null
}

function deriveServerFromSerial(serial: string | null | undefined): string | null {
  const trimmed = serial?.trim()
  if (!trimmed) return null
  return `Lutron-${trimmed.toLowerCase()}.local.`
}

export function getFloorProcessorLabel(
  processor: Pick<ProcessorListItem, "id" | "server" | "serial">,
): string {
  if (processor.server?.trim()) return processor.server.trim()

  const derivedServer = deriveServerFromSerial(processor.serial)
  if (derivedServer) return derivedServer

  return `PR ${processor.id}`
}

export function getProcessorDisplayLabel(processor: ProcessorListItem): string {
  if (processor.serial?.trim()) return processor.serial.trim()
  if (processor.server?.trim()) return processor.server.trim()
  if (processor.system?.trim()) return processor.system.trim()
  if (processor.ipv4?.trim()) return processor.ipv4.trim()
  return `Processor ${processor.id}`
}

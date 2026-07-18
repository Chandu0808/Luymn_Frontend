import { isAdminOrAbove } from "./permissions"

export function canRenameArea(role: string | null | undefined): boolean {
  return isAdminOrAbove(role ?? "")
}

export function validateAreaName(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return "Name must not be empty."
  if (trimmed.length > 512) return "Name must be at most 512 characters."
  return null
}

export function getRenameAreaId(
  areaStatus: { area_id?: number } | null | undefined,
  selectedArea: { area_id?: number; id?: number } | null | undefined,
): number | null {
  const candidates = [
    selectedArea?.id,
    selectedArea?.area_id,
    areaStatus?.area_id,
  ]

  for (const candidate of candidates) {
    const id = Number(candidate)
    if (Number.isFinite(id) && id >= 1) return id
  }

  return null
}

function extractProcessorMessage(message: string): string | null {
  const quoted = message.match(/'Message':\s*'([^']+)'/)
  if (quoted?.[1]) return quoted[1].trim()

  const jsonBody = message.match(/"Message":\s*"([^"]+)"/)
  if (jsonBody?.[1]) return jsonBody[1].trim()

  return null
}

export function formatAreaRenameError(message: string): string {
  const processorMessage = extractProcessorMessage(message)
  if (processorMessage) {
    if (/could not update name/i.test(processorMessage)) {
      return "The Lutron processor could not update this area name. Try a unique name, check the area in Lutron Designer, or confirm your integration has permission to rename areas. The change was not saved."
    }
    return processorMessage
  }

  if (/could not update name/i.test(message)) {
    return "The Lutron processor could not update this area name. Try a unique name, check the area in Lutron Designer, or confirm your integration has permission to rename areas. The change was not saved."
  }

  if (message.startsWith("Processor error:")) {
    return "The Lutron processor rejected the rename request. The change was not saved."
  }

  if (/request failed \(502\)/i.test(message)) {
    return "The Lutron processor could not update this area name. The change was not saved."
  }

  if (/only admin or superadmin/i.test(message)) {
    return "Only Admin or Superadmin users can rename areas."
  }

  return message
}

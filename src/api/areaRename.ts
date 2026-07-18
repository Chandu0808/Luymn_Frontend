import { formatAreaRenameError } from "../lib/areaRename"
import { authPost } from "./client"

export interface AreaRenameResponse {
  status: string
  area_id: number
  processor_id: number
  area_code: string
  name: string
}

export async function renameArea(areaId: number, newName: string): Promise<AreaRenameResponse> {
  try {
    return await authPost<AreaRenameResponse>("/area/rename", {
      area_id: areaId,
      new_name: newName.trim(),
    })
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(formatAreaRenameError(error.message))
    }
    throw error
  }
}

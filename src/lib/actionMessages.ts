export type CrudAction = "created" | "updated" | "deleted" | "duplicated"

export interface ActionToastContent {
  title: string
  message: string
}

export function getCrudToast(entity: string, action: CrudAction): ActionToastContent {
  const label = entity.trim()
  const lower = label.toLowerCase()

  switch (action) {
    case "created":
      return {
        title: `${label} Created Successfully!`,
        message: `The new ${lower} has been added.`,
      }
    case "updated":
      return {
        title: `${label} Updated Successfully!`,
        message: "All changes are now correctly saved.",
      }
    case "deleted":
      return {
        title: `${label} Deleted Successfully!`,
        message: `The selected ${lower} has been removed.`,
      }
    case "duplicated":
      return {
        title: `${label} Duplicated Successfully!`,
        message: `The duplicated ${lower} is now available.`,
      }
  }
}

export const SUCCESS_TOAST_MS = 4000

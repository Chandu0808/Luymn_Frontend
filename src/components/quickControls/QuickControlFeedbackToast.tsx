import { getCrudToast, type ActionToastContent } from "../../lib/actionMessages"
import { ActionSuccessToast } from "../feedback/ActionSuccessToast"

export type QuickControlToastKind =
  | "created"
  | "updated"
  | "deleted"
  | "duplicated"
  | "triggered"

const TOAST_COPY: Record<QuickControlToastKind, ActionToastContent> = {
  created: getCrudToast("Quick Control", "created"),
  updated: {
    title: "Quick Control Updated Successfully!",
    message: "Changes have been applied to the selected areas.",
  },
  deleted: getCrudToast("Quick Control", "deleted"),
  duplicated: {
    title: "Control Duplicated Successfully!",
    message: "The duplicated quick control is now ready to use.",
  },
  triggered: {
    title: "Quick control triggered successfully!",
    message: "The configured actions have been applied across the selected areas.",
  },
}

interface QuickControlFeedbackToastProps {
  open: boolean
  kind?: QuickControlToastKind
  title?: string
  message?: string
  onClose: () => void
}

export function QuickControlFeedbackToast({
  open,
  kind = "created",
  title,
  message,
  onClose,
}: QuickControlFeedbackToastProps) {
  const copy = TOAST_COPY[kind]
  const toast = open
    ? {
        title: title ?? copy.title,
        message: message ?? copy.message,
      }
    : null

  return <ActionSuccessToast toast={toast} onClose={onClose} />
}

/** @deprecated Use QuickControlFeedbackToast */
export const QuickControlSaveSuccessToast = QuickControlFeedbackToast

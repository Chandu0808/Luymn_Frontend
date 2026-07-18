import { getCrudToast } from "../../lib/actionMessages"
import { ActionSuccessToast } from "../feedback/ActionSuccessToast"

interface ScheduleSaveSuccessToastProps {
  open: boolean
  onClose: () => void
}

export function ScheduleSaveSuccessToast({ open, onClose }: ScheduleSaveSuccessToastProps) {
  const toast = open ? getCrudToast("Schedule", "updated") : null
  return <ActionSuccessToast toast={toast} onClose={onClose} />
}

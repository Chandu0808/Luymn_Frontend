import { ActionSuccessToast } from "../feedback/ActionSuccessToast"

interface ExportFeedbackToastProps {
  open: boolean
  title: string
  message: string
  onClose: () => void
}

export function ExportFeedbackToast({
  open,
  title,
  message,
  onClose,
}: ExportFeedbackToastProps) {
  const toast = open ? { title, message } : null
  return <ActionSuccessToast toast={toast} onClose={onClose} />
}

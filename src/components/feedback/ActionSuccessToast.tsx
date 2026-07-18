import { Check, X } from "lucide-react"
import { useEffect } from "react"
import { createPortal } from "react-dom"
import { SUCCESS_TOAST_MS, type ActionToastContent } from "../../lib/actionMessages"

interface ActionSuccessToastProps {
  toast: ActionToastContent | null
  onClose: () => void
  autoDismissMs?: number
}

export function ActionSuccessToast({
  toast,
  onClose,
  autoDismissMs = SUCCESS_TOAST_MS,
}: ActionSuccessToastProps) {
  useEffect(() => {
    if (!toast) return undefined
    const timeoutId = window.setTimeout(onClose, autoDismissMs)
    return () => window.clearTimeout(timeoutId)
  }, [autoDismissMs, onClose, toast])

  if (!toast) return null

  return createPortal(
    <div className="app-action-toast" role="status" aria-live="polite">
      <div className="app-action-toast__icon" aria-hidden>
        <Check size={16} strokeWidth={2.5} />
      </div>
      <div className="app-action-toast__copy">
        <p className="app-action-toast__title">{toast.title}</p>
        {toast.message ? (
          <p className="app-action-toast__message">{toast.message}</p>
        ) : null}
      </div>
      <button
        type="button"
        className="app-action-toast__close"
        onClick={onClose}
        aria-label="Dismiss notification"
      >
        <X size={16} strokeWidth={2} />
      </button>
    </div>,
    document.body,
  )
}

import { useEffect, useState } from "react"
import { X } from "lucide-react"

interface AddProcessorByIpDialogProps {
  open: boolean
  isSubmitting?: boolean
  onClose: () => void
  onSubmit: (ipv4: string) => void
}

export function AddProcessorByIpDialog({
  open,
  isSubmitting = false,
  onClose,
  onSubmit,
}: AddProcessorByIpDialogProps) {
  const [ipv4, setIpv4] = useState("")

  useEffect(() => {
    if (!open) setIpv4("")
  }, [open])

  if (!open) return null

  const handleSubmit = () => {
    const value = ipv4.trim()
    if (!value) return
    onSubmit(value)
  }

  const handleClose = () => {
    if (isSubmitting) return
    setIpv4("")
    onClose()
  }

  return (
    <div className="floor-dialog__backdrop" role="presentation" onClick={handleClose}>
      <div
        className="floor-dialog floor-dialog--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-processor-ip-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="floor-dialog__header-row">
          <h2 id="add-processor-ip-title" className="floor-dialog__title">
            Add Processor by IP
          </h2>
          <button
            type="button"
            className="processor-dialog__close"
            onClick={handleClose}
            aria-label="Close"
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>
        <p className="floor-dialog__message floor-dialog__message--left">
          Enter the processor IPv4 address to add it to the table.
        </p>
        <label className="settings-processors__dialog-field">
          <span className="settings-processors__dialog-label">IPv4 address</span>
          <input
            type="text"
            className="settings-processors__dialog-input"
            placeholder="e.g. 192.168.1.201"
            value={ipv4}
            onChange={(event) => setIpv4(event.target.value)}
            disabled={isSubmitting}
          />
        </label>
        <div className="floor-dialog__footer">
          <button
            type="button"
            className="floor-dialog__cancel"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="floor-dialog__confirm"
            onClick={handleSubmit}
            disabled={isSubmitting || !ipv4.trim()}
          >
            {isSubmitting ? "Adding..." : "Add"}
          </button>
        </div>
      </div>
    </div>
  )
}

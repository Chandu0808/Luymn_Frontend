import { useEffect, useState } from "react"
import { X } from "lucide-react"
import { fetchHandshakedProcessors } from "../../api/processors"
import type { HandshakedProcessor } from "../../types/processor"

interface SelectProcessorsDialogProps {
  open: boolean
  onClose: () => void
  onAdd: (processors: HandshakedProcessor[]) => void
  excludeIds?: number[]
}

export function SelectProcessorsDialog({
  open,
  onClose,
  onAdd,
  excludeIds = [],
}: SelectProcessorsDialogProps) {
  const [processors, setProcessors] = useState<HandshakedProcessor[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setSelectedIds(new Set())
      setError(null)
      return
    }

    let cancelled = false
    const excluded = new Set(excludeIds)

    async function load() {
      setIsLoading(true)
      setError(null)
      try {
        const result = await fetchHandshakedProcessors()
        if (!cancelled) {
          setProcessors(result.filter((processor) => !excluded.has(processor.id)))
        }
      } catch (loadError) {
        if (!cancelled) {
          setProcessors([])
          setError(
            loadError instanceof Error ? loadError.message : "Failed to load processors",
          )
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [open, excludeIds.join(",")])

  if (!open) return null

  const toggleProcessor = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleAdd = () => {
    const selected = processors.filter((processor) => selectedIds.has(processor.id))
    onAdd(selected)
    onClose()
  }

  return (
    <div className="processor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="processor-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="processor-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="processor-dialog__header">
          <h2 id="processor-dialog-title" className="processor-dialog__title">
            Select Processors
          </h2>
          <button
            type="button"
            className="processor-dialog__close"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        <div className="processor-dialog__body">
          {isLoading ? (
            <p className="processor-dialog__status">Loading processors...</p>
          ) : error ? (
            <p className="processor-dialog__status processor-dialog__status--error">{error}</p>
          ) : processors.length === 0 ? (
            <p className="processor-dialog__status">
              No handshaked processors available. Complete processor handshake in settings first.
            </p>
          ) : (
            <ul className="processor-dialog__list">
              {processors.map((processor) => (
                <li key={processor.id}>
                  <label className="processor-dialog__option">
                    <input
                      type="checkbox"
                      className="processor-dialog__checkbox"
                      checked={selectedIds.has(processor.id)}
                      onChange={() => toggleProcessor(processor.id)}
                    />
                    <span className="processor-dialog__option-label">{processor.label}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="processor-dialog__footer">
          <button type="button" className="processor-dialog__cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="processor-dialog__add"
            onClick={handleAdd}
            disabled={selectedIds.size === 0}
          >
            Add
          </button>
        </div>
      </div>
    </div>
  )
}

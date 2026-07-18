import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Download } from "lucide-react"

interface EnergyExportButtonProps {
  disabled?: boolean
  isLoading?: boolean
  onDownload: () => void | Promise<void>
  onEmail: () => void | Promise<void>
}

function getMenuPosition(trigger: HTMLButtonElement) {
  const rect = trigger.getBoundingClientRect()
  const gap = 6
  const minWidth = 176
  const viewportPadding = 12
  const width = Math.max(minWidth, rect.width)
  let left = rect.right - width

  if (left < viewportPadding) left = viewportPadding
  if (left + width > window.innerWidth - viewportPadding) {
    left = window.innerWidth - viewportPadding - width
  }

  return {
    top: rect.bottom + gap,
    left,
    width,
  }
}

export function EnergyExportButton({
  disabled = false,
  isLoading = false,
  onDownload,
  onEmail,
}: EnergyExportButtonProps) {
  const [open, setOpen] = useState(false)
  const [menuPosition, setMenuPosition] = useState<{
    top: number
    left: number
    width: number
  } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (disabled || isLoading) {
      setOpen(false)
    }
  }, [disabled, isLoading])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node
      if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return
      }
      setOpen(false)
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    if (!open) {
      setMenuPosition(null)
      return
    }

    const updatePosition = () => {
      const trigger = triggerRef.current
      if (!trigger) return
      setMenuPosition(getMenuPosition(trigger))
    }

    updatePosition()
    window.addEventListener("resize", updatePosition)
    window.addEventListener("scroll", updatePosition, true)

    return () => {
      window.removeEventListener("resize", updatePosition)
      window.removeEventListener("scroll", updatePosition, true)
    }
  }, [open])

  async function handleAction(action: "download" | "email") {
    if (isLoading) return
    setOpen(false)
    if (action === "download") {
      await onDownload()
      return
    }
    await onEmail()
  }

  return (
    <div ref={containerRef} className="energy-export-btn">
      <button
        ref={triggerRef}
        type="button"
        className="energy-export-btn__trigger"
        data-open={open}
        aria-expanded={open}
        aria-haspopup="menu"
        disabled={disabled || isLoading}
        onClick={() => {
          if (disabled || isLoading) return

          if (open) {
            setOpen(false)
            return
          }

          const trigger = triggerRef.current
          if (trigger) {
            setMenuPosition(getMenuPosition(trigger))
          }
          setOpen(true)
        }}
      >
        <Download size={15} strokeWidth={2} className="energy-export-btn__icon" aria-hidden />
        <span className="energy-export-btn__label">
          {isLoading ? "Exporting..." : "Export"}
        </span>
      </button>

      {open && menuPosition
        ? createPortal(
            <div
              ref={menuRef}
              className="energy-export-btn__menu"
              role="menu"
              aria-label="Export options"
              style={{
                top: menuPosition.top,
                left: menuPosition.left,
                width: menuPosition.width,
              }}
            >
              <button
                type="button"
                role="menuitem"
                className="energy-export-btn__menu-item"
                disabled={isLoading}
                onClick={() => handleAction("email")}
              >
                Send to Email
              </button>
              <button
                type="button"
                role="menuitem"
                className="energy-export-btn__menu-item"
                disabled={isLoading}
                onClick={() => handleAction("download")}
              >
                Download To PC
              </button>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}

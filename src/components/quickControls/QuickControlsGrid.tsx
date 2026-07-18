import { MoreVertical, Play, Plus } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import type { QuickControlListItem } from "../../types/quickControl"

interface QuickControlCardProps {
  item: QuickControlListItem
  isTriggering: boolean
  onTrigger: (id: number) => void
  onEdit: (id: number) => void
  onDuplicate: (id: number) => void
  onDelete: (id: number) => void
  allowEdit?: boolean
  allowTrigger?: boolean
}

export function QuickControlCard({
  item,
  isTriggering,
  onTrigger,
  onEdit,
  onDuplicate,
  onDelete,
  allowEdit = true,
  allowTrigger = true,
}: QuickControlCardProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return undefined

    const handleClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [menuOpen])

  return (
    <article className="quick-control-card">
      <div className="quick-control-card__head">
        <div>
          <h3 className="quick-control-card__title">{item.name}</h3>
          <p className="quick-control-card__location">{item.locationLabel}</p>
        </div>
        <div className="quick-control-card__menu-wrap" ref={menuRef}>
          {allowEdit ? (
            <>
              <button
                type="button"
                className="quick-control-card__menu-btn"
                aria-label="More options"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <MoreVertical size={16} />
              </button>
              {menuOpen ? (
                <div className="quick-control-card__menu" role="menu">
                  <button
                    type="button"
                    className="quick-control-card__menu-item"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      onEdit(item.id)
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="quick-control-card__menu-item"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      onDuplicate(item.id)
                    }}
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    className="quick-control-card__menu-item quick-control-card__menu-item--danger"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      onDelete(item.id)
                    }}
                  >
                    Delete
                  </button>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      <div className="quick-control-card__meta">
        <span className="quick-control-card__dot" aria-hidden="true" />
        <span className="quick-control-card__action">{item.actionLabel}</span>
        <span className="quick-control-card__meta-sep" aria-hidden="true">
          •
        </span>
        <span className="quick-control-card__areas">
          {item.areaCount} area{item.areaCount === 1 ? "" : "s"}
        </span>
      </div>

      {allowTrigger ? (
        <button
          type="button"
          className="quick-control-card__trigger"
          disabled={isTriggering}
          onClick={() => onTrigger(item.id)}
        >
          <Play size={14} fill="currentColor" />
          {isTriggering ? "Triggering…" : "Trigger"}
        </button>
      ) : null}

      <p className="quick-control-card__last-run">
        Last run - {item.lastRunLabel ?? "Never Triggered"}
      </p>
    </article>
  )
}

interface QuickControlsGridProps {
  items: QuickControlListItem[]
  triggeringId: number | null
  onCreateNew: () => void
  onTrigger: (id: number) => void
  onEdit: (id: number) => void
  onDuplicate: (id: number) => void
  onDelete: (id: number) => void
  allowCreate?: boolean
  allowEdit?: boolean
  allowTrigger?: boolean
}

export function QuickControlsGrid({
  items,
  triggeringId,
  onCreateNew,
  onTrigger,
  onEdit,
  onDuplicate,
  onDelete,
  allowCreate = true,
  allowEdit = true,
  allowTrigger = true,
}: QuickControlsGridProps) {
  return (
    <div className="quick-controls-grid">
      {allowCreate ? (
        <button type="button" className="quick-control-card quick-control-card--new" onClick={onCreateNew}>
          <span className="quick-control-card__new-icon" aria-hidden="true">
            <Plus size={28} strokeWidth={1.8} />
          </span>
          <span className="quick-control-card__new-label">New quick control</span>
        </button>
      ) : null}

      {items.map((item) => (
        <QuickControlCard
          key={item.id}
          item={item}
          isTriggering={triggeringId === item.id}
          onTrigger={onTrigger}
          onEdit={onEdit}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          allowEdit={allowEdit}
          allowTrigger={allowTrigger}
        />
      ))}
    </div>
  )
}

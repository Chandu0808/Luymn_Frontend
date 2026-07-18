import { useEffect, useState } from "react"
import { Check, ChevronLeft, ChevronRight } from "lucide-react"
import {
  getPageCount,
  hasNextPage,
  hasPrevPage,
  paginateItems,
  SHADE_PRESET_LEVELS,
  SHADES_VISIBLE_PER_PAGE,
} from "../../lib/floorPlanSidebarZones"
import type { ZoneDraft } from "../../types/areaControl"
import { FloorPlanShadeSlatIcon } from "./FloorPlanShadeSlatIcon"

interface FloorPlanShadesPanelProps {
  shades: ZoneDraft[]
  isApplying?: boolean
  hasChanges?: boolean
  disabled?: boolean
  onLevelChange: (zoneId: number, level: number) => void
  onLevelCommit: () => void
  onPreset: (percent: number) => void
  onApply: () => void
}

function clampShadeLevel(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, Math.round(value)))
}

export function FloorPlanShadesPanel({
  shades,
  isApplying = false,
  hasChanges = false,
  disabled = false,
  onLevelChange,
  onLevelCommit,
  onPreset,
  onApply,
}: FloorPlanShadesPanelProps) {
  const [shadesPage, setShadesPage] = useState(0)

  useEffect(() => {
    setShadesPage(0)
  }, [shades])

  useEffect(() => {
    const maxPage = Math.max(0, getPageCount(shades.length, SHADES_VISIBLE_PER_PAGE) - 1)
    if (shadesPage > maxPage) {
      setShadesPage(maxPage)
    }
  }, [shades.length, shadesPage])

  const pagedShades = paginateItems(shades, shadesPage, SHADES_VISIBLE_PER_PAGE)
  const showShadeNav = shades.length > SHADES_VISIBLE_PER_PAGE
  const showPrev = hasPrevPage(shadesPage)
  const showNext = hasNextPage(shadesPage, shades.length, SHADES_VISIBLE_PER_PAGE)

  return (
    <section className="floor-plan-area-panel__section floor-plan-area-panel__section--shades">
      <div className="floor-plan-area-panel__shades">
        <h3 className="floor-plan-area-panel__section-title floor-plan-area-panel__shades-title">
          Shades
        </h3>

        <div className="floor-plan-area-panel__shades-content">
          <div className="floor-plan-area-panel__shades-body">
            <div className="floor-plan-area-panel__shade-presets">
              {SHADE_PRESET_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  className="floor-plan-area-panel__shade-preset"
                  disabled={disabled || isApplying}
                  onClick={() => onPreset(level)}
                >
                  {level}% open
                </button>
              ))}
            </div>

            <div className="floor-plan-area-panel__shades-cards">
              {showShadeNav && showPrev ? (
                <button
                  type="button"
                  className="floor-plan-area-panel__zones-nav-btn"
                  onClick={() => setShadesPage((page) => page - 1)}
                  aria-label="Previous shades"
                  disabled={disabled || isApplying}
                >
                  <ChevronLeft size={16} strokeWidth={2} />
                </button>
              ) : null}

              <div className="floor-plan-area-panel__shades-list">
                {pagedShades.map((shade) => (
                  <div key={shade.zoneId} className="floor-plan-area-panel__shade-card">
                    <p className="floor-plan-area-panel__shade-card-name" title={shade.name}>
                      {shade.name}
                    </p>
                    <FloorPlanShadeSlatIcon level={shade.level} />
                    <p className="floor-plan-area-panel__shade-card-open">{shade.level}% Open</p>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={shade.level}
                      className="floor-plan-area-panel__shade-level-input"
                      disabled={disabled || isApplying}
                      aria-label={`${shade.name} open percentage`}
                      onChange={(event) => {
                        const next = clampShadeLevel(Number(event.target.value))
                        onLevelChange(shade.zoneId, next)
                      }}
                      onBlur={onLevelCommit}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.currentTarget.blur()
                        }
                      }}
                    />
                  </div>
                ))}
              </div>

              {showShadeNav && showNext ? (
                <button
                  type="button"
                  className="floor-plan-area-panel__zones-nav-btn"
                  onClick={() => setShadesPage((page) => page + 1)}
                  aria-label="Next shades"
                  disabled={disabled || isApplying}
                >
                  <ChevronRight size={16} strokeWidth={2} />
                </button>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            className="floor-plan-area-panel__apply floor-plan-area-panel__shade-apply"
            onClick={onApply}
            disabled={disabled || isApplying || shades.length === 0 || !hasChanges}
          >
            <Check size={16} strokeWidth={2.5} />
            {isApplying ? "Applying..." : "Apply"}
          </button>
        </div>
      </div>
    </section>
  )
}

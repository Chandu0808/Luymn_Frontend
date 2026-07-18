import { createPortal } from "react-dom"
import { Scan } from "lucide-react"
import { FOFP_SHAPES, type FofpShape } from "../../../lib/fofp/markerDimensions"

interface FofpMarkerContextMenuProps {
  x: number
  y: number
  currentShape: FofpShape
  markerColor: string
  onSelectShape: (shape: FofpShape) => void
  onEnterResize: () => void
  onClose: () => void
}

const MENU_WIDTH = 168
const MENU_HEIGHT = 210
const ICON_COLOR = "#3e4aae"

function clampMenuPosition(x: number, y: number): { left: number; top: number } {
  const margin = 12
  const maxLeft = Math.max(margin, window.innerWidth - MENU_WIDTH - margin)
  const maxTop = Math.max(margin, window.innerHeight - MENU_HEIGHT - margin)
  return {
    left: Math.min(Math.max(x, margin), maxLeft),
    top: Math.min(Math.max(y, margin), maxTop),
  }
}

function ShapePreview({ shape, color }: { shape: FofpShape; color: string }) {
  const fill = color

  if (shape === "square") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className="settings-fofp__shape-preview">
        <rect x="5" y="5" width="14" height="14" rx="1" fill={fill} />
      </svg>
    )
  }

  if (shape === "triangle") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className="settings-fofp__shape-preview">
        <polygon points="12,5 19,19 5,19" fill={fill} />
      </svg>
    )
  }

  if (shape === "hexagon") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className="settings-fofp__shape-preview">
        <polygon points="12,4 18,7.5 18,16.5 12,20 6,16.5 6,7.5" fill={fill} />
      </svg>
    )
  }

  if (shape === "bulb") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className="settings-fofp__shape-preview">
        <ellipse cx="12" cy="10" rx="6" ry="6.5" fill={fill} />
        <rect x="9.5" y="15" width="5" height="5" rx="0.5" fill={fill} />
      </svg>
    )
  }

  if (shape === "glowing_dot") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className="settings-fofp__shape-preview">
        <circle cx="12" cy="12" r="8" fill={fill} fillOpacity="0.28" />
        <circle cx="12" cy="12" r="4.5" fill={fill} />
        <circle cx="12" cy="12" r="2" fill="#f0b429" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden className="settings-fofp__shape-preview">
      <circle cx="12" cy="12" r="7" fill={fill} />
    </svg>
  )
}

export function FofpMarkerContextMenu({
  x,
  y,
  currentShape,
  markerColor,
  onSelectShape,
  onEnterResize,
  onClose,
}: FofpMarkerContextMenuProps) {
  const position = clampMenuPosition(x, y)
  const previewColor = markerColor || ICON_COLOR

  return createPortal(
    <>
      <button
        type="button"
        className="settings-fofp__menu-backdrop"
        aria-label="Close marker menu"
        onClick={onClose}
        onContextMenu={(event) => {
          event.preventDefault()
          onClose()
        }}
      />
      <div
        className="settings-fofp__marker-menu settings-fofp__marker-menu--shapes"
        style={{ left: position.left, top: position.top }}
        role="menu"
        aria-label="Marker shape and resize"
        onContextMenu={(event) => event.preventDefault()}
      >
        <p className="settings-fofp__marker-menu-title">Shape</p>
        <div className="settings-fofp__shape-grid">
          {FOFP_SHAPES.map((shape) => (
            <button
              key={shape}
              type="button"
              className="settings-fofp__shape-option"
              data-active={shape === currentShape}
              role="menuitem"
              aria-label={`Set shape to ${shape}`}
              onClick={() => {
                onSelectShape(shape)
              }}
            >
              <ShapePreview shape={shape} color={previewColor} />
            </button>
          ))}
        </div>
        <button
          type="button"
          className="settings-fofp__resize-option"
          role="menuitem"
          aria-label="Resize marker"
          onClick={() => {
            onEnterResize()
            onClose()
          }}
        >
          <Scan size={18} strokeWidth={1.75} aria-hidden />
        </button>
      </div>
    </>,
    document.body,
  )
}

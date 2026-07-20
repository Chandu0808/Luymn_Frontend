import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Maximize2, Minus, Plus } from "lucide-react"
import {
  getEnergyLoadTier,
  getFloorPlanImageUrl,
  getOccupancyDisplayStatus,
  normalizeLightStatus,
} from "../../api/floorPlan"
import { renderPdfToDataUrl } from "../../lib/renderPdfToDataUrl"
import {
  buildAlertTrianglePoints,
  findAlertForArea,
} from "../../lib/floorPlanAlerts"
import type { ActiveAlertApiItem } from "../../types/alert"
import type { FloorPlanArea, FloorPlanBoundary, FloorPlanViewMode, FofpConfigSnapshot, FofpLivePosition } from "../../types/floorPlan"
import { FofpOverlay } from "./FofpOverlay"

interface FloorPlanMapProps {
  imagePath: string | null
  boundary: FloorPlanBoundary
  areas: FloorPlanArea[]
  viewMode: FloorPlanViewMode
  searchQuery: string
  selectedAreaId?: number | null
  onAreaSelect?: (area: FloorPlanArea) => void
  areaHighlightMode?: "default" | "area-calculation"
  fofpEnabled?: boolean
  fofpConfig?: FofpConfigSnapshot | null
  fofpPositions?: FofpLivePosition[]
  highlightedFofpZoneId?: number | null
  onFofpZoneClick?: (position: FofpLivePosition) => void
  activeAlerts?: ActiveAlertApiItem[]
  floorName?: string
  onAlertClick?: (area: FloorPlanArea, alert: ActiveAlertApiItem) => void
}

function isValidBoundary(boundary: FloorPlanBoundary): boolean {
  return boundary.xRight > boundary.xLeft && boundary.yBottom > boundary.yTop
}

function boundaryFromAreas(areas: FloorPlanArea[]): FloorPlanBoundary | null {
  let xLeft = Infinity
  let xRight = -Infinity
  let yTop = Infinity
  let yBottom = -Infinity

  for (const area of areas) {
    for (const ring of area.coordinates) {
      for (const point of ring) {
        xLeft = Math.min(xLeft, point.x)
        xRight = Math.max(xRight, point.x)
        yTop = Math.min(yTop, point.y)
        yBottom = Math.max(yBottom, point.y)
      }
    }
  }

  if (!Number.isFinite(xLeft)) return null
  return { xLeft, xRight, yTop, yBottom }
}

function mergeBoundaries(bounds: FloorPlanBoundary[]): FloorPlanBoundary | null {
  const valid = bounds.filter(isValidBoundary)
  if (valid.length === 0) return null

  return {
    xLeft: Math.min(...valid.map((b) => b.xLeft)),
    xRight: Math.max(...valid.map((b) => b.xRight)),
    yTop: Math.min(...valid.map((b) => b.yTop)),
    yBottom: Math.max(...valid.map((b) => b.yBottom)),
  }
}

function getAreaLightStatus(area: FloorPlanArea): "on" | "off" | null {
  return normalizeLightStatus(area.lightStatus, area.lightLevel)
}

function getAreaFill(
  area: FloorPlanArea,
  mode: FloorPlanViewMode,
  areaHighlightMode: "default" | "area-calculation",
  selectedAreaId: number | null,
): string {
  if (areaHighlightMode === "area-calculation") {
    if (selectedAreaId === area.id) return "rgba(34, 197, 94, 0.82)"
    return "rgba(239, 68, 68, 0.72)"
  }

  if (mode === "light") {
    const lightStatus = getAreaLightStatus(area)
    if (lightStatus === "on") return "rgba(237, 126, 46, 0.88)"
    if (lightStatus === "off") return "rgba(214, 218, 226, 0.92)"
    return "rgba(180, 186, 198, 0.42)"
  }

  if (mode === "occupancy") {
    const status = getOccupancyDisplayStatus(area)
    if (status === "occupied") return "rgba(96, 165, 250, 0.72)"
    if (status === "unoccupied") return "rgba(214, 218, 226, 0.92)"
    return "rgba(180, 186, 198, 0.42)"
  }

  const tier = getEnergyLoadTier(area)
  if (tier === "high") return "rgba(248, 113, 113, 0.75)"
  if (tier === "medium") return "rgba(251, 191, 36, 0.75)"
  if (tier === "low") return "rgba(134, 239, 172, 0.75)"
  return "rgba(214, 218, 226, 0.92)"
}

function getAreaStroke(
  area: FloorPlanArea,
  mode: FloorPlanViewMode,
  isSearchMatch: boolean,
  areaHighlightMode: "default" | "area-calculation",
  selectedAreaId: number | null,
): string {
  if (areaHighlightMode === "area-calculation") {
    if (selectedAreaId === area.id) return "rgba(22, 163, 74, 0.95)"
    return "rgba(185, 28, 28, 0.95)"
  }

  if (isSearchMatch) return "#4fb0b0"

  if (mode === "light") {
    const lightStatus = getAreaLightStatus(area)
    if (lightStatus === "on") return "rgba(194, 98, 20, 0.95)"
    if (lightStatus === "off") return "rgba(107, 114, 128, 0.9)"
    return "rgba(148, 163, 184, 0.85)"
  }

  if (mode === "occupancy") {
    const status = getOccupancyDisplayStatus(area)
    if (status === "occupied") return "rgba(37, 99, 235, 0.95)"
    if (status === "unoccupied") return "rgba(107, 114, 128, 0.9)"
    return "rgba(148, 163, 184, 0.85)"
  }

  const tier = getEnergyLoadTier(area)
  if (tier === "high") return "rgba(220, 38, 38, 0.95)"
  if (tier === "medium") return "rgba(217, 119, 6, 0.95)"
  if (tier === "low") return "rgba(22, 163, 74, 0.95)"
  return "rgba(148, 163, 184, 0.85)"
}

function getAreaStatusLabel(area: FloorPlanArea, mode: FloorPlanViewMode): string | null {
  if (mode === "light") {
    const status = getAreaLightStatus(area)
    if (status === "on") return "ON"
    if (status === "off") return "OFF"
    return null
  }

  if (mode === "occupancy") {
    const status = getOccupancyDisplayStatus(area)
    if (status === "occupied") return "OCCUPIED"
    if (status === "unoccupied") return "VACANT"
    return null
  }

  const tier = getEnergyLoadTier(area)
  if (tier === "high") return "HIGH"
  if (tier === "medium") return "MEDIUM"
  if (tier === "low") return "LOW"
  if (area.loadPercentage != null) return `${Math.round(area.loadPercentage)}%`
  return null
}

function getAreaTooltipStatus(area: FloorPlanArea, mode: FloorPlanViewMode): string {
  if (mode === "light") return getLightStatusLabel(area)
  if (mode === "occupancy") {
    const status = getOccupancyDisplayStatus(area)
    if (status === "occupied") return "Occupied"
    if (status === "unoccupied") return "Unoccupied"
    return "Occupancy unknown"
  }
  const tier = getEnergyLoadTier(area)
  if (area.loadPercentage != null) return `Load ${Math.round(area.loadPercentage)}%`
  if (tier !== "none") return `${tier} load`
  return "Energy unknown"
}

function hasUnknownAreaStatus(area: FloorPlanArea, mode: FloorPlanViewMode): boolean {
  return getAreaStatusLabel(area, mode) === null
}

function polygonCentroid(ring: { x: number; y: number }[]): { x: number; y: number } | null {
  if (ring.length < 3) return null
  let areaSum = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < ring.length; i += 1) {
    const j = (i + 1) % ring.length
    const cross = ring[i].x * ring[j].y - ring[j].x * ring[i].y
    areaSum += cross
    cx += (ring[i].x + ring[j].x) * cross
    cy += (ring[i].y + ring[j].y) * cross
  }
  if (areaSum === 0) return ring[0]
  const factor = 1 / (3 * areaSum)
  return { x: cx * factor, y: cy * factor }
}

function getLabelLayout(
  name: string,
  ring: { x: number; y: number }[],
  defaultLabelSize: number,
): { lines: string[]; fontSize: number; rotate: number } {
  if (ring.length < 3) {
    return { lines: [name], fontSize: defaultLabelSize, rotate: 0 }
  }

  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (let i = 0; i < ring.length; i += 1) {
    const p = ring[i]
    if (p.x < minX) minX = p.x
    if (p.x > maxX) maxX = p.x
    if (p.y < minY) minY = p.y
    if (p.y > maxY) maxY = p.y
  }

  const boxWidth = Math.max(maxX - minX, 1)
  const boxHeight = Math.max(maxY - minY, 1)

  const words = name.trim().split(/\s+/)

  // Calculate best font size for a given layout (lines) and target width/height
  const getMaxFontSizeForTarget = (lines: string[], targetWidth: number, targetHeight: number) => {
    const maxLineLength = Math.max(...lines.map((l) => l.length), 1)
    const numLines = lines.length
    // Average relative char width is ~0.72 of font size (conservative for all-caps and margins)
    const fontSizeW = targetWidth / (maxLineLength * 0.72)
    // Line height is ~1.2 of font size
    const fontSizeH = targetHeight / (numLines * 1.2)
    return Math.min(fontSizeW, fontSizeH)
  }

  // --- Horizontal Layout Analysis ---
  const padW_H = boxWidth * 0.85
  const padH_H = boxHeight * 0.85
  const fontSingleH = Math.min(getMaxFontSizeForTarget([name], padW_H, padH_H), defaultLabelSize)
  const fontWrappedH = words.length > 1 ? Math.min(getMaxFontSizeForTarget(words, padW_H, padH_H), defaultLabelSize) : 0
  const horizontalFontSize = Math.max(fontSingleH, fontWrappedH)

  // --- Vertical Layout Analysis ---
  const padW_V = boxHeight * 0.85
  const padH_V = boxWidth * 0.85
  const fontSingleV = Math.min(getMaxFontSizeForTarget([name], padW_V, padH_V), defaultLabelSize)
  const fontWrappedV = words.length > 1 ? Math.min(getMaxFontSizeForTarget(words, padW_V, padH_V), defaultLabelSize) : 0
  const verticalFontSize = Math.max(fontSingleV, fontWrappedV)

  // Decide if we should rotate.
  // We only rotate if the room is taller than it is wide, and vertical orientation yields
  // a significantly larger font size (at least 10% improvement in legibility).
  const shouldRotate =
    boxHeight > boxWidth * 1.01 &&
    verticalFontSize > horizontalFontSize * 1.1

  const rotate = shouldRotate ? -90 : 0
  const chosenFontSize = rotate !== 0 ? verticalFontSize : horizontalFontSize

  // Enforce a minimum font size so that the label remains readable even in very small areas,
  // but allow it to scale down to 0.22 of default label size to prevent overflow.
  const minFontSize = defaultLabelSize * 0.22
  const finalFontSize = Math.max(chosenFontSize, minFontSize)

  // Choose the best lines configuration
  let finalLines = [name]
  if (words.length > 1) {
    const targetW = rotate !== 0 ? boxHeight * 0.85 : boxWidth * 0.85
    const targetH = rotate !== 0 ? boxWidth * 0.85 : boxHeight * 0.85
    const singleFit = getMaxFontSizeForTarget([name], targetW, targetH)
    const wrappedFit = getMaxFontSizeForTarget(words, targetW, targetH)
    if (wrappedFit > singleFit) {
      finalLines = words
    }
  }

  return {
    lines: finalLines,
    fontSize: finalFontSize,
    rotate,
  }
}

function matchesSearch(area: FloorPlanArea, query: string): boolean {
  if (!query.trim()) return true
  const needle = query.trim().toLowerCase()
  return (
    area.name.toLowerCase().includes(needle) ||
    area.code.toLowerCase().includes(needle) ||
    String(area.id).includes(needle)
  )
}

function getLightStatusLabel(area: FloorPlanArea): string {
  const status = getAreaLightStatus(area)
  if (status === "on") return "Light ON"
  if (status === "off") return "Light OFF"
  return "Status unknown"
}

function formatAreaCode(code: string): string {
  const trimmed = code.trim()
  if (!trimmed) return ""
  if (trimmed.toUpperCase().startsWith("OS-")) return trimmed.toUpperCase()
  if (/^\d+$/.test(trimmed)) return `OS-${trimmed}`
  return trimmed
}

export function FloorPlanMap({
  imagePath,
  boundary,
  areas,
  viewMode,
  searchQuery,
  selectedAreaId = null,
  onAreaSelect,
  areaHighlightMode = "default",
  fofpEnabled = false,
  fofpConfig = null,
  fofpPositions = [],
  highlightedFofpZoneId = null,
  onFofpZoneClick,
  activeAlerts = [],
  floorName = "",
  onAlertClick,
}: FloorPlanMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const baseWidthRef = useRef(0)
  const lastAutoFitKeyRef = useRef<string | null>(null)
  const userAdjustedZoomRef = useRef(false)
  const [fitScale, setFitScale] = useState(1)
  const [userZoom, setUserZoom] = useState(1)
  const [backgroundUrl, setBackgroundUrl] = useState<string | null>(null)
  const [pdfPageSize, setPdfPageSize] = useState<{ width: number; height: number } | null>(null)
  const [rasterPageSize, setRasterPageSize] = useState<{ width: number; height: number } | null>(null)
  const [isLoadingBackground, setIsLoadingBackground] = useState(false)

  const minUserZoom = 0.25
  const maxUserZoom = 2.5
  const minFitScale = 0.02
  const viewportPadding = 32

  const sourceUrl = getFloorPlanImageUrl(imagePath)
  const isPdf = imagePath?.toLowerCase().endsWith(".pdf") ?? false
  const mediaPageSize = pdfPageSize ?? rasterPageSize

  // Prefer the uploaded media page as the canvas. Area/stored bounds alone can
  // collapse a full landscape PDF into a tall strip when only a few rooms exist.
  const effectiveBoundary = useMemo(() => {
    const candidates: FloorPlanBoundary[] = []

    if (mediaPageSize && mediaPageSize.width > 0 && mediaPageSize.height > 0) {
      candidates.push({
        xLeft: 0,
        xRight: mediaPageSize.width,
        yTop: 0,
        yBottom: mediaPageSize.height,
      })
    }

    if (isValidBoundary(boundary)) {
      candidates.push(boundary)
    }

    const fromAreas = boundaryFromAreas(areas)
    if (fromAreas) {
      candidates.push(fromAreas)
    }

    const merged = mergeBoundaries(candidates)
    if (merged) return merged

    return { xLeft: 0, xRight: 1000, yTop: 0, yBottom: 1000 }
  }, [boundary, areas, mediaPageSize])

  const backgroundRect = useMemo(() => {
    if (mediaPageSize && mediaPageSize.width > 0 && mediaPageSize.height > 0) {
      return {
        x: 0,
        y: 0,
        width: mediaPageSize.width,
        height: mediaPageSize.height,
      }
    }

    return {
      x: effectiveBoundary.xLeft,
      y: effectiveBoundary.yTop,
      width: Math.max(effectiveBoundary.xRight - effectiveBoundary.xLeft, 1),
      height: Math.max(effectiveBoundary.yBottom - effectiveBoundary.yTop, 1),
    }
  }, [mediaPageSize, effectiveBoundary])

  const viewWidth = Math.max(effectiveBoundary.xRight - effectiveBoundary.xLeft, 1)
  const viewHeight = Math.max(effectiveBoundary.yBottom - effectiveBoundary.yTop, 1)

  const layoutAspectRatio = viewHeight / viewWidth

  const fitToView = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) {
      setFitScale(1)
      setUserZoom(1)
      return
    }

    const vpWidth = viewport.clientWidth
    const vpHeight = viewport.clientHeight
    if (vpWidth <= 0 || vpHeight <= 0) return

    const availableWidth = Math.max(vpWidth - viewportPadding, 1)
    const availableHeight = Math.max(vpHeight - viewportPadding, 1)
    const baseWidth = availableWidth
    const contentHeightAtUnitScale = baseWidth * layoutAspectRatio

    baseWidthRef.current = baseWidth

    const scaleToFitWidth = availableWidth / baseWidth
    const scaleToFitHeight = availableHeight / contentHeightAtUnitScale
    const nextFitScale = Math.min(scaleToFitWidth, scaleToFitHeight)
    const clampedFitScale = Math.max(minFitScale, nextFitScale)

    setFitScale(clampedFitScale)
    setUserZoom(1)
  }, [layoutAspectRatio, minFitScale, viewportPadding])

  const scheduleAutoFit = useCallback(() => {
    const fitKey = `${imagePath ?? ""}:${viewWidth}x${viewHeight}:${mediaPageSize?.width ?? 0}x${mediaPageSize?.height ?? 0}`
    if (lastAutoFitKeyRef.current === fitKey) return

    const viewport = viewportRef.current
    if (!viewport || viewport.clientWidth <= 0 || viewport.clientHeight <= 0) return

    lastAutoFitKeyRef.current = fitKey
    userAdjustedZoomRef.current = false
    fitToView()
  }, [fitToView, imagePath, mediaPageSize, viewWidth, viewHeight])

  useEffect(() => {
    lastAutoFitKeyRef.current = null
    userAdjustedZoomRef.current = false
    baseWidthRef.current = 0
    setFitScale(1)
    setUserZoom(1)
  }, [imagePath])

  useLayoutEffect(() => {
    if (isLoadingBackground) return
    scheduleAutoFit()

    const viewport = viewportRef.current
    if (!viewport || viewport.clientWidth <= 0 || viewport.clientHeight <= 0) {
      let cancelled = false
      const retryFit = () => {
        if (cancelled) return
        const node = viewportRef.current
        if (!node || node.clientWidth <= 0 || node.clientHeight <= 0) {
          requestAnimationFrame(retryFit)
          return
        }
        lastAutoFitKeyRef.current = null
        scheduleAutoFit()
      }
      requestAnimationFrame(retryFit)
      return () => {
        cancelled = true
      }
    }
    return undefined
  }, [isLoadingBackground, scheduleAutoFit])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return undefined

    let resizeTimer: ReturnType<typeof setTimeout> | undefined
    const observer = new ResizeObserver(() => {
      if (resizeTimer) clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => {
        if (viewport.clientWidth <= 0 || viewport.clientHeight <= 0) return
        if (!userAdjustedZoomRef.current) {
          fitToView()
        }
      }, 200)
    })

    observer.observe(viewport)
    return () => {
      observer.disconnect()
      if (resizeTimer) clearTimeout(resizeTimer)
    }
  }, [fitToView, viewportPadding])

  // Keyboard arrow-key panning
  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return undefined

    const PAN_STEP = 40

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowUp":
          viewport.scrollTop -= PAN_STEP
          e.preventDefault()
          break
        case "ArrowDown":
          viewport.scrollTop += PAN_STEP
          e.preventDefault()
          break
        case "ArrowLeft":
          viewport.scrollLeft -= PAN_STEP
          e.preventDefault()
          break
        case "ArrowRight":
          viewport.scrollLeft += PAN_STEP
          e.preventDefault()
          break
        default:
          return // Don't interfere with any other keys
      }
    }

    viewport.addEventListener("keydown", handleKeyDown)
    return () => {
      viewport.removeEventListener("keydown", handleKeyDown)
    }
  }, [])

  const baseWidth =
    baseWidthRef.current > 0
      ? baseWidthRef.current
      : Math.max((viewportRef.current?.clientWidth ?? 0) - viewportPadding, 1)
  const layoutWidth = baseWidth * fitScale
  const layoutHeight = baseWidth * layoutAspectRatio * fitScale
  const scaledWidth = layoutWidth * userZoom
  const scaledHeight = layoutHeight * userZoom

  const viewBox = useMemo(
    () =>
      `${effectiveBoundary.xLeft} ${effectiveBoundary.yTop} ${viewWidth} ${viewHeight}`,
    [effectiveBoundary, viewWidth, viewHeight],
  )

  const labelSize = viewWidth * 0.016
  const strokeWidth = viewWidth * 0.0018
  const hasSearch = searchQuery.trim().length > 0
  const showAreaAlerts = areaHighlightMode === "default" && activeAlerts.length > 0

  useEffect(() => {
    if (!sourceUrl) {
      setBackgroundUrl(null)
      setPdfPageSize(null)
      setRasterPageSize(null)
      return
    }

    let cancelled = false

    async function loadBackground() {
      setIsLoadingBackground(true)
      setPdfPageSize(null)
      setRasterPageSize(null)
      try {
        if (isPdf && sourceUrl) {
          const rendered = await renderPdfToDataUrl(sourceUrl, 2)
          if (!cancelled) {
            setBackgroundUrl(rendered.dataUrl)
            setPdfPageSize({ width: rendered.width, height: rendered.height })
          }
        } else if (!cancelled && sourceUrl) {
          setBackgroundUrl(sourceUrl)
          await new Promise<void>((resolve) => {
            const img = new Image()
            img.onload = () => {
              if (!cancelled && img.naturalWidth > 0 && img.naturalHeight > 0) {
                setRasterPageSize({
                  width: img.naturalWidth,
                  height: img.naturalHeight,
                })
              }
              resolve()
            }
            img.onerror = () => resolve()
            img.src = sourceUrl
          })
        }
      } catch {
        if (!cancelled) setBackgroundUrl(isPdf ? null : sourceUrl)
      } finally {
        if (!cancelled) setIsLoadingBackground(false)
      }
    }

    loadBackground()
    return () => {
      cancelled = true
    }
  }, [sourceUrl, isPdf])

  return (
    <div className="floor-plan-map" ref={mapRef}>
      <div className="floor-plan-map__zoom">
        <button
          type="button"
          className="floor-plan-map__zoom-btn"
          onClick={() => {
            userAdjustedZoomRef.current = true
            setUserZoom((value) => Math.min(value + 0.15, maxUserZoom))
          }}
          aria-label="Zoom in"
        >
          <Plus size={16} strokeWidth={2} />
        </button>
        <button
          type="button"
          className="floor-plan-map__zoom-btn"
          onClick={() => {
            userAdjustedZoomRef.current = true
            setUserZoom((value) => Math.max(value - 0.15, minUserZoom))
          }}
          aria-label="Zoom out"
        >
          <Minus size={16} strokeWidth={2} />
        </button>
        <button
          type="button"
          className="floor-plan-map__zoom-btn"
          onClick={() => {
            userAdjustedZoomRef.current = false
            lastAutoFitKeyRef.current = null
            fitToView()
            requestAnimationFrame(() => {
              const viewport = viewportRef.current
              if (viewport) {
                viewport.scrollLeft = 0
                viewport.scrollTop = 0
              }
            })
          }}
          aria-label="Fit floor plan to view"
        >
          <Maximize2 size={15} strokeWidth={2} />
        </button>
      </div>

      {/* tabIndex enables keyboard focus for arrow-key panning */}
      <div ref={viewportRef} className="floor-plan-map__viewport" tabIndex={0}>
        <div
          className="floor-plan-map__scroll-surface"
          style={{
            width: scaledWidth > 0 ? scaledWidth : "100%",
            height: scaledHeight > 0 ? scaledHeight : undefined,
            minWidth: "100%",
            minHeight: "100%",
          }}
        >
          <div
            className="floor-plan-map__stage-shell"
            style={{
              width: scaledWidth > 0 ? scaledWidth : "100%",
              height: scaledHeight > 0 ? scaledHeight : undefined,
              flexShrink: 0,
            }}
          >
            <div
              className="floor-plan-map__stage"
              style={{
                width: layoutWidth > 0 ? layoutWidth : "100%",
                height: layoutHeight > 0 ? layoutHeight : undefined,
                aspectRatio: layoutHeight > 0 ? undefined : `${viewWidth} / ${viewHeight}`,
                transform: `scale(${userZoom})`,
                transformOrigin: "0 0",
              }}
            >
          {isLoadingBackground ? (
            <div className="floor-plan-map__loading">Loading floor plan...</div>
          ) : (
            <svg
              className="floor-plan-map__svg"
              viewBox={viewBox}
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="Floor plan"
            >
              {backgroundUrl ? (
                <image
                  href={backgroundUrl}
                  x={backgroundRect.x}
                  y={backgroundRect.y}
                  width={backgroundRect.width}
                  height={backgroundRect.height}
                  preserveAspectRatio="xMidYMid meet"
                />
              ) : (
                <rect
                  x={effectiveBoundary.xLeft}
                  y={effectiveBoundary.yTop}
                  width={viewWidth}
                  height={viewHeight}
                  fill="#f9fafb"
                />
              )}

              {areas.map((area) =>
                area.coordinates.map((ring, ringIndex) => {
                  if (ring.length < 3) return null
                  const points = ring.map((point) => `${point.x},${point.y}`).join(" ")
                  const centroid = polygonCentroid(ring)
                  const isMatch = matchesSearch(area, searchQuery)
                  const dimmed = hasSearch && !isMatch
                  const areaCode = formatAreaCode(area.code)
                  const isSearchMatch = isMatch && hasSearch
                  const isSelected = selectedAreaId === area.id
                  const areaAlert =
                    showAreaAlerts && ringIndex === 0
                      ? findAlertForArea(area.name, activeAlerts, floorName)
                      : null
                  const areaHasAlert = areaAlert != null
                  const { lines, fontSize, rotate } = centroid && ringIndex === 0
                    ? getLabelLayout(area.name, ring, labelSize)
                    : { lines: [], fontSize: labelSize, rotate: 0 }

                  return (
                    <g key={`${area.id}-${ringIndex}`} opacity={dimmed ? 0.28 : 1}>
                      <polygon
                        points={points}
                        fill={getAreaFill(area, viewMode, areaHighlightMode, selectedAreaId)}
                        stroke={
                          areaHighlightMode === "area-calculation"
                            ? getAreaStroke(
                                area,
                                viewMode,
                                isSearchMatch,
                                areaHighlightMode,
                                selectedAreaId,
                              )
                            : isSelected
                              ? "#4fb0b0"
                              : getAreaStroke(
                                  area,
                                  viewMode,
                                  isSearchMatch,
                                  areaHighlightMode,
                                  selectedAreaId,
                                )
                        }
                        strokeWidth={
                          isSelected ? strokeWidth * 2.2 : isSearchMatch ? strokeWidth * 1.6 : strokeWidth
                        }
                        strokeDasharray={
                          hasUnknownAreaStatus(area, viewMode) && !isSelected ? "6 4" : undefined
                        }
                        style={{ cursor: onAreaSelect ? "pointer" : undefined }}
                        onClick={() => onAreaSelect?.(area)}
                      >
                        <title>
                          {area.name}
                          {areaCode ? ` · ${areaCode}` : ""}
                          {` · ${getAreaTooltipStatus(area, viewMode)}`}
                          {areaHasAlert && areaAlert
                            ? ` · Alert: ${areaAlert.alert_type}`
                            : ""}
                        </title>
                      </polygon>
                      {centroid && ringIndex === 0 ? (
                        <g transform={rotate ? `rotate(${rotate}, ${centroid.x}, ${centroid.y})` : undefined}>
                          {lines.map((line, i) => (
                            <text
                              key={i}
                              x={centroid.x}
                              y={centroid.y + (i - (lines.length - 1) / 2) * (fontSize * 1.2)}
                              textAnchor="middle"
                              dominantBaseline="middle"
                              pointerEvents="none"
                              fill={areaHasAlert ? "#d32f2f" : "#374151"}
                              fontFamily="Inter, sans-serif"
                              fontSize={fontSize}
                              fontWeight="600"
                            >
                              {line}
                            </text>
                          ))}
                        </g>
                      ) : null}
                      {areaHasAlert && centroid && ringIndex === 0 && areaAlert ? (
                        <g
                          className="floor-plan-map__alert-icon"
                          style={{ cursor: onAlertClick ? "pointer" : undefined }}
                          onClick={(event) => {
                            event.stopPropagation()
                            onAlertClick?.(area, areaAlert)
                          }}
                        >
                          <polygon
                            points={buildAlertTrianglePoints(centroid, labelSize)}
                            fill="#ef4444"
                            stroke="#ffffff"
                            strokeWidth={Math.max(strokeWidth * 1.4, 1.5)}
                          />
                          <text
                            x={centroid.x + labelSize * 1.8}
                            y={centroid.y - labelSize * 0.05}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            pointerEvents="none"
                            fill="#ffffff"
                            fontFamily="Inter, sans-serif"
                            fontSize={labelSize * 0.95}
                            fontWeight="700"
                          >
                            !
                          </text>
                          <title>{`${areaAlert.alert_type}${areaAlert.device_name ? ` · ${areaAlert.device_name}` : ""}`}</title>
                        </g>
                      ) : null}
                    </g>
                  )
                }),
              )}

              {fofpEnabled && fofpConfig && fofpPositions.length > 0 && viewMode === "light" ? (
                <FofpOverlay
                  positions={fofpPositions}
                  config={fofpConfig}
                  strokeWidth={strokeWidth}
                  highlightedZoneId={highlightedFofpZoneId}
                  onZoneClick={onFofpZoneClick}
                />
              ) : null}
            </svg>
          )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

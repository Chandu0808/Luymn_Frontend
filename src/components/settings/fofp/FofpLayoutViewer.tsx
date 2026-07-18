import { Maximize2, Minus, Plus } from "lucide-react"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { FofpPosition } from "../../../api/fofp"
import {
  normalizeFofpShape,
  resolveMarkerHalfAxes,
  withMarkerShape,
  type FofpShape,
} from "../../../lib/fofp/markerDimensions"
import { type AreaRingsMap } from "../../../lib/fofp/areaRings"
import {
  constrainMarkerDrag,
  constrainMarkerPatch,
} from "../../../lib/fofp/markerContainment"
import { hasValidAreaRings } from "../../../lib/fofp/pointInPolygon"
import { FofpMarkerShape, markerHitRadius } from "../../../lib/fofp/markerShapes"
import { clearPdfRenderCache, renderPdfToDataUrl } from "../../../lib/renderPdfToDataUrl"
import { resolveFloorPlanUrl } from "../../../lib/resolveFloorPlanUrl"
import {
  DEFAULT_FLOOR_PLAN_BOUNDARY,
  type FloorPlanBoundary,
} from "../../../types/floorPlan"
import { FofpMarkerContextMenu } from "./FofpMarkerContextMenu"

const MIN_USER_ZOOM = 0.25
const MAX_USER_ZOOM = 2.5
const ZOOM_STEP = 0.15
const MIN_FIT_SCALE = 0.02
const VIEWPORT_PADDING = 32
const MIN_HALF_AXIS = 4
const LONG_PRESS_MS = 500
const LONG_PRESS_MOVE_PX = 12

type ResizeCorner = "nw" | "ne" | "sw" | "se"
type ResizeEdge = "n" | "s" | "e" | "w"
type ResizeHandle = ResizeCorner | ResizeEdge

function oppositeCorner(corner: ResizeCorner): ResizeCorner {
  const map: Record<ResizeCorner, ResizeCorner> = {
    nw: "se",
    ne: "sw",
    sw: "ne",
    se: "nw",
  }
  return map[corner]
}

function resizeMarkerFromCorner(
  position: FofpPosition,
  corner: ResizeCorner,
  pointer: { x: number; y: number },
  defaultSize: number,
): Partial<FofpPosition> {
  const { halfX: curHalfX, halfY: curHalfY } = resolveMarkerHalfAxes(position, defaultSize)
  const anchorCorner = oppositeCorner(corner)
  const corners: Record<ResizeCorner, { x: number; y: number }> = {
    nw: { x: position.x - curHalfX, y: position.y - curHalfY },
    ne: { x: position.x + curHalfX, y: position.y - curHalfY },
    sw: { x: position.x - curHalfX, y: position.y + curHalfY },
    se: { x: position.x + curHalfX, y: position.y + curHalfY },
  }
  const anchor = corners[anchorCorner]
  const left = Math.min(anchor.x, pointer.x)
  const right = Math.max(anchor.x, pointer.x)
  const top = Math.min(anchor.y, pointer.y)
  const bottom = Math.max(anchor.y, pointer.y)
  const halfX = Math.max(MIN_HALF_AXIS, (right - left) / 2)
  const halfY = Math.max(MIN_HALF_AXIS, (bottom - top) / 2)

  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    shape_size_x: halfX,
    shape_size_y: halfY,
    shape_size: Math.max(halfX, halfY),
  }
}

function resizeMarkerFromEdge(
  position: FofpPosition,
  edge: ResizeEdge,
  pointer: { x: number; y: number },
  defaultSize: number,
): Partial<FofpPosition> {
  const { halfX: curHalfX, halfY: curHalfY } = resolveMarkerHalfAxes(position, defaultSize)

  if (edge === "n") {
    const bottom = position.y + curHalfY
    const top = Math.min(pointer.y, bottom - MIN_HALF_AXIS * 2)
    const halfY = Math.max(MIN_HALF_AXIS, (bottom - top) / 2)
    return {
      x: position.x,
      y: (top + bottom) / 2,
      shape_size_x: curHalfX,
      shape_size_y: halfY,
      shape_size: Math.max(curHalfX, halfY),
    }
  }

  if (edge === "s") {
    const top = position.y - curHalfY
    const bottom = Math.max(pointer.y, top + MIN_HALF_AXIS * 2)
    const halfY = Math.max(MIN_HALF_AXIS, (bottom - top) / 2)
    return {
      x: position.x,
      y: (top + bottom) / 2,
      shape_size_x: curHalfX,
      shape_size_y: halfY,
      shape_size: Math.max(curHalfX, halfY),
    }
  }

  if (edge === "e") {
    const left = position.x - curHalfX
    const right = Math.max(pointer.x, left + MIN_HALF_AXIS * 2)
    const halfX = Math.max(MIN_HALF_AXIS, (right - left) / 2)
    return {
      x: (left + right) / 2,
      y: position.y,
      shape_size_x: halfX,
      shape_size_y: curHalfY,
      shape_size: Math.max(halfX, curHalfY),
    }
  }

  const right = position.x + curHalfX
  const left = Math.min(pointer.x, right - MIN_HALF_AXIS * 2)
  const halfX = Math.max(MIN_HALF_AXIS, (right - left) / 2)
  return {
    x: (left + right) / 2,
    y: position.y,
    shape_size_x: halfX,
    shape_size_y: curHalfY,
    shape_size: Math.max(halfX, curHalfY),
  }
}

function resizeMarkerFromHandle(
  position: FofpPosition,
  handle: ResizeHandle,
  pointer: { x: number; y: number },
  defaultSize: number,
): Partial<FofpPosition> {
  if (handle === "n" || handle === "s" || handle === "e" || handle === "w") {
    return resizeMarkerFromEdge(position, handle, pointer, defaultSize)
  }
  return resizeMarkerFromCorner(position, handle, pointer, defaultSize)
}

function clientToSvg(svg: SVGSVGElement, clientX: number, clientY: number) {
  const point = svg.createSVGPoint()
  point.x = clientX
  point.y = clientY
  const matrix = svg.getScreenCTM()
  if (!matrix) return null
  const transformed = point.matrixTransform(matrix.inverse())
  return { x: transformed.x, y: transformed.y }
}

interface FofpLayoutViewerProps {
  floorId?: number | null
  imagePath: string | null
  boundary: FloorPlanBoundary
  areaRingsById?: AreaRingsMap
  positions: FofpPosition[]
  markerColor: string
  defaultMarkerSize: number
  defaultShape: string
  editMode: boolean
  onPositionChange?: (zoneId: number, x: number, y: number) => void
  onMarkerUpdate?: (zoneId: number, patch: Partial<FofpPosition>) => void
  isLoadingPositions?: boolean
  emptyMessage?: string
}

export function FofpLayoutViewer({
  floorId = null,
  imagePath,
  boundary,
  areaRingsById,
  positions,
  markerColor,
  defaultMarkerSize,
  defaultShape,
  editMode,
  onPositionChange,
  onMarkerUpdate,
  isLoadingPositions = false,
  emptyMessage = "No FOFP markers for this floor. Generate a layout to place markers.",
}: FofpLayoutViewerProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const lastAutoFitKeyRef = useRef<string | null>(null)
  const userAdjustedZoomRef = useRef(false)
  const dragZoneIdRef = useRef<number | null>(null)
  const lastValidDragRef = useRef<{ x: number; y: number } | null>(null)
  const resizeRef = useRef<{ zoneId: number; handle: ResizeHandle } | null>(null)
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressPendingRef = useRef<{ zoneId: number; x: number; y: number } | null>(null)
  const longPressPointerRef = useRef({ x: 0, y: 0 })
  const longPressOpenedRef = useRef(false)
  const activePointerIdRef = useRef<number | null>(null)
  const [fitScale, setFitScale] = useState(1)
  const [userZoom, setUserZoom] = useState(1)
  const [baseWidth, setBaseWidth] = useState(0)
  const [backgroundUrl, setBackgroundUrl] = useState<string | null>(null)
  const [pdfPageSize, setPdfPageSize] = useState<{ width: number; height: number } | null>(null)
  const [isLoadingBackground, setIsLoadingBackground] = useState(false)
  const [backgroundError, setBackgroundError] = useState<string | null>(null)
  const [selectedZoneId, setSelectedZoneId] = useState<number | null>(null)
  const [contextMenu, setContextMenu] = useState<{
    zoneId: number
    x: number
    y: number
  } | null>(null)
  const [sourceUrl, setSourceUrl] = useState<string | null>(null)
  const [showTouchEditHints, setShowTouchEditHints] = useState(false)

  const fallbackShape = normalizeFofpShape(defaultShape)

  const clearLongPressTimer = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }, [])

  const releaseActivePointerCapture = useCallback(() => {
    const pointerId = activePointerIdRef.current
    if (pointerId != null && svgRef.current?.hasPointerCapture(pointerId)) {
      svgRef.current.releasePointerCapture(pointerId)
    }
    activePointerIdRef.current = null
  }, [])

  const openMarkerContextMenu = useCallback((zoneId: number, clientX: number, clientY: number) => {
    dragZoneIdRef.current = null
    lastValidDragRef.current = null
    resizeRef.current = null
    setSelectedZoneId(zoneId)
    setContextMenu({ zoneId, x: clientX, y: clientY })
  }, [])

  const effectiveBoundary = useMemo(() => {
    if (boundary.xRight > boundary.xLeft && boundary.yBottom > boundary.yTop) {
      return boundary
    }
    return DEFAULT_FLOOR_PLAN_BOUNDARY
  }, [boundary])

  const viewWidth = Math.max(effectiveBoundary.xRight - effectiveBoundary.xLeft, 1)
  const viewHeight = Math.max(effectiveBoundary.yBottom - effectiveBoundary.yTop, 1)
  const layoutAspectRatio = viewHeight / viewWidth
  const viewBox = `${effectiveBoundary.xLeft} ${effectiveBoundary.yTop} ${viewWidth} ${viewHeight}`
  const strokeWidth = Math.max(viewWidth * 0.0015, 0.5)
  const handleSize = Math.max(viewWidth * 0.004, 2)
  const resizeHandleSize = showTouchEditHints
    ? Math.max(handleSize * 4, viewWidth * 0.016)
    : handleSize

  const isPdf = imagePath?.toLowerCase().endsWith(".pdf") ?? false
  const hasFloorPlan = Boolean(imagePath?.trim())

  useEffect(() => {
    let cancelled = false
    clearPdfRenderCache()

    async function resolveSource() {
      if (!imagePath?.trim()) {
        if (!cancelled) setSourceUrl(null)
        return
      }

      const resolved = await resolveFloorPlanUrl(imagePath, floorId)
      if (!cancelled) setSourceUrl(resolved)
    }

    void resolveSource()
    return () => {
      cancelled = true
    }
  }, [floorId, imagePath])

  const selectedPosition = useMemo(
    () => positions.find((position) => position.zone_id === selectedZoneId) ?? null,
    [positions, selectedZoneId],
  )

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

    const availableWidth = Math.max(vpWidth - VIEWPORT_PADDING, 1)
    const availableHeight = Math.max(vpHeight - VIEWPORT_PADDING, 1)
    const nextBaseWidth = availableWidth
    const contentHeightAtUnitScale = nextBaseWidth * layoutAspectRatio

    const scaleToFitWidth = availableWidth / nextBaseWidth
    const scaleToFitHeight = availableHeight / contentHeightAtUnitScale
    const nextFitScale = Math.min(scaleToFitWidth, scaleToFitHeight)
    const clampedFitScale = Math.max(MIN_FIT_SCALE, nextFitScale)

    setBaseWidth(nextBaseWidth)
    setFitScale(clampedFitScale)
    setUserZoom(1)
  }, [layoutAspectRatio])

  const scheduleAutoFit = useCallback(() => {
    const fitKey = `${imagePath ?? ""}:${viewWidth}x${viewHeight}:${pdfPageSize?.width ?? 0}x${pdfPageSize?.height ?? 0}`
    if (lastAutoFitKeyRef.current === fitKey) return

    const viewport = viewportRef.current
    if (!viewport || viewport.clientWidth <= 0 || viewport.clientHeight <= 0) return

    lastAutoFitKeyRef.current = fitKey
    userAdjustedZoomRef.current = false
    fitToView()
  }, [fitToView, imagePath, pdfPageSize, viewHeight, viewWidth])

  useEffect(() => {
    lastAutoFitKeyRef.current = null
    userAdjustedZoomRef.current = false
    setBaseWidth(0)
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
  }, [fitToView])

  const resolvedBaseWidth =
    baseWidth > 0
      ? baseWidth
      : Math.max((viewportRef.current?.clientWidth ?? 0) - VIEWPORT_PADDING, 1)
  const totalScale = fitScale * userZoom
  const layoutWidth = resolvedBaseWidth * totalScale
  const layoutHeight = resolvedBaseWidth * layoutAspectRatio * totalScale

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return
    }

    const media = window.matchMedia("(pointer: coarse)")
    const updateTouchHints = () => setShowTouchEditHints(media.matches)
    updateTouchHints()

    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", updateTouchHints)
      return () => media.removeEventListener("change", updateTouchHints)
    }

    media.addListener(updateTouchHints)
    return () => media.removeListener(updateTouchHints)
  }, [])

  useEffect(() => {
    if (!editMode) {
      clearLongPressTimer()
      longPressPendingRef.current = null
      longPressOpenedRef.current = false
      releaseActivePointerCapture()
      setSelectedZoneId(null)
      setContextMenu(null)
    }
  }, [clearLongPressTimer, editMode, releaseActivePointerCapture])

  useEffect(() => {
    return () => {
      clearLongPressTimer()
    }
  }, [clearLongPressTimer])

  useEffect(() => {
    if (selectedZoneId == null) return
    if (!positions.some((position) => position.zone_id === selectedZoneId)) {
      setSelectedZoneId(null)
    }
  }, [positions, selectedZoneId])

  useEffect(() => {
    if (!sourceUrl) {
      setBackgroundUrl(null)
      setBackgroundError(imagePath?.trim() ? "Unable to load PDF (404)" : null)
      setIsLoadingBackground(false)
      return
    }

    let cancelled = false

    async function loadBackground() {
      setIsLoadingBackground(true)
      setBackgroundError(null)
      setPdfPageSize(null)
      try {
        if (isPdf) {
          const rendered = await renderPdfToDataUrl(sourceUrl!, 2)
          if (!cancelled) {
            setBackgroundUrl(rendered.dataUrl)
            setPdfPageSize({ width: rendered.width, height: rendered.height })
          }
        } else if (!cancelled) {
          setBackgroundUrl(sourceUrl)
        }
      } catch (error) {
        if (!cancelled) {
          setBackgroundUrl(isPdf ? null : sourceUrl)
          setBackgroundError(
            error instanceof Error ? error.message : "Unable to load floor plan PDF",
          )
        }
      } finally {
        if (!cancelled) setIsLoadingBackground(false)
      }
    }

    void loadBackground()
    return () => {
      cancelled = true
    }
  }, [floorId, imagePath, isPdf, sourceUrl])

  const finishPointer = (event: React.PointerEvent) => {
    clearLongPressTimer()
    longPressPendingRef.current = null
    longPressOpenedRef.current = false
    dragZoneIdRef.current = null
    lastValidDragRef.current = null
    resizeRef.current = null
    if (svgRef.current?.hasPointerCapture(event.pointerId)) {
      svgRef.current.releasePointerCapture(event.pointerId)
    }
    activePointerIdRef.current = null
  }

  const handlePointerDown = (event: React.PointerEvent, zoneId: number) => {
    if (!editMode || !svgRef.current) return
    if (event.button !== 0) return

    event.preventDefault()
    event.stopPropagation()
    setSelectedZoneId(zoneId)
    setContextMenu(null)
    clearLongPressTimer()
    longPressOpenedRef.current = false
    longPressPointerRef.current = { x: event.clientX, y: event.clientY }

    const position = positions.find((item) => item.zone_id === zoneId)
    if (position) {
      lastValidDragRef.current = { x: position.x, y: position.y }
    }

    activePointerIdRef.current = event.pointerId
    svgRef.current.setPointerCapture(event.pointerId)

    if (event.pointerType === "touch") {
      longPressPendingRef.current = { zoneId, x: event.clientX, y: event.clientY }
      longPressTimerRef.current = setTimeout(() => {
        longPressTimerRef.current = null
        longPressPendingRef.current = null
        longPressOpenedRef.current = true
        releaseActivePointerCapture()
        openMarkerContextMenu(zoneId, longPressPointerRef.current.x, longPressPointerRef.current.y)
        if (typeof navigator.vibrate === "function") {
          navigator.vibrate(10)
        }
      }, LONG_PRESS_MS)
      return
    }

    dragZoneIdRef.current = zoneId
  }

  const handleResizePointerDown = (
    event: React.PointerEvent,
    zoneId: number,
    handle: ResizeHandle,
  ) => {
    if (!editMode || !onMarkerUpdate || !svgRef.current) return
    if (event.button !== 0) return

    event.preventDefault()
    event.stopPropagation()
    clearLongPressTimer()
    longPressPendingRef.current = null
    setSelectedZoneId(zoneId)
    setContextMenu(null)
    resizeRef.current = { zoneId, handle }
    activePointerIdRef.current = event.pointerId
    svgRef.current.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: React.PointerEvent) => {
    if (!svgRef.current) return

    if (longPressPendingRef.current) {
      longPressPointerRef.current = { x: event.clientX, y: event.clientY }
      const pending = longPressPendingRef.current
      const dx = event.clientX - pending.x
      const dy = event.clientY - pending.y
      if (Math.hypot(dx, dy) > LONG_PRESS_MOVE_PX) {
        clearLongPressTimer()
        longPressPendingRef.current = null
        dragZoneIdRef.current = pending.zoneId
      } else {
        return
      }
    }

    if (longPressOpenedRef.current) return

    const point = clientToSvg(svgRef.current, event.clientX, event.clientY)
    if (!point) return

    const resizeState = resizeRef.current
    if (resizeState && onMarkerUpdate) {
      const position = positions.find((item) => item.zone_id === resizeState.zoneId)
      if (!position) return

      const patch = resizeMarkerFromHandle(
        position,
        resizeState.handle,
        point,
        defaultMarkerSize,
      )
      const rings = areaRingsById?.get(position.area_id) ?? []
      if (hasValidAreaRings(rings)) {
        const constrained = constrainMarkerPatch(
          position,
          rings,
          patch,
          defaultMarkerSize,
          defaultShape,
        )
        if (constrained) {
          onMarkerUpdate(resizeState.zoneId, constrained)
        }
      } else {
        onMarkerUpdate(resizeState.zoneId, patch)
      }
      return
    }

    const zoneId = dragZoneIdRef.current
    if (zoneId != null && onPositionChange) {
      const position = positions.find((item) => item.zone_id === zoneId)
      if (!position) return

      const rings = areaRingsById?.get(position.area_id) ?? []
      if (hasValidAreaRings(rings)) {
        const lastValid =
          lastValidDragRef.current ?? { x: position.x, y: position.y }
        const clamped = constrainMarkerDrag(position, rings, point, lastValid)
        if (!clamped) return
        onPositionChange(zoneId, clamped.x, clamped.y)
        lastValidDragRef.current = clamped
      } else {
        onPositionChange(zoneId, point.x, point.y)
      }
    }
  }

  const handleMarkerContextMenu = (
    event: React.MouseEvent | React.PointerEvent,
    zoneId: number,
  ) => {
    if (!editMode) return
    event.preventDefault()
    event.stopPropagation()
    clearLongPressTimer()
    longPressPendingRef.current = null
    openMarkerContextMenu(
      zoneId,
      "clientX" in event ? event.clientX : 0,
      "clientY" in event ? event.clientY : 0,
    )
  }

  const handleCanvasPointerDown = (event: React.PointerEvent) => {
    if (!editMode) return
    if (event.target === svgRef.current) {
      clearLongPressTimer()
      longPressPendingRef.current = null
      setSelectedZoneId(null)
      setContextMenu(null)
    }
  }

  const handleFitToView = useCallback(() => {
    userAdjustedZoomRef.current = false
    lastAutoFitKeyRef.current = null

    const applyFit = () => {
      const viewport = viewportRef.current
      if (!viewport || viewport.clientWidth <= 0 || viewport.clientHeight <= 0) {
        return false
      }
      fitToView()
      viewport.scrollLeft = 0
      viewport.scrollTop = 0
      return true
    }

    if (!applyFit()) {
      requestAnimationFrame(() => {
        if (!applyFit()) {
          requestAnimationFrame(applyFit)
        }
      })
    }
  }, [fitToView])

  const showCanvas = hasFloorPlan || positions.length > 0
  const showNoPlanMessage = !hasFloorPlan && !isLoadingPositions && positions.length === 0

  const renderResizeHandles = (position: FofpPosition) => {
    if (!editMode || selectedZoneId !== position.zone_id) return null

    const { halfX, halfY } = resolveMarkerHalfAxes(position, defaultMarkerSize)
    const hs = resizeHandleSize
    const edgeSpan = showTouchEditHints ? hs * 2.75 : hs * 2
    const corners: Array<{ handle: ResizeCorner; x: number; y: number }> = [
      { handle: "nw", x: position.x - halfX, y: position.y - halfY },
      { handle: "ne", x: position.x + halfX, y: position.y - halfY },
      { handle: "sw", x: position.x - halfX, y: position.y + halfY },
      { handle: "se", x: position.x + halfX, y: position.y + halfY },
    ]
    const edges: Array<{
      handle: ResizeEdge
      x: number
      y: number
      width: number
      height: number
      cursor: string
    }> = [
      {
        handle: "n",
        x: position.x - edgeSpan / 2,
        y: position.y - halfY - hs / 2,
        width: edgeSpan,
        height: hs,
        cursor: "ns-resize",
      },
      {
        handle: "s",
        x: position.x - edgeSpan / 2,
        y: position.y + halfY - hs / 2,
        width: edgeSpan,
        height: hs,
        cursor: "ns-resize",
      },
      {
        handle: "w",
        x: position.x - halfX - hs / 2,
        y: position.y - edgeSpan / 2,
        width: hs,
        height: edgeSpan,
        cursor: "ew-resize",
      },
      {
        handle: "e",
        x: position.x + halfX - hs / 2,
        y: position.y - edgeSpan / 2,
        width: hs,
        height: edgeSpan,
        cursor: "ew-resize",
      },
    ]

    const handleStroke = showTouchEditHints ? strokeWidth * 2 : strokeWidth

    return (
      <g
        className={
          showTouchEditHints
            ? "settings-fofp__resize-layer settings-fofp__resize-layer--touch"
            : "settings-fofp__resize-layer"
        }
      >
        <rect
          x={position.x - halfX}
          y={position.y - halfY}
          width={halfX * 2}
          height={halfY * 2}
          fill="none"
          stroke="#4fb0b0"
          strokeWidth={strokeWidth * 1.5}
          strokeDasharray={`${strokeWidth * 4} ${strokeWidth * 2}`}
          pointerEvents="none"
        />
        {edges.map((handle) => (
          <rect
            key={handle.handle}
            x={handle.x}
            y={handle.y}
            width={handle.width}
            height={handle.height}
            fill="#ffffff"
            stroke="#4fb0b0"
            strokeWidth={handleStroke}
            rx={showTouchEditHints ? hs * 0.15 : 0}
            className="settings-fofp__resize-handle"
            style={{ cursor: handle.cursor }}
            onPointerDown={(event) =>
              handleResizePointerDown(event, position.zone_id, handle.handle)
            }
          />
        ))}
        {corners.map((handle) => (
          <rect
            key={handle.handle}
            x={handle.x - hs / 2}
            y={handle.y - hs / 2}
            width={hs}
            height={hs}
            fill="#ffffff"
            stroke="#4fb0b0"
            strokeWidth={handleStroke}
            rx={showTouchEditHints ? hs * 0.2 : 0}
            className="settings-fofp__resize-handle"
            style={{
              cursor:
                handle.handle === "nw" || handle.handle === "se"
                  ? "nwse-resize"
                  : "nesw-resize",
            }}
            onPointerDown={(event) =>
              handleResizePointerDown(event, position.zone_id, handle.handle)
            }
          />
        ))}
      </g>
    )
  }

  return (
    <div className="settings-fofp__viewer">
      {editMode ? (
        <p className="settings-fofp__edit-hint">
          {showTouchEditHints
            ? "Tap and drag to move. Long-press for shapes. Drag the large white handles to resize."
            : "Left-click drag to move. Right-click for shapes. Drag corner or edge handles to resize."}
        </p>
      ) : null}

      <div className="floor-plan-map__zoom">
        <button
          type="button"
          className="floor-plan-map__zoom-btn"
          onClick={() => {
            userAdjustedZoomRef.current = true
            setUserZoom((value) => Math.min(value + ZOOM_STEP, MAX_USER_ZOOM))
          }}
          aria-label="Zoom in"
          disabled={!showCanvas}
        >
          <Plus size={16} strokeWidth={2} />
        </button>
        <button
          type="button"
          className="floor-plan-map__zoom-btn"
          onClick={() => {
            userAdjustedZoomRef.current = true
            setUserZoom((value) => Math.max(value - ZOOM_STEP, MIN_USER_ZOOM))
          }}
          aria-label="Zoom out"
          disabled={!showCanvas}
        >
          <Minus size={16} strokeWidth={2} />
        </button>
        <button
          type="button"
          className="floor-plan-map__zoom-btn"
          onClick={handleFitToView}
          aria-label="Fit floor plan to view"
          disabled={!showCanvas}
        >
          <Maximize2 size={15} strokeWidth={2} />
        </button>
      </div>

      <div ref={viewportRef} className="floor-plan-map__viewport settings-fofp__viewport">
        {isLoadingPositions ? (
          <p className="settings-fofp__loading-badge">Loading markers...</p>
        ) : null}

        {showNoPlanMessage ? (
          <p className="settings-floor__status settings-fofp__overlay-message">
            No floor plan file is assigned to this floor.
          </p>
        ) : null}

        {!showNoPlanMessage && positions.length === 0 && hasFloorPlan && !isLoadingPositions ? (
          <p className="settings-fofp__hint-badge">{emptyMessage}</p>
        ) : null}

        {showCanvas ? (
          <div
            className="settings-fofp__scroll-surface"
            style={{
              width: layoutWidth > 0 ? layoutWidth : "100%",
              height: layoutHeight > 0 ? layoutHeight : undefined,
            }}
          >
            <div
              className="settings-fofp__canvas"
              style={{
                width: layoutWidth > 0 ? layoutWidth : "100%",
                height: layoutHeight > 0 ? layoutHeight : undefined,
              }}
            >
              {isLoadingBackground ? (
                <div className="floor-plan-map__loading">Loading floor plan...</div>
              ) : backgroundError ? (
                <p className="settings-floor__status settings-fofp__overlay-message">
                  {backgroundError}
                </p>
              ) : (
                <svg
                  ref={svgRef}
                  className={`settings-fofp__svg${editMode && showTouchEditHints ? " settings-fofp__svg--touch-edit" : ""}`}
                  viewBox={viewBox}
                  preserveAspectRatio="xMidYMid meet"
                  role="img"
                  aria-label="FOFP floor layout"
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishPointer}
                  onPointerCancel={finishPointer}
                  onContextMenu={(event) => editMode && event.preventDefault()}
                >
                  {backgroundUrl ? (
                    <image
                      href={backgroundUrl}
                      x={effectiveBoundary.xLeft}
                      y={effectiveBoundary.yTop}
                      width={viewWidth}
                      height={viewHeight}
                      preserveAspectRatio="none"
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

                  {positions.map((position) => {
                    const shape = normalizeFofpShape(position.marker_shape, fallbackShape)
                    const { halfX, halfY } = resolveMarkerHalfAxes(position, defaultMarkerSize)
                    const label = position.zone_name?.trim() || `Zone ${position.zone_id}`
                    const hitRadius = markerHitRadius(halfX, halfY, shape)
                    const isSelected = selectedZoneId === position.zone_id

                    return (
                      <g
                        key={position.zone_id}
                        onContextMenu={(event) => handleMarkerContextMenu(event, position.zone_id)}
                      >
                        <g pointerEvents="none">
                          <FofpMarkerShape
                            cx={position.x}
                            cy={position.y}
                            halfX={halfX}
                            halfY={halfY}
                            shape={shape}
                            color={markerColor}
                            strokeWidth={strokeWidth}
                          />
                        </g>
                        {isSelected && editMode ? (
                          <circle
                            cx={position.x}
                            cy={position.y}
                            r={hitRadius + strokeWidth * 2}
                            fill="none"
                            stroke="#4fb0b0"
                            strokeWidth={strokeWidth}
                            pointerEvents="none"
                          />
                        ) : null}
                        <circle
                          cx={position.x}
                          cy={position.y}
                          r={Math.max(hitRadius, showTouchEditHints ? resizeHandleSize * 0.55 : handleSize)}
                          fill="transparent"
                          style={{ cursor: editMode ? "grab" : "default" }}
                          onPointerDown={(event) => handlePointerDown(event, position.zone_id)}
                          onContextMenu={(event) => handleMarkerContextMenu(event, position.zone_id)}
                        >
                          <title>{label}</title>
                        </circle>
                      </g>
                    )
                  })}

                  {selectedPosition && editMode ? renderResizeHandles(selectedPosition) : null}
                </svg>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {contextMenu ? (
        <FofpMarkerContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          markerColor={markerColor}
          currentShape={normalizeFofpShape(
            positions.find((item) => item.zone_id === contextMenu.zoneId)?.marker_shape,
            fallbackShape,
          )}
          onSelectShape={(shape: FofpShape) => {
            const current = positions.find((item) => item.zone_id === contextMenu.zoneId)
            if (!current) return
            const patch = withMarkerShape(current, shape)
            const rings = areaRingsById?.get(current.area_id) ?? []
            if (hasValidAreaRings(rings)) {
              const constrained = constrainMarkerPatch(
                current,
                rings,
                patch,
                defaultMarkerSize,
                defaultShape,
              )
              if (constrained) {
                onMarkerUpdate?.(contextMenu.zoneId, constrained)
              }
            } else {
              onMarkerUpdate?.(contextMenu.zoneId, patch)
            }
          }}
          onEnterResize={() => {
            setSelectedZoneId(contextMenu.zoneId)
          }}
          onClose={() => setContextMenu(null)}
        />
      ) : null}
    </div>
  )
}

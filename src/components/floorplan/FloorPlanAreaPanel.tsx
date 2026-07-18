import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Check, ChevronLeft, ChevronRight, Pencil, Settings, User, X } from "lucide-react"
import {
  activateAreaScene,
  buildZoneUpdatePayload,
  createInitialPanelStatus,
  fetchAreaPanelData,
  formatAreaCode,
  parseZoneKelvin,
  parseZoneLevel,
  setAreaZonesOnOff,
  updateAreaZones,
} from "../../api/areaControl"
import { renameArea } from "../../api/areaRename"
import {
  assignmentToSceneZoneDraft,
  editSceneConfiguration,
  fetchAreaOccupancySetting,
  fetchDeviceLockStatus,
  fetchSceneAssignments,
  toggleDeviceLock,
  updateAreaOccupancySetting,
} from "../../api/areaConfiguration"
import { usePermissions } from "../../contexts/AuthProfileContext"
import {
  findFofpZoneIndexInPanelList,
  isFofpZonePanelHighlighted,
  type FofpHighlight,
} from "../../lib/fofpZoneInteraction"
import {
  buildSidebarZonesToShow,
  getPageCount,
  getShadesFromZones,
  isShadeZone,
  paginateItems,
  ZONES_VISIBLE_PER_PAGE,
} from "../../lib/floorPlanSidebarZones"
import { isSuperadmin } from "../../lib/permissions"
import {
  canRenameArea,
  getRenameAreaId,
  validateAreaName,
} from "../../lib/areaRename"
import type { AreaFullStatus, ZoneDraft, ZoneOnOffAction } from "../../types/areaControl"
import type { OccupancyMode, SceneZoneDraft } from "../../types/areaConfiguration"
import type { FloorPlanArea } from "../../types/floorPlan"
import { FloorPlanAreaApplyConfirmDialog } from "./FloorPlanAreaApplyConfirmDialog"
import { FloorPlanAreaApplySuccessToast } from "./FloorPlanAreaApplySuccessToast"
import { FloorPlanAreaConfigurationConfirmDialog } from "./FloorPlanAreaConfigurationConfirmDialog"
import { FloorPlanAreaConfigurationDialog } from "./FloorPlanAreaConfigurationDialog"
import { FloorPlanAreaRenameDialog } from "./FloorPlanAreaRenameDialog"
import { FloorPlanIconTooltip } from "./FloorPlanIconTooltip"
import { FloorPlanShadesPanel } from "./FloorPlanShadesPanel"

const PANEL_POLL_MS = 15000
const SUCCESS_TOAST_MS = 5000

interface FloorPlanAreaPanelProps {
  area: FloorPlanArea
  floorId: number
  highlightedFofpZone?: FofpHighlight | null
  onClose: () => void
  onStatusChange?: () => void
  onAreaRenamed?: (areaId: number, newName: string) => void
}

function splitZonesFromApi(zones: AreaFullStatus["zones"]): {
  light: ZoneDraft[]
  shades: ZoneDraft[]
} {
  const allZones = zones ?? []
  const lightZones = buildSidebarZonesToShow(allZones.filter((zone) => !isShadeZone(zone)))
  const shadeZones = getShadesFromZones(allZones)
  return {
    light: zonesToDrafts(lightZones),
    shades: zonesToDrafts(shadeZones),
  }
}

function zonesToDrafts(zones: AreaFullStatus["zones"]): ZoneDraft[] {
  return zones.map((zone) => ({
    zoneId: zone.id,
    zoneType: zone.type,
    name: zone.name,
    level: parseZoneLevel(zone),
    fadeTime: "02",
    delayTime: "02",
    kelvin: parseZoneKelvin(zone),
  }))
}

function cloneDrafts(zones: ZoneDraft[]): ZoneDraft[] {
  return zones.map((zone) => ({ ...zone }))
}

function draftsEqual(left: ZoneDraft[], right: ZoneDraft[]): boolean {
  if (left.length !== right.length) return false

  const rightById = new Map(right.map((zone) => [zone.zoneId, zone]))
  return left.every((zone) => {
    const other = rightById.get(zone.zoneId)
    if (!other) return false
    return (
      zone.level === other.level &&
      zone.fadeTime === other.fadeTime &&
      zone.delayTime === other.delayTime &&
      zone.zoneType === other.zoneType &&
      zone.kelvin === other.kelvin
    )
  })
}

function getChangedDrafts(current: ZoneDraft[], baseline: ZoneDraft[]): ZoneDraft[] {
  const baselineById = new Map(baseline.map((zone) => [zone.zoneId, zone]))
  return current.filter((zone) => {
    const saved = baselineById.get(zone.zoneId)
    if (!saved) return true
    return (
      zone.level !== saved.level ||
      zone.fadeTime !== saved.fadeTime ||
      zone.delayTime !== saved.delayTime ||
      zone.kelvin !== saved.kelvin
    )
  })
}

function cloneSceneDrafts(zones: SceneZoneDraft[]): SceneZoneDraft[] {
  return zones.map((zone) => ({ ...zone }))
}

function sceneDraftsEqual(left: SceneZoneDraft[], right: SceneZoneDraft[]): boolean {
  if (left.length !== right.length) return false
  const rightByHref = new Map(right.map((zone) => [zone.assignmentHref, zone]))
  return left.every((zone) => {
    const other = rightByHref.get(zone.assignmentHref)
    if (!other) return false
    return (
      zone.level === other.level &&
      zone.fadeTime === other.fadeTime &&
      zone.delayTime === other.delayTime
    )
  })
}

function isLightOn(status: string | undefined): boolean {
  return (status ?? "").trim().toLowerCase() === "on"
}

function isOccupied(status: string | undefined): boolean {
  const value = (status ?? "").trim().toLowerCase()
  if (!value || value === "unknown") return false
  return value.includes("occupied") && !value.includes("unoccupied")
}

function formatOccupancyLabel(status: string | undefined): string {
  const value = (status ?? "").trim()
  if (!value || value.toLowerCase() === "unknown") return "UNKNOWN"
  if (isOccupied(value)) return "OCCUPIED"
  if (value.toLowerCase().includes("unoccupied") || value.toLowerCase() === "vacant") {
    return "UNOCCUPIED"
  }
  return value.toUpperCase()
}

function formatEnergyValue(value: number | string | undefined): string {
  if (value == null || value === "Unknown") return "—"
  if (typeof value === "number" && Number.isFinite(value)) return `${value.toFixed(1)} W`
  return String(value)
}

export function FloorPlanAreaPanel({
  area,
  floorId,
  highlightedFofpZone = null,
  onClose,
  onStatusChange,
  onAreaRenamed,
}: FloorPlanAreaPanelProps) {
  const { role } = usePermissions()
  const showTuningSettings = isSuperadmin(role)
  const showRenameArea = canRenameArea(role)
  const [detail, setDetail] = useState<AreaFullStatus>(() => createInitialPanelStatus(area))
  const [draftZones, setDraftZones] = useState<ZoneDraft[]>([])
  const [baselineZones, setBaselineZones] = useState<ZoneDraft[]>([])
  const [draftShades, setDraftShades] = useState<ZoneDraft[]>([])
  const [baselineShades, setBaselineShades] = useState<ZoneDraft[]>([])
  const [zonePage, setZonePage] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isApplying, setIsApplying] = useState(false)
  const [isApplyingShades, setIsApplyingShades] = useState(false)
  const [isTogglingPower, setIsTogglingPower] = useState(false)
  const [activatingSceneId, setActivatingSceneId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isShadeConfirmOpen, setIsShadeConfirmOpen] = useState(false)
  const [showSuccessToast, setShowSuccessToast] = useState(false)
  const [successToastVariant, setSuccessToastVariant] = useState<"control" | "configuration">(
    "control",
  )
  const [isConfigOpen, setIsConfigOpen] = useState(false)
  const [isRenameOpen, setIsRenameOpen] = useState(false)
  const [isRenaming, setIsRenaming] = useState(false)
  const [renameError, setRenameError] = useState<string | null>(null)
  const [isConfigConfirmOpen, setIsConfigConfirmOpen] = useState(false)
  const [isConfigLoading, setIsConfigLoading] = useState(false)
  const [isConfigSaving, setIsConfigSaving] = useState(false)
  const [isSceneLoading, setIsSceneLoading] = useState(false)
  const [configError, setConfigError] = useState<string | null>(null)
  const [configOccupancyMode, setConfigOccupancyMode] = useState<OccupancyMode>("Auto")
  const [baselineOccupancyMode, setBaselineOccupancyMode] = useState<OccupancyMode>("Auto")
  const [configDeviceUnlocked, setConfigDeviceUnlocked] = useState(true)
  const [baselineDeviceUnlocked, setBaselineDeviceUnlocked] = useState(true)
  const [deviceButtonId, setDeviceButtonId] = useState<number | null>(null)
  const [selectedConfigSceneId, setSelectedConfigSceneId] = useState<number | null>(null)
  const [configSceneZones, setConfigSceneZones] = useState<SceneZoneDraft[]>([])
  const [baselineConfigSceneZones, setBaselineConfigSceneZones] = useState<SceneZoneDraft[]>([])
  const hasLoadedRef = useRef(false)
  const areaRef = useRef(area)
  const draftZonesRef = useRef(draftZones)
  const baselineZonesRef = useRef(baselineZones)
  const draftShadesRef = useRef(draftShades)
  const baselineShadesRef = useRef(baselineShades)
  const zoneRowRefs = useRef<Map<number, HTMLDivElement>>(new Map())

  useEffect(() => {
    areaRef.current = area
  }, [area])

  useEffect(() => {
    draftZonesRef.current = draftZones
  }, [draftZones])

  useEffect(() => {
    baselineZonesRef.current = baselineZones
  }, [baselineZones])

  useEffect(() => {
    draftShadesRef.current = draftShades
  }, [draftShades])

  useEffect(() => {
    baselineShadesRef.current = baselineShades
  }, [baselineShades])

  const syncBaselineZones = useCallback((zones: ZoneDraft[]) => {
    const snapshot = cloneDrafts(zones)
    setBaselineZones(snapshot)
    return snapshot
  }, [])

  const syncBaselineShades = useCallback((shades: ZoneDraft[]) => {
    const snapshot = cloneDrafts(shades)
    setBaselineShades(snapshot)
    return snapshot
  }, [])

  const loadDetail = useCallback(
    async (options?: { silent?: boolean; syncZones?: boolean }) => {
      const currentArea = areaRef.current
      if (!options?.silent) {
        setIsLoading(true)
      }
      setError(null)
      try {
        const result = await fetchAreaPanelData(currentArea.id, floorId, currentArea)
        setDetail(result)
        if (options?.syncZones || !options?.silent) {
          const { light, shades } = splitZonesFromApi(result.zones)
          syncBaselineZones(light)
          setDraftZones(cloneDrafts(light))
          syncBaselineShades(shades)
          setDraftShades(cloneDrafts(shades))
        }
        hasLoadedRef.current = true
      } catch (loadError) {
        if (!hasLoadedRef.current) {
          setDetail(createInitialPanelStatus(currentArea))
          setBaselineZones([])
          setDraftZones([])
          setBaselineShades([])
          setDraftShades([])
        }
        hasLoadedRef.current = true
        setError(loadError instanceof Error ? loadError.message : "Failed to load area details")
      } finally {
        if (!options?.silent) {
          setIsLoading(false)
        }
      }
    },
    [floorId, syncBaselineShades, syncBaselineZones],
  )

  useEffect(() => {
    hasLoadedRef.current = false
    setBaselineZones([])
    setBaselineShades([])
    setZonePage(0)
    setIsConfirmOpen(false)
    setIsShadeConfirmOpen(false)
    setShowSuccessToast(false)
    setIsConfigOpen(false)
    setIsConfigConfirmOpen(false)
    setDetail(createInitialPanelStatus(area))
    void loadDetail()
  }, [area.id, floorId, loadDetail])

  useEffect(() => {
    const timer = window.setInterval(() => {
      loadDetail({ silent: true })
    }, PANEL_POLL_MS)
    return () => window.clearInterval(timer)
  }, [loadDetail])

  useEffect(() => {
    if (!showSuccessToast) return undefined
    const timer = window.setTimeout(() => setShowSuccessToast(false), SUCCESS_TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [showSuccessToast])

  const lightZonesInArea = useMemo(
    () => (detail.zones ?? []).filter((zone) => !isShadeZone(zone)),
    [detail.zones],
  )

  const totalZonePages = useMemo(
    () => getPageCount(draftZones.length, ZONES_VISIBLE_PER_PAGE),
    [draftZones.length],
  )

  const visibleZones = useMemo(
    () => paginateItems(draftZones, zonePage, ZONES_VISIBLE_PER_PAGE),
    [draftZones, zonePage],
  )

  const hasSidebarShades = draftShades.length > 0

  useEffect(() => {
    setZonePage(0)
  }, [area.id])

  useLayoutEffect(() => {
    if (!highlightedFofpZone) return
    if (Number(detail.area_id) !== Number(highlightedFofpZone.areaId)) return
    if (!hasLoadedRef.current || lightZonesInArea.length === 0) return

    const idx = findFofpZoneIndexInPanelList(lightZonesInArea, highlightedFofpZone)
    if (idx < 0) return

    const nextPage = Math.floor(idx / ZONES_VISIBLE_PER_PAGE)
    setZonePage((current) => (current === nextPage ? current : nextPage))
  }, [highlightedFofpZone, detail.area_id, lightZonesInArea, draftZones.length])

  useLayoutEffect(() => {
    if (!highlightedFofpZone) return
    if (Number(detail.area_id) !== Number(highlightedFofpZone.areaId)) return
    if (!hasLoadedRef.current) return

    const idx = findFofpZoneIndexInPanelList(lightZonesInArea, highlightedFofpZone)
    if (idx < 0) return

    const ordered = buildSidebarZonesToShow(lightZonesInArea)
    const targetId = ordered[idx]?.id
    if (targetId == null) return

    const frame = window.requestAnimationFrame(() => {
      zoneRowRefs.current.get(targetId)?.scrollIntoView({ block: "nearest", behavior: "smooth" })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [highlightedFofpZone, detail.area_id, lightZonesInArea, zonePage, visibleZones])

  const lightOn = useMemo(() => isLightOn(detail.light_status), [detail.light_status])
  const occupied = useMemo(() => isOccupied(detail.occupancy_status), [detail.occupancy_status])
  const displayAreaCode = formatAreaCode(detail.area_code || area.code)
  const hasZoneChanges = useMemo(
    () => !draftsEqual(draftZones, baselineZones),
    [draftZones, baselineZones],
  )

  const hasShadeChanges = useMemo(
    () => !draftsEqual(draftShades, baselineShades),
    [draftShades, baselineShades],
  )

  const maybeOpenConfirmDialog = useCallback(() => {
    window.setTimeout(() => {
      if (isLoading || isApplying || !hasLoadedRef.current) return
      if (draftZonesRef.current.length === 0) return
      if (!draftsEqual(draftZonesRef.current, baselineZonesRef.current)) {
        setIsConfirmOpen(true)
      }
    }, 0)
  }, [isApplying, isLoading])

  const maybeOpenShadeConfirmDialog = useCallback(() => {
    window.setTimeout(() => {
      if (isLoading || isApplyingShades || !hasLoadedRef.current) return
      if (draftShadesRef.current.length === 0) return
      if (!draftsEqual(draftShadesRef.current, baselineShadesRef.current)) {
        setIsShadeConfirmOpen(true)
      }
    }, 0)
  }, [isApplyingShades, isLoading])

  useEffect(() => {
    if (!hasZoneChanges) {
      setIsConfirmOpen(false)
    }
  }, [hasZoneChanges])

  useEffect(() => {
    if (!hasShadeChanges) {
      setIsShadeConfirmOpen(false)
    }
  }, [hasShadeChanges])

  const handlePowerToggle = async () => {
    if (isTogglingPower) return
    const nextAction: ZoneOnOffAction = lightOn ? "Off" : "On"
    setIsTogglingPower(true)
    setError(null)
    try {
      await setAreaZonesOnOff(area.id, nextAction)
      await loadDetail({ silent: true, syncZones: true })
      onStatusChange?.()
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "Failed to update area power")
    } finally {
      setIsTogglingPower(false)
    }
  }

  const handleSceneActivate = async (sceneId: number) => {
    if (activatingSceneId != null) return
    setActivatingSceneId(sceneId)
    setError(null)
    try {
      await activateAreaScene(area.id, sceneId)
      await loadDetail({ silent: true, syncZones: true })
      onStatusChange?.()
    } catch (sceneError) {
      setError(sceneError instanceof Error ? sceneError.message : "Failed to activate scene")
    } finally {
      setActivatingSceneId(null)
    }
  }

  const handleZoneLevelChange = (zoneId: number, level: number) => {
    setDraftZones((previous) =>
      previous.map((zone) =>
        zone.zoneId === zoneId ? { ...zone, level: Math.max(0, Math.min(100, level)) } : zone,
      ),
    )
  }

  const handleZoneLevelCommit = () => {
    maybeOpenConfirmDialog()
  }

  const handleZoneTimingChange = (
    zoneId: number,
    field: "fadeTime" | "delayTime",
    value: string,
  ) => {
    setDraftZones((previous) =>
      previous.map((zone) => (zone.zoneId === zoneId ? { ...zone, [field]: value } : zone)),
    )
  }

  const handleReset = () => {
    setDraftZones(cloneDrafts(baselineZones))
    setIsConfirmOpen(false)
    setError(null)
  }

  const handleShadeLevelChange = (zoneId: number, level: number) => {
    setDraftShades((previous) =>
      previous.map((shade) =>
        shade.zoneId === zoneId ? { ...shade, level: Math.max(0, Math.min(100, level)) } : shade,
      ),
    )
  }

  const handleShadeLevelCommit = () => {
    maybeOpenShadeConfirmDialog()
  }

  const handleShadePreset = (percent: number) => {
    setDraftShades((previous) =>
      previous.map((shade) => ({ ...shade, level: percent })),
    )
    maybeOpenShadeConfirmDialog()
  }

  const applyZoneChanges = useCallback(async (): Promise<boolean> => {
    if (isApplying || draftZones.length === 0 || !hasZoneChanges) return false

    const changedZones = getChangedDrafts(draftZones, baselineZones)
    if (changedZones.length === 0) return false

    setIsApplying(true)
    setError(null)
    try {
      const payload = buildZoneUpdatePayload(area.id, changedZones)
      await updateAreaZones(area.id, payload.zones)
      syncBaselineZones(draftZones)
      await loadDetail({ silent: true, syncZones: true })
      onStatusChange?.()
      return true
    } catch (applyError) {
      setError(applyError instanceof Error ? applyError.message : "Failed to apply zone changes")
      return false
    } finally {
      setIsApplying(false)
    }
  }, [
    area.id,
    baselineZones,
    draftZones,
    hasZoneChanges,
    isApplying,
    loadDetail,
    onStatusChange,
    syncBaselineZones,
  ])

  const applyShadeChanges = useCallback(async (): Promise<boolean> => {
    if (isApplyingShades || draftShades.length === 0 || !hasShadeChanges) return false

    const changedShades = getChangedDrafts(draftShades, baselineShades)
    if (changedShades.length === 0) return false

    setIsApplyingShades(true)
    setError(null)
    try {
      const payload = buildZoneUpdatePayload(area.id, changedShades)
      await updateAreaZones(area.id, payload.zones)
      syncBaselineShades(draftShades)
      await loadDetail({ silent: true, syncZones: true })
      onStatusChange?.()
      return true
    } catch (applyError) {
      setError(applyError instanceof Error ? applyError.message : "Failed to apply shade changes")
      return false
    } finally {
      setIsApplyingShades(false)
    }
  }, [
    area.id,
    baselineShades,
    draftShades,
    hasShadeChanges,
    isApplyingShades,
    loadDetail,
    onStatusChange,
    syncBaselineShades,
  ])

  const handleApply = async () => {
    const success = await applyZoneChanges()
    if (success) {
      setIsConfirmOpen(false)
      setSuccessToastVariant("control")
      setShowSuccessToast(true)
    }
  }

  const handleShadeApply = async () => {
    if (hasShadeChanges) {
      setIsShadeConfirmOpen(true)
      return
    }
    const success = await applyShadeChanges()
    if (success) {
      setIsShadeConfirmOpen(false)
      setSuccessToastVariant("control")
      setShowSuccessToast(true)
    }
  }

  const canConfirmApply = hasZoneChanges && draftZones.length > 0
  const canConfirmShadeApply = hasShadeChanges && draftShades.length > 0

  const handleConfirmApply = async () => {
    const success = await applyZoneChanges()
    if (success) {
      setIsConfirmOpen(false)
      setSuccessToastVariant("control")
      setShowSuccessToast(true)
    }
  }

  const handleConfirmShadeApply = async () => {
    const success = await applyShadeChanges()
    if (success) {
      setIsShadeConfirmOpen(false)
      setSuccessToastVariant("control")
      setShowSuccessToast(true)
    }
  }

  const loadConfiguration = useCallback(async () => {
    setIsConfigLoading(true)
    setConfigError(null)
    try {
      const [mode, lock] = await Promise.all([
        fetchAreaOccupancySetting(area.id),
        fetchDeviceLockStatus(area.id),
      ])
      setConfigOccupancyMode(mode)
      setBaselineOccupancyMode(mode)
      setConfigDeviceUnlocked(lock.unlocked)
      setBaselineDeviceUnlocked(lock.unlocked)
      setDeviceButtonId(lock.buttonId)
      setSelectedConfigSceneId(null)
      setConfigSceneZones([])
      setBaselineConfigSceneZones([])
    } catch (loadError) {
      setConfigError(
        loadError instanceof Error ? loadError.message : "Failed to load area configuration",
      )
    } finally {
      setIsConfigLoading(false)
    }
  }, [area.id])

  const handleOpenConfiguration = () => {
    setIsConfigOpen(true)
    loadConfiguration()
  }

  const handleOpenRename = () => {
    if (!showRenameArea) return
    setRenameError(null)
    setIsRenameOpen(true)
  }

  const getCurrentAreaDisplayName = () =>
    detail.area_name?.trim() || area.name?.trim() || ""

  const handleRenameSave = async (newName: string) => {
    const validationError = validateAreaName(newName)
    if (validationError) {
      setRenameError(validationError)
      return
    }

    const areaId = getRenameAreaId(detail, area) ?? area.id
    if (!Number.isFinite(areaId) || areaId < 1) {
      setRenameError("Unable to determine area.")
      return
    }

    setIsRenaming(true)
    setRenameError(null)
    try {
      const response = await renameArea(areaId, newName)
      const savedName = response.name || newName.trim()
      setDetail((previous) => ({ ...previous, area_name: savedName }))
      setIsRenameOpen(false)
      onAreaRenamed?.(response.area_id, savedName)
    } catch (saveError) {
      setRenameError(saveError instanceof Error ? saveError.message : "Failed to rename area")
    } finally {
      setIsRenaming(false)
    }
  }

  const handleConfigOccupancyChange = (mode: OccupancyMode) => {
    setConfigOccupancyMode(mode)
    if (mode !== "Auto") {
      setSelectedConfigSceneId(null)
      setConfigSceneZones([])
      setBaselineConfigSceneZones([])
    }
  }

  const handleConfigSceneChange = async (sceneId: number | null) => {
    setSelectedConfigSceneId(sceneId)
    if (!sceneId) {
      setConfigSceneZones([])
      setBaselineConfigSceneZones([])
      return
    }

    setIsSceneLoading(true)
    setConfigError(null)
    try {
      const assignments = await fetchSceneAssignments(area.id, sceneId)
      const drafts = assignments.map((assignment) => assignmentToSceneZoneDraft(assignment))
      const snapshot = cloneSceneDrafts(drafts)
      setConfigSceneZones(snapshot)
      setBaselineConfigSceneZones(cloneSceneDrafts(snapshot))
    } catch (loadError) {
      setConfigError(
        loadError instanceof Error ? loadError.message : "Failed to load scene configuration",
      )
      setConfigSceneZones([])
      setBaselineConfigSceneZones([])
    } finally {
      setIsSceneLoading(false)
    }
  }

  const handleConfigSceneZoneLevelChange = (assignmentHref: string, level: number) => {
    setConfigSceneZones((previous) =>
      previous.map((zone) =>
        zone.assignmentHref === assignmentHref
          ? { ...zone, level: Math.max(0, Math.min(100, level)) }
          : zone,
      ),
    )
  }

  const handleConfigSceneZoneTimingChange = (
    assignmentHref: string,
    field: "fadeTime" | "delayTime",
    value: string,
  ) => {
    setConfigSceneZones((previous) =>
      previous.map((zone) =>
        zone.assignmentHref === assignmentHref ? { ...zone, [field]: value } : zone,
      ),
    )
  }

  const handleConfigApplyClick = () => {
    setIsConfigConfirmOpen(true)
  }

  const handleConfigConfirm = async () => {
    setIsConfigSaving(true)
    setConfigError(null)
    try {
      if (configOccupancyMode !== baselineOccupancyMode) {
        await updateAreaOccupancySetting(area.id, configOccupancyMode)
      }

      if (deviceButtonId != null && configDeviceUnlocked !== baselineDeviceUnlocked) {
        await toggleDeviceLock(area.id, deviceButtonId)
      }

      if (
        configOccupancyMode === "Auto" &&
        selectedConfigSceneId != null &&
        !sceneDraftsEqual(configSceneZones, baselineConfigSceneZones)
      ) {
        await editSceneConfiguration(area.id, selectedConfigSceneId, configSceneZones)
      }

      setIsConfigConfirmOpen(false)
      setIsConfigOpen(false)
      setSuccessToastVariant("configuration")
      setShowSuccessToast(true)
      await loadDetail({ silent: true })
      onStatusChange?.()
    } catch (saveError) {
      setConfigError(
        saveError instanceof Error ? saveError.message : "Failed to apply area configuration",
      )
    } finally {
      setIsConfigSaving(false)
    }
  }

  return (
    <>
      <aside className="floor-plan-area-panel" aria-label={`Controls for ${detail.area_name}`}>
      <div className="floor-plan-area-panel__header">
        <div className="floor-plan-area-panel__header-main">
          <button
            type="button"
            className={`floor-plan-area-panel__power${lightOn ? " floor-plan-area-panel__power--on" : ""}`}
            onClick={handlePowerToggle}
            disabled={isLoading || isTogglingPower}
            aria-pressed={lightOn}
          >
            <span className="floor-plan-area-panel__power-track">
              <span className="floor-plan-area-panel__power-thumb" />
            </span>
            <span className="floor-plan-area-panel__power-label">{lightOn ? "ON" : "OFF"}</span>
          </button>
          <div className="floor-plan-area-panel__title-block">
            <div className="floor-plan-area-panel__title-row">
              <h2 className="floor-plan-area-panel__title">{detail.area_name}</h2>
              {showRenameArea ? (
                <FloorPlanIconTooltip label="Rename area">
                  <button
                    type="button"
                    className="floor-plan-area-panel__icon-btn floor-plan-area-panel__icon-btn--title"
                    aria-label="Rename area"
                    onClick={handleOpenRename}
                    disabled={isLoading || isApplying}
                  >
                    <Pencil size={15} strokeWidth={2} />
                  </button>
                </FloorPlanIconTooltip>
              ) : null}
            </div>
            {displayAreaCode ? (
              <p className="floor-plan-area-panel__code">{displayAreaCode}</p>
            ) : null}
          </div>
        </div>
        <div className="floor-plan-area-panel__header-actions">
          <FloorPlanIconTooltip label="Area Configuration">
            <button
              type="button"
              className="floor-plan-area-panel__icon-btn"
              aria-label="Area Configuration"
              onClick={handleOpenConfiguration}
              disabled={isLoading || isApplying}
            >
              <Settings size={16} strokeWidth={2} />
            </button>
          </FloorPlanIconTooltip>
          <button
            type="button"
            className="floor-plan-area-panel__icon-btn"
            onClick={onClose}
            aria-label="Close area panel"
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>
      </div>

      <div className="floor-plan-area-panel__body">
        {isLoading && !hasLoadedRef.current ? (
          <p className="floor-plan-area-panel__loading">Loading area controls...</p>
        ) : (
          <>
            {error ? <p className="floor-plan-area-panel__error">{error}</p> : null}

            <section className="floor-plan-area-panel__section">
              <h3 className="floor-plan-area-panel__section-title">SCENE</h3>
              <div className="floor-plan-area-panel__scene-grid">
                {detail.area_scenes.map((scene) => {
                  const isActive = detail.active_scene === scene.id
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      className="floor-plan-area-panel__scene-btn"
                      data-active={isActive}
                      disabled={activatingSceneId != null}
                      onClick={() => handleSceneActivate(scene.id)}
                    >
                      {scene.name.toUpperCase()}
                    </button>
                  )
                })}
                {detail.area_scenes.length === 0 ? (
                  <p className="floor-plan-area-panel__empty">No scenes available</p>
                ) : null}
              </div>
            </section>

            <section className="floor-plan-area-panel__section">
              <h3 className="floor-plan-area-panel__section-title">ZONES</h3>
              <div
                className="floor-plan-area-panel__zones-layout"
                data-paginated={totalZonePages > 1}
                data-has-shades={hasSidebarShades}
              >
                <div className="floor-plan-area-panel__zones">
                  {visibleZones.map((zone) => {
                    const isZoneHighlighted = isFofpZonePanelHighlighted(
                      { id: zone.zoneId, name: zone.name, type: zone.zoneType },
                      highlightedFofpZone,
                      lightZonesInArea,
                    )
                    return (
                    <div
                      key={zone.zoneId}
                      ref={(element) => {
                        if (element) {
                          zoneRowRefs.current.set(zone.zoneId, element)
                        } else {
                          zoneRowRefs.current.delete(zone.zoneId)
                        }
                      }}
                      className="floor-plan-area-panel__zone"
                      data-highlighted={isZoneHighlighted ? "true" : undefined}
                    >
                      <div className="floor-plan-area-panel__zone-head">
                        <span className="floor-plan-area-panel__zone-name">{zone.name}</span>
                        <span className="floor-plan-area-panel__zone-level">{zone.level}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={zone.level}
                        className="floor-plan-area-panel__slider"
                        onChange={(event) =>
                          handleZoneLevelChange(zone.zoneId, Number(event.target.value))
                        }
                        onPointerUp={handleZoneLevelCommit}
                        onPointerCancel={handleZoneLevelCommit}
                        onKeyUp={handleZoneLevelCommit}
                      />
                      <div className="floor-plan-area-panel__zone-meta">
                        <label className="floor-plan-area-panel__meta-field">
                          <span>FADE</span>
                          <input
                            type="text"
                            value={zone.fadeTime}
                            onChange={(event) =>
                              handleZoneTimingChange(zone.zoneId, "fadeTime", event.target.value)
                            }
                            onBlur={maybeOpenConfirmDialog}
                          />
                          <span className="floor-plan-area-panel__meta-suffix">s</span>
                        </label>
                        <label className="floor-plan-area-panel__meta-field">
                          <span>DELAY</span>
                          <input
                            type="text"
                            value={zone.delayTime}
                            onChange={(event) =>
                              handleZoneTimingChange(zone.zoneId, "delayTime", event.target.value)
                            }
                            onBlur={maybeOpenConfirmDialog}
                          />
                          <span className="floor-plan-area-panel__meta-suffix">s</span>
                        </label>
                      </div>
                    </div>
                    )
                  })}
                  {draftZones.length === 0 ? (
                    <p className="floor-plan-area-panel__empty">No zones available</p>
                  ) : null}
                </div>

                {totalZonePages > 1 ? (
                  <div className="floor-plan-area-panel__zones-nav">
                    {zonePage > 0 ? (
                      <button
                        type="button"
                        className="floor-plan-area-panel__zones-nav-btn"
                        onClick={() => setZonePage((page) => page - 1)}
                        aria-label="Previous zones"
                        disabled={isLoading || isApplying}
                      >
                        <ChevronLeft size={16} strokeWidth={2} />
                      </button>
                    ) : null}
                    {zonePage < totalZonePages - 1 ? (
                      <button
                        type="button"
                        className="floor-plan-area-panel__zones-nav-btn"
                        onClick={() => setZonePage((page) => page + 1)}
                        aria-label="Next zones"
                        disabled={isLoading || isApplying}
                      >
                        <ChevronRight size={16} strokeWidth={2} />
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </section>

            {hasSidebarShades ? (
              <FloorPlanShadesPanel
                shades={draftShades}
                isApplying={isApplyingShades}
                hasChanges={hasShadeChanges}
                disabled={isLoading}
                onLevelChange={handleShadeLevelChange}
                onLevelCommit={handleShadeLevelCommit}
                onPreset={handleShadePreset}
                onApply={handleShadeApply}
              />
            ) : null}

            <section className="floor-plan-area-panel__section floor-plan-area-panel__section--inline">
              <h3 className="floor-plan-area-panel__section-title">OCCUPANCY</h3>
              <div className="floor-plan-area-panel__occupancy" data-occupied={occupied}>
                <User size={14} strokeWidth={2} />
                <span>{formatOccupancyLabel(detail.occupancy_status)}</span>
              </div>
            </section>

            <section className="floor-plan-area-panel__section">
              <h3 className="floor-plan-area-panel__section-title">ENERGY &amp; SAVINGS</h3>
              <div className="floor-plan-area-panel__energy">
                <div className="floor-plan-area-panel__energy-col">
                  <span className="floor-plan-area-panel__energy-label">Consumption</span>
                  <strong>{formatEnergyValue(detail.consumption)}</strong>
                </div>
                <div className="floor-plan-area-panel__energy-col">
                  <span className="floor-plan-area-panel__energy-label">Savings</span>
                  <strong>{formatEnergyValue(detail.savings)}</strong>
                </div>
              </div>
            </section>
          </>
        )}
      </div>

      <div className="floor-plan-area-panel__footer">
        <button
          type="button"
          className="floor-plan-area-panel__reset"
          onClick={handleReset}
          disabled={isLoading || isApplying || !hasZoneChanges}
        >
          Reset
        </button>
        <button
          type="button"
          className="floor-plan-area-panel__apply"
          onClick={handleApply}
          disabled={isLoading || isApplying || draftZones.length === 0 || !hasZoneChanges}
        >
          <Check size={16} strokeWidth={2.5} />
          {isApplying ? "Applying..." : "Apply"}
        </button>
      </div>
    </aside>

      <FloorPlanAreaApplyConfirmDialog
        open={isConfirmOpen}
        isSubmitting={isApplying}
        canConfirm={canConfirmApply}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmApply}
      />

      <FloorPlanAreaApplyConfirmDialog
        open={isShadeConfirmOpen}
        isSubmitting={isApplyingShades}
        canConfirm={canConfirmShadeApply}
        onClose={() => setIsShadeConfirmOpen(false)}
        onConfirm={handleConfirmShadeApply}
      />

      <FloorPlanAreaApplySuccessToast
        open={showSuccessToast}
        variant={successToastVariant}
        onClose={() => setShowSuccessToast(false)}
      />

      <FloorPlanAreaConfigurationDialog
        open={isConfigOpen}
        areaId={area.id}
        showTuningSettings={showTuningSettings}
        isLoading={isConfigLoading}
        isSaving={isConfigSaving}
        error={configError}
        occupancyMode={configOccupancyMode}
        deviceUnlocked={configDeviceUnlocked}
        hasDeviceLock={deviceButtonId != null}
        selectedSceneId={selectedConfigSceneId}
        scenes={detail.area_scenes}
        sceneZones={configSceneZones}
        isSceneLoading={isSceneLoading}
        onClose={() => {
          if (!isConfigSaving) setIsConfigOpen(false)
        }}
        onOccupancyModeChange={handleConfigOccupancyChange}
        onDeviceUnlockedChange={setConfigDeviceUnlocked}
        onSceneChange={handleConfigSceneChange}
        onSceneZoneLevelChange={handleConfigSceneZoneLevelChange}
        onSceneZoneTimingChange={handleConfigSceneZoneTimingChange}
        onApply={handleConfigApplyClick}
      />

      <FloorPlanAreaConfigurationConfirmDialog
        open={isConfigConfirmOpen}
        isSubmitting={isConfigSaving}
        onClose={() => {
          if (!isConfigSaving) setIsConfigConfirmOpen(false)
        }}
        onConfirm={handleConfigConfirm}
      />

      <FloorPlanAreaRenameDialog
        open={isRenameOpen}
        areaName={getCurrentAreaDisplayName()}
        isSubmitting={isRenaming}
        error={renameError}
        onClose={() => {
          if (!isRenaming) setIsRenameOpen(false)
        }}
        onSave={handleRenameSave}
      />
    </>
  )
}

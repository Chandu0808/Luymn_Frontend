import { useEffect, useMemo, useState } from "react"
import { Check } from "lucide-react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { RequirePermission } from "../components/auth/RequirePermission"
import { usePermissions } from "../contexts/AuthProfileContext"
import { fetchFloorOptions } from "../api/floors"
import { SelectFloorDialog } from "../components/floorplan/SelectFloorDialog"
import { createSchedule, fetchScheduleDetails, fetchScheduleGroups } from "../api/schedules"
import { AddCommonActionModal } from "../components/schedules/create/AddCommonActionModal"
import { AddScheduleActionModal } from "../components/schedules/create/AddScheduleActionModal"
import { CreateScheduleGroupModal } from "../components/schedules/create/CreateScheduleGroupModal"
import { ScheduleDetailsCard } from "../components/schedules/create/ScheduleDetailsCard"
import { ScheduleWhereWhatCard } from "../components/schedules/create/ScheduleWhereWhatCard"
import { applyCommonActionToLocations, buildScheduleCreatePayload } from "../lib/scheduleCreate"
import {
  buildCopyScheduleName,
  mapScheduleDetailsToForm,
  parseInternalScheduleId,
} from "../lib/scheduleEdit"
import type { FloorAreaOption, FloorOption } from "../types/floor"
import type {
  ScheduleFormAction,
  ScheduleFormLocation,
  ScheduleGroupOption,
} from "../types/scheduleCreate"

function parseDateInput(value: string): Date | null {
  if (!value) return null
  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day)
}

export function CreateSchedulePage() {
  const navigate = useNavigate()
  const { canEditSchedule } = usePermissions()
  const [searchParams] = useSearchParams()
  const copyFromId = parseInternalScheduleId(searchParams.get("copyFrom"))
  const isCopyMode = copyFromId != null

  const [name, setName] = useState("")
  const [groups, setGroups] = useState<ScheduleGroupOption[]>([])
  const [groupId, setGroupId] = useState<number | null>(null)
  const [newGroupName, setNewGroupName] = useState<string | null>(null)
  const [runOnMode, setRunOnMode] = useState<"weekly" | "fixed">("weekly")
  const [weeklyDays, setWeeklyDays] = useState([
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ])
  const [specificDates, setSpecificDates] = useState<string[]>([])
  const [hour, setHour] = useState("18")
  const [minute, setMinute] = useState("30")
  const [keepUntil, setKeepUntil] = useState<"forever" | "custom">("forever")
  const [beginDate, setBeginDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [locations, setLocations] = useState<ScheduleFormLocation[]>([])
  const [isFloorDialogOpen, setIsFloorDialogOpen] = useState(false)
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false)
  const [isCommonActionModalOpen, setIsCommonActionModalOpen] = useState(false)
  const [actionLocationId, setActionLocationId] = useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isLoadingCopy, setIsLoadingCopy] = useState(isCopyMode)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchScheduleGroups()
      .then(setGroups)
      .catch(() => setGroups([]))
  }, [])

  useEffect(() => {
    if (!copyFromId) return undefined

    let cancelled = false

    async function loadCopySource() {
      setIsLoadingCopy(true)
      setCopyError(null)
      try {
        const [details, floors] = await Promise.all([
          fetchScheduleDetails(copyFromId as number),
          fetchFloorOptions(),
        ])

        if (cancelled) return

        const formState = mapScheduleDetailsToForm(details, floors)
        if (!formState) {
          setCopyError("Unable to load schedule to copy.")
          return
        }

        setName(buildCopyScheduleName(formState.name))
        setGroupId(formState.groupId)
        setRunOnMode(formState.runOnMode)
        setWeeklyDays(formState.weeklyDays)
        setSpecificDates(formState.specificDates)
        setHour(formState.hour)
        setMinute(formState.minute)
        setKeepUntil(formState.keepUntil)
        setBeginDate(formState.beginDate)
        setEndDate(formState.endDate)
        setLocations(formState.locations)
      } catch (loadErr) {
        if (!cancelled) {
          setCopyError(loadErr instanceof Error ? loadErr.message : "Failed to load schedule to copy")
        }
      } finally {
        if (!cancelled) setIsLoadingCopy(false)
      }
    }

    loadCopySource()
    return () => {
      cancelled = true
    }
  }, [copyFromId])

  const groupOptions = useMemo(() => {
    if (!newGroupName) return groups
    if (groups.some((group) => group.name === newGroupName)) return groups
    return [...groups, { id: -1, name: newGroupName }]
  }, [groups, newGroupName])

  const selectedGroupId = newGroupName ? -1 : groupId
  const actionLocation = locations.find((location) => location.areaId === actionLocationId) ?? null

  const canSave = useMemo(() => {
    const parsedHour = Number(hour)
    const parsedMinute = Number(minute)
    const hasValidRunOn =
      runOnMode === "weekly"
        ? weeklyDays.some(Boolean)
        : specificDates.length > 0 && beginDate.length > 0 && endDate.length > 0
    const hasValidSpan =
      runOnMode === "fixed" || keepUntil === "forever" || (beginDate.length > 0 && endDate.length > 0)

    return (
      !isLoadingCopy &&
      name.trim().length > 0 &&
      Number.isFinite(parsedHour) &&
      parsedHour >= 0 &&
      parsedHour <= 23 &&
      Number.isFinite(parsedMinute) &&
      parsedMinute >= 0 &&
      parsedMinute <= 59 &&
      hasValidRunOn &&
      hasValidSpan &&
      locations.length > 0 &&
      locations.every((location) => location.actions.length > 0)
    )
  }, [beginDate, endDate, hour, isLoadingCopy, keepUntil, minute, locations, name, runOnMode, specificDates, weeklyDays])

  const handleCancel = () => {
    navigate("/schedules")
  }

  const handleWeeklyDayToggle = (index: number) => {
    setWeeklyDays((previous) => previous.map((active, dayIndex) => (dayIndex === index ? !active : active)))
  }

  const handleLocationsAdded = (floor: FloorOption, areas: FloorAreaOption[]) => {
    setLocations((previous) => {
      const next = [...previous]
      for (const area of areas) {
        if (next.some((location) => location.areaId === area.id)) continue
        next.push({
          areaId: area.id,
          areaName: area.name,
          floorId: floor.id,
          floorName: floor.name,
          actions: [],
        })
      }
      return next.sort((left, right) =>
        `${left.floorName} ${left.areaName}`.localeCompare(`${right.floorName} ${right.areaName}`),
      )
    })
    setIsFloorDialogOpen(false)
  }

  const handleRemoveLocation = (areaId: number) => {
    setLocations((previous) => previous.filter((location) => location.areaId !== areaId))
  }

  const handleAddAction = (action: ScheduleFormAction) => {
    if (actionLocationId == null) return
    setLocations((previous) =>
      previous.map((location) =>
        location.areaId === actionLocationId
          ? { ...location, actions: [...location.actions, action] }
          : location,
      ),
    )
    setActionLocationId(null)
  }

  const handleApplyCommonAction = async (action: Omit<ScheduleFormAction, "id">) => {
    const updated = await applyCommonActionToLocations(locations, action)
    setLocations(updated)
  }

  const handleRemoveAction = (areaId: number, actionId: string) => {
    setLocations((previous) =>
      previous.map((location) =>
        location.areaId === areaId
          ? {
              ...location,
              actions: location.actions.filter((action) => action.id !== actionId),
            }
          : location,
      ),
    )
  }

  const handleCreateGroup = (groupName: string) => {
    setNewGroupName(groupName)
    setGroupId(null)
    setIsGroupModalOpen(false)
  }

  const handleSave = async () => {
    if (!canSave) return

    setIsSaving(true)
    setError(null)

    try {
      const payload = buildScheduleCreatePayload({
        name,
        groupId: newGroupName ? null : groupId,
        newGroupName,
        runOnMode,
        weeklyDays,
        specificDates: specificDates
          .map(parseDateInput)
          .filter((date): date is Date => date !== null),
        hour: Number(hour),
        minute: Number(minute),
        keepUntil,
        beginDate: parseDateInput(beginDate),
        endDate: parseDateInput(endDate),
        locations,
      })

      await createSchedule(payload as unknown as Record<string, unknown>)
      navigate("/schedules", { state: { scheduleSaved: true } })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to create schedule")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <RequirePermission allowed={canEditSchedule} redirectTo="/schedules">
      <>
      <div className="create-area-group create-schedule">
        <nav className="create-area-group__breadcrumb" aria-label="Breadcrumb">
          <Link to="/schedules" className="create-area-group__breadcrumb-link">
            Schedules
          </Link>
          <span className="create-area-group__breadcrumb-sep">/</span>
          <span className="create-area-group__breadcrumb-current">
            {isCopyMode ? "Copy event" : "New Event"}
          </span>
        </nav>

        <div className="create-area-group__title-row">
          <div className="create-area-group__intro">
            <h1 className="create-area-group__title">
              {isCopyMode ? (
                <>
                  Copy <span className="create-area-group__title-accent">schedule</span>
                </>
              ) : (
                <>
                  New <span className="create-area-group__title-accent">schedule</span>
                </>
              )}
            </h1>
            <p className="create-area-group__subtitle">
              Configure when, where, and what — Lumyn handles the rest.
            </p>
          </div>

          <div className="create-area-group__actions">
            <button type="button" className="create-area-group__cancel" onClick={handleCancel}>
              Cancel
            </button>
            <button
              type="button"
              className="create-area-group__save"
              disabled={!canSave || isSaving}
              onClick={handleSave}
            >
              <Check size={16} strokeWidth={2.5} />
              {isSaving ? "Saving..." : "Save Schedule"}
            </button>
          </div>
        </div>

        {copyError ? <p className="create-schedule__error">{copyError}</p> : null}
        {error ? <p className="create-schedule__error">{error}</p> : null}
        {isLoadingCopy ? <p className="schedules-panel__empty">Loading schedule to copy...</p> : null}

        {!isLoadingCopy && !copyError ? (
          <div className="create-area-group__grid">
          <ScheduleDetailsCard
            name={name}
            onNameChange={setName}
            groups={groupOptions}
            groupId={selectedGroupId}
            onGroupIdChange={(value) => {
              if (value === -1) return
              setGroupId(value)
              setNewGroupName(null)
            }}
            onCreateGroupClick={() => setIsGroupModalOpen(true)}
            runOnMode={runOnMode}
            onRunOnModeChange={setRunOnMode}
            weeklyDays={weeklyDays}
            onWeeklyDayToggle={handleWeeklyDayToggle}
            specificDates={specificDates}
            onAddSpecificDate={(value) =>
              setSpecificDates((previous) =>
                previous.includes(value) ? previous : [...previous, value],
              )
            }
            onRemoveSpecificDate={(value) =>
              setSpecificDates((previous) => previous.filter((date) => date !== value))
            }
            hour={hour}
            minute={minute}
            onHourChange={setHour}
            onMinuteChange={setMinute}
            keepUntil={keepUntil}
            onKeepUntilChange={setKeepUntil}
            beginDate={beginDate}
            endDate={endDate}
            onBeginDateChange={setBeginDate}
            onEndDateChange={setEndDate}
          />

          <ScheduleWhereWhatCard
            locations={locations}
            onAddLocation={() => setIsFloorDialogOpen(true)}
            onAddCommonAction={() => setIsCommonActionModalOpen(true)}
            onAddAction={setActionLocationId}
            onRemoveLocation={handleRemoveLocation}
            onRemoveAction={handleRemoveAction}
          />
          </div>
        ) : null}
      </div>

      <SelectFloorDialog
        open={isFloorDialogOpen}
        onClose={() => setIsFloorDialogOpen(false)}
        onAdd={handleLocationsAdded}
      />

      <CreateScheduleGroupModal
        open={isGroupModalOpen}
        onClose={() => setIsGroupModalOpen(false)}
        onCreate={handleCreateGroup}
      />

      <AddCommonActionModal
        open={isCommonActionModalOpen}
        locations={locations}
        onClose={() => setIsCommonActionModalOpen(false)}
        onApply={handleApplyCommonAction}
      />

      <AddScheduleActionModal
        open={actionLocationId != null}
        location={actionLocation}
        onClose={() => setActionLocationId(null)}
        onAdd={handleAddAction}
      />
      </>
    </RequirePermission>
  )
}

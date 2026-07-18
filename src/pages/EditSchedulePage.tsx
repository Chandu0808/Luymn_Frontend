import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { RequirePermission } from "../components/auth/RequirePermission"
import { usePermissions } from "../contexts/AuthProfileContext"
import { fetchFloorOptions } from "../api/floors"
import {
  disableInternalSchedule,
  enableInternalSchedule,
  fetchScheduleDetails,
  fetchScheduleGroups,
  triggerInternalSchedule,
  updateSchedule,
} from "../api/schedules"
import { SelectFloorDialog } from "../components/floorplan/SelectFloorDialog"
import { AddCommonActionModal } from "../components/schedules/create/AddCommonActionModal"
import { AddScheduleActionModal } from "../components/schedules/create/AddScheduleActionModal"
import { CreateScheduleGroupModal } from "../components/schedules/create/CreateScheduleGroupModal"
import { ScheduleDetailsCard } from "../components/schedules/create/ScheduleDetailsCard"
import { ScheduleWhereWhatCard } from "../components/schedules/create/ScheduleWhereWhatCard"
import { EditScheduleHeader } from "../components/schedules/edit/EditScheduleHeader"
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

export function EditSchedulePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { canEditSchedule } = usePermissions()
  const { scheduleId: scheduleIdParam } = useParams<{ scheduleId: string }>()
  const scheduleId = parseInternalScheduleId(scheduleIdParam)
  const isCopyMode = searchParams.get("copy") === "1"

  const [name, setName] = useState("")
  const [groups, setGroups] = useState<ScheduleGroupOption[]>([])
  const [groupId, setGroupId] = useState<number | null>(null)
  const [newGroupName, setNewGroupName] = useState<string | null>(null)
  const [runOnMode, setRunOnMode] = useState<"weekly" | "fixed">("weekly")
  const [weeklyDays, setWeeklyDays] = useState<boolean[]>([
    false,
    true,
    true,
    true,
    true,
    true,
    false,
  ])
  const [specificDates, setSpecificDates] = useState<string[]>([])
  const [hour, setHour] = useState("18")
  const [minute, setMinute] = useState("30")
  const [keepUntil, setKeepUntil] = useState<"forever" | "custom">("forever")
  const [beginDate, setBeginDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [locations, setLocations] = useState<ScheduleFormLocation[]>([])
  const [isActive, setIsActive] = useState(true)
  const [initialIsActive, setInitialIsActive] = useState(true)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isFloorDialogOpen, setIsFloorDialogOpen] = useState(false)
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false)
  const [isCommonActionModalOpen, setIsCommonActionModalOpen] = useState(false)
  const [actionLocationId, setActionLocationId] = useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isTriggering, setIsTriggering] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!scheduleId) {
      setLoadError("Invalid schedule.")
      setIsLoading(false)
      return
    }

    let cancelled = false

    async function load() {
      setIsLoading(true)
      setLoadError(null)
      try {
        const [details, groupList, floors] = await Promise.all([
          fetchScheduleDetails(scheduleId as number),
          fetchScheduleGroups(),
          fetchFloorOptions(),
        ])

        if (cancelled) return

        setGroups(groupList)
        const formState = mapScheduleDetailsToForm(details, floors)
        if (!formState) {
          setLoadError("Unable to load schedule details.")
          return
        }

        setName(isCopyMode ? buildCopyScheduleName(formState.name) : formState.name)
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
        setIsActive(formState.isActive)
        setInitialIsActive(formState.isActive)
      } catch (loadErr) {
        if (!cancelled) {
          setLoadError(loadErr instanceof Error ? loadErr.message : "Failed to load schedule")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [scheduleId, isCopyMode])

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
      !isLoading &&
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
  }, [
    beginDate,
    endDate,
    hour,
    isLoading,
    keepUntil,
    minute,
    locations,
    name,
    runOnMode,
    specificDates,
    weeklyDays,
  ])

  const handleCancel = () => {
    navigate("/schedules")
  }

  const handleWeeklyDayToggle = (index: number) => {
    setWeeklyDays((previous) =>
      previous.map((active, dayIndex) => (dayIndex === index ? !active : active)),
    )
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

  const handleTriggerNow = async () => {
    if (!scheduleId) return
    setIsTriggering(true)
    setError(null)
    try {
      await triggerInternalSchedule(scheduleId)
    } catch (triggerError) {
      setError(triggerError instanceof Error ? triggerError.message : "Failed to trigger schedule")
    } finally {
      setIsTriggering(false)
    }
  }

  const handleSave = async () => {
    if (!scheduleId || !canSave) return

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
        isActive,
      })

      await updateSchedule(scheduleId, payload as unknown as Record<string, unknown>)

      if (isActive !== initialIsActive) {
        if (isActive) {
          await enableInternalSchedule(scheduleId)
        } else {
          await disableInternalSchedule(scheduleId)
        }
      }

      navigate("/schedules", { state: { scheduleSaved: true } })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to save schedule")
    } finally {
      setIsSaving(false)
    }
  }

  if (!scheduleId) {
    return <p className="create-schedule__error">Invalid schedule.</p>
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
            {isCopyMode ? "Copy event" : "Edit event"}
          </span>
        </nav>

        <EditScheduleHeader
          isCopyMode={isCopyMode}
          isActive={isActive}
          onStatusChange={setIsActive}
          onTriggerNow={handleTriggerNow}
          onCancel={handleCancel}
          onSave={handleSave}
          canSave={canSave}
          isSaving={isSaving}
          isTriggering={isTriggering}
        />

        {loadError ? <p className="create-schedule__error">{loadError}</p> : null}
        {error ? <p className="create-schedule__error">{error}</p> : null}
        {isLoading ? <p className="schedules-panel__empty">Loading schedule...</p> : null}

        {!isLoading && !loadError ? (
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

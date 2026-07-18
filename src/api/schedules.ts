import type {
  ScheduleActionCategory,
  ScheduleApiItem,
  ScheduleItem,
  ScheduleListItem,
  SchedulesListResponse,
  ScheduleTimeOfDay,
} from "../types/schedule"
import { getScheduleTimePeriod } from "../lib/scheduleFilters"
import {
  deriveLocationFromDetailsAreas,
  mapApiActionToDisplayMeta,
} from "../lib/scheduleEdit"
import { getStoredToken } from "../lib/authSession"
import { authGet, authPost, authPut } from "./client"
import { fetchDashboardHomeCached } from "./dashboard"
import { getApiBaseUrl } from "./config"
const DAY_NAME_TO_WEEKDAY: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
}

type UpcomingSchedule = ScheduleItem & {
  sortTime: number
}

function assertScheduleMutationSuccess(
  response: { status?: string; message?: string } | undefined,
  fallbackMessage: string,
): void {
  const status = response?.status?.toLowerCase()
  if (status === "failed" || status === "error") {
    throw new Error(response?.message ?? fallbackMessage)
  }
}

function resolveScheduleTimeOfDay(
  schedule: ScheduleApiItem,
): { hour: number; minute: number; second: number } | null {
  const parsed = parseTimeOfDay(schedule.time_of_day)
  if (parsed) return parsed

  if (schedule.event_type === "Astronomic") {
    return { hour: 6, minute: 0, second: 0 }
  }

  return null
}

function formatAstronomicTimeLabel(astronomicType?: string): string {
  if (!astronomicType) return "Astro"
  return astronomicType.replace(/([a-z])([A-Z])/g, "$1 $2")
}

function parseTimeOfDay(timeDict?: ScheduleTimeOfDay | null): {
  hour: number
  minute: number
  second: number
} | null {
  if (!timeDict || typeof timeDict !== "object") return null

  const hour = timeDict.hour ?? timeDict.Hour
  const minute = timeDict.minute ?? timeDict.Minute
  const second = timeDict.second ?? timeDict.Second ?? 0

  if (hour === undefined || minute === undefined) return null

  try {
    return {
      hour: Number(hour),
      minute: Number(minute),
      second: Number(second),
    }
  } catch {
    return null
  }
}

function getIstNowParts(): {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  weekday: number
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(new Date())

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  }

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
    weekday: weekdayMap[values.weekday] ?? 0,
  }
}

function addDaysToIstDate(year: number, month: number, day: number, days: number) {
  const base = createIstDate(year, month, day, 12, 0, 0)
  const shifted = new Date(base.getTime() + days * 24 * 60 * 60 * 1000)
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(shifted)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  }

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    weekday: weekdayMap[values.weekday] ?? 0,
  }
}

function createIstDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second = 0,
): Date {
  return new Date(
    `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}+05:30`,
  )
}

function formatScheduleTimeLabel(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
}

function getActiveDaysArray(days?: Record<string, boolean>): boolean[] {
  const dayOrder = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ]
  return dayOrder.map((day) => days?.[day] === true)
}

function deriveActionMeta(schedule: ScheduleApiItem): {
  label: string
  category: ScheduleActionCategory
} {
  if (schedule.event_type === "Astronomic") {
    return {
      label: `Occupancy: ${schedule.astronomic_type || "Auto"}`,
      category: "occupancy",
    }
  }

  const name = (schedule.name || "").toLowerCase()
  if (name.includes("scene")) {
    return { label: "Scene: Scene 001", category: "scene" }
  }
  if (name.includes("zone") || name.includes("load")) {
    return { label: "Zone: Dimmed", category: "zone" }
  }
  if (name.includes("occupancy")) {
    return { label: "Occupancy: Auto", category: "occupancy" }
  }
  if (name.includes("light") || name.includes("illumination") || name.includes("dim")) {
    return { label: "Lights: ON", category: "light" }
  }

  if (schedule.group_name) {
    return { label: schedule.group_name, category: "other" }
  }

  return { label: "Scheduled automation", category: "other" }
}

function deriveLocation(schedule: ScheduleApiItem): {
  primary: string
  secondary: string
} {
  if (schedule.group_name) {
    return {
      primary: schedule.group_name,
      secondary: "Scheduled areas",
    }
  }

  return {
    primary: "Building",
    secondary: "All configured areas",
  }
}

function mapScheduleListItem(
  schedule: ScheduleApiItem,
  index: number,
  sourceType: "internal" | "preconfigured",
): ScheduleListItem | null {
  const timeOfDay = resolveScheduleTimeOfDay(schedule)
  if (!timeOfDay) return null

  const action = deriveActionMeta(schedule)
  const location = deriveLocation(schedule)
  const isEnabled = schedule.EnableState === "Enabled"
  const nextRun = isEnabled ? getNextRunDate(schedule, timeOfDay) : null
  const isAstronomic = schedule.event_type === "Astronomic" && !parseTimeOfDay(schedule.time_of_day)

  return {
    id: buildScheduleId(schedule, index),
    sourceType,
    internalScheduleId: sourceType === "internal" ? schedule.id : undefined,
    preconfiguredHrefId:
      sourceType === "preconfigured" ? schedule.href?.split("/").pop() : undefined,
    preconfiguredTimeclockId:
      sourceType === "preconfigured" && schedule.timeclock_id != null
        ? String(schedule.timeclock_id)
        : undefined,
    title: schedule.name?.trim() || "Schedule",
    actionLabel: action.label,
    actionCategory: action.category,
    timeLabel: isAstronomic
      ? formatAstronomicTimeLabel(schedule.astronomic_type)
      : formatScheduleTimeLabel(timeOfDay.hour, timeOfDay.minute),
    hour: timeOfDay.hour,
    minute: timeOfDay.minute,
    days: getActiveDaysArray(schedule.days),
    locationPrimary: location.primary,
    locationSecondary: location.secondary,
    status: isEnabled ? "active" : "paused",
    timePeriod: getScheduleTimePeriod(timeOfDay.hour),
    nextRunTimestamp: nextRun?.getTime() ?? null,
  }
}

export function mapSchedulesPageList(response: SchedulesListResponse): ScheduleListItem[] {
  if (response.status !== "success") return []

  const combined: Array<{ schedule: ScheduleApiItem; sourceType: "internal" | "preconfigured" }> =
    [
      ...(response.internal_schedules ?? []).map((schedule) => ({
        schedule,
        sourceType: "internal" as const,
      })),
      ...(response.preconfigured_schedules ?? []).map((schedule) => ({
        schedule,
        sourceType: "preconfigured" as const,
      })),
    ]

  return combined
    .map(({ schedule, sourceType }, index) => mapScheduleListItem(schedule, index, sourceType))
    .filter((schedule): schedule is ScheduleListItem => schedule !== null)
    .sort((left, right) => {
      if (left.hour !== right.hour) return left.hour - right.hour
      return left.minute - right.minute
    })
}

export async function fetchSchedulesPageList(): Promise<ScheduleListItem[]> {
  try {
    const response = await authGet<SchedulesListResponse>("/schedule/list")
    const items = mapSchedulesPageList(response)
    return enrichScheduleListWithDetails(items)
  } catch {
    return []
  }
}

async function enrichScheduleListWithDetails(
  items: ScheduleListItem[],
): Promise<ScheduleListItem[]> {
  const internalItems = items.filter((item) => item.internalScheduleId != null)
  if (internalItems.length === 0) return items

  const detailsById = new Map<number, ScheduleDetailsResponse>()

  await Promise.all(
    internalItems.map(async (item) => {
      const scheduleId = item.internalScheduleId
      if (!scheduleId) return
      try {
        const details = await fetchInternalScheduleDetails(scheduleId)
        detailsById.set(scheduleId, details)
      } catch {
        // keep list fallback values when details are unavailable
      }
    }),
  )

  return items.map((item) => {
    const scheduleId = item.internalScheduleId
    if (!scheduleId) return item

    const details = detailsById.get(scheduleId)
    if (!details?.areas?.length) return item

    const firstAction = details.areas[0]?.actions?.[0]
    const actionMeta = firstAction ? mapApiActionToDisplayMeta(firstAction) : null
    const location = deriveLocationFromDetailsAreas(
      details.areas,
      details.schedule_details?.group_name,
    )

    return {
      ...item,
      actionLabel: actionMeta?.label ?? item.actionLabel,
      actionCategory: actionMeta?.category ?? item.actionCategory,
      locationPrimary: location.primary,
      locationSecondary: location.secondary,
    }
  })
}


function getActiveWeekdays(days?: Record<string, boolean>): number[] {
  if (!days) return []

  return Object.entries(days)
    .filter(([day, active]) => active && day in DAY_NAME_TO_WEEKDAY)
    .map(([day]) => DAY_NAME_TO_WEEKDAY[day])
}

function getNextRunDate(
  schedule: ScheduleApiItem,
  timeOfDay: { hour: number; minute: number; second: number },
): Date | null {
  const nowParts = getIstNowParts()
  const nowTimestamp = createIstDate(
    nowParts.year,
    nowParts.month,
    nowParts.day,
    nowParts.hour,
    nowParts.minute,
    nowParts.second,
  ).getTime()
  const candidates: Date[] = []

  if (schedule.schedule_type === "DayOfWeek" || schedule.days) {
    const activeDays = getActiveWeekdays(schedule.days)
    if (activeDays.length === 0) return null

    for (let dayOffset = 0; dayOffset < 8; dayOffset += 1) {
      const target = addDaysToIstDate(nowParts.year, nowParts.month, nowParts.day, dayOffset)
      if (!activeDays.includes(target.weekday)) continue

      const run = createIstDate(
        target.year,
        target.month,
        target.day,
        timeOfDay.hour,
        timeOfDay.minute,
        timeOfDay.second,
      )

      if (run.getTime() > nowTimestamp) {
        candidates.push(run)
        break
      }
    }
  }

  if (schedule.schedule_type === "SpecificDates" && schedule.specific_dates?.length) {
    for (const entry of schedule.specific_dates) {
      const year = entry.year ?? entry.Year
      const month = entry.month ?? entry.Month
      const day = entry.day ?? entry.Day
      if (year === undefined || month === undefined || day === undefined) continue

      const run = createIstDate(year, month, day, timeOfDay.hour, timeOfDay.minute, timeOfDay.second)
      if (run.getTime() > nowTimestamp) {
        candidates.push(run)
      }
    }
  }

  if (candidates.length === 0) return null
  candidates.sort((left, right) => left.getTime() - right.getTime())
  return candidates[0]
}

function formatScheduleTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date)
}

function formatScheduleType(scheduleType?: string): string {
  if (!scheduleType) return "Scheduled automation"

  switch (scheduleType) {
    case "DayOfWeek":
      return "Weekly schedule"
    case "SpecificDates":
      return "Specific dates schedule"
    default:
      return scheduleType.replace(/([a-z])([A-Z])/g, "$1 $2")
  }
}

function buildScheduleDescription(schedule: ScheduleApiItem): string {
  if (schedule.group_name) {
    return schedule.group_name
  }

  if (schedule.event_type === "Astronomic" && schedule.astronomic_type) {
    return `Astronomic · ${schedule.astronomic_type}`
  }

  if (schedule.schedule_span && schedule.schedule_span !== "Forever") {
    return `${formatScheduleType(schedule.schedule_type)} · ${schedule.schedule_span}`
  }

  return formatScheduleType(schedule.schedule_type)
}

function buildScheduleId(schedule: ScheduleApiItem, index: number): string {
  if (schedule.id !== undefined) {
    return `internal-${schedule.id}`
  }

  if (schedule.href) {
    return schedule.href.replace(/\//g, "-")
  }

  return `schedule-${schedule.name ?? "item"}-${index}`
}

function mapScheduleItem(
  schedule: ScheduleApiItem,
  index: number,
): UpcomingSchedule | null {
  const isEnabled = (schedule.EnableState ?? "").toLowerCase() === "enabled"
  if (!isEnabled) return null

  const timeOfDay = resolveScheduleTimeOfDay(schedule)
  if (!timeOfDay) return null

  const isAstronomic =
    schedule.event_type === "Astronomic" && !parseTimeOfDay(schedule.time_of_day)
  const nextRun = getNextRunDate(schedule, timeOfDay)
  const time = isAstronomic
    ? formatAstronomicTimeLabel(schedule.astronomic_type)
    : nextRun
      ? formatScheduleTime(nextRun)
      : null

  if (!time) return null

  return {
    id: buildScheduleId(schedule, index),
    title: schedule.name?.trim() || "Schedule",
    description: buildScheduleDescription(schedule),
    time,
    sortTime: nextRun?.getTime() ?? Number.MAX_SAFE_INTEGER - index,
  }
}

export function mapSchedulesListResponse(response: SchedulesListResponse): ScheduleItem[] {
  if (response.status !== "success") {
    return []
  }

  const combined = [
    ...(response.internal_schedules ?? []),
    ...(response.preconfigured_schedules ?? []),
  ]

  return combined
    .map((schedule, index) => mapScheduleItem(schedule, index))
    .filter((schedule): schedule is UpcomingSchedule => schedule !== null)
    .sort((left, right) => left.sortTime - right.sortTime)
    .map(({ sortTime: _sortTime, ...schedule }) => schedule)
}

export async function fetchSchedules(): Promise<ScheduleItem[]> {
  try {
    const response = await authGet<SchedulesListResponse>("/schedule/list")
    const schedules = mapSchedulesListResponse(response)
    if (schedules.length > 0) return schedules
  } catch {
    // Fall through to dashboard home next-schedule payload.
  }

  return fetchDashboardScheduleFallback()
}

interface DashboardScheduleNextResponse {
  schedule?: {
    next?: {
      name?: string
      time?: string
      date?: string
    } | null
  }
}

async function fetchDashboardScheduleFallback(): Promise<ScheduleItem[]> {
  try {
    const home = await fetchDashboardHomeCached()
    const next = home.schedule?.next
    if (!next?.name) return []

    return [
      {
        id: "dashboard-next-schedule",
        title: next.name,
        description: next.date ? `Next run · ${next.date}` : "Upcoming schedule",
        time: next.time ?? "—",
      },
    ]
  } catch {
    return []
  }
}

interface ScheduleGroupsApiResponse {
  status: string
  groups?: { id: number; name: string }[]
}

export async function fetchScheduleGroups(): Promise<{ id: number; name: string }[]> {
  try {
    const response = await authGet<ScheduleGroupsApiResponse>("/schedule/groups")
    if (response.status?.toLowerCase() !== "success") return []
    return response.groups ?? []
  } catch {
    return []
  }
}

export async function createSchedule(payload: Record<string, unknown>): Promise<void> {
  const response = await authPost<{ status: string; message?: string }>(
    "/schedule/create",
    payload,
  )
  assertScheduleMutationSuccess(response, "Failed to create schedule")
}

export interface ScheduleDetailsAreaAction {
  type: string
  scene_code?: number
  scene_name?: string
  zone_id?: number | string
  zone_name?: string
  zone_type?: string
  zone_brightness?: string
  zone_temperature?: string
  occupancy_setting?: string
  area_status?: string
  shade_group_id?: number
  shade_group_name?: string
  shade_level?: string
}

export interface ScheduleDetailsArea {
  area_id: number
  area_name?: string
  actions?: ScheduleDetailsAreaAction[]
}

export interface ScheduleDetailsResponse {
  status: string
  schedule_details?: ScheduleApiItem & {
    type?: string
    group_id?: number | null
    EnableState?: string
  }
  areas?: ScheduleDetailsArea[]
}

export async function fetchInternalScheduleDetails(
  internalScheduleId: number,
): Promise<ScheduleDetailsResponse> {
  return authGet<ScheduleDetailsResponse>("/schedule/details", {
    type: "internal",
    internal_schedule_id: internalScheduleId,
  })
}

export async function fetchPreconfiguredScheduleDetails(
  timeclockeventId: number | string,
): Promise<ScheduleDetailsResponse> {
  return authGet<ScheduleDetailsResponse>("/schedule/details", {
    type: "preconfigured",
    timeclockevent_id: timeclockeventId,
  })
}

export async function fetchScheduleDetails(
  internalScheduleId: number,
): Promise<ScheduleDetailsResponse> {
  return fetchInternalScheduleDetails(internalScheduleId)
}

export async function updateSchedule(
  scheduleId: number,
  payload: Record<string, unknown>,
): Promise<void> {
  const response = await authPut<{ status: string; message?: string }>(
    `/schedule/update/${scheduleId}`,
    payload,
  )
  assertScheduleMutationSuccess(response, "Failed to update schedule")
}

export async function enableInternalSchedule(scheduleId: number): Promise<void> {
  const response = await authPost<{ status?: string; message?: string }>(
    "/schedule/enable",
    undefined,
    {
      type: "internal",
      internal_schedule_id: scheduleId,
    },
  )
  assertScheduleMutationSuccess(response, "Failed to enable schedule")
}

export async function disableInternalSchedule(scheduleId: number): Promise<void> {
  const response = await authPost<{ status?: string; message?: string }>(
    "/schedule/disable",
    undefined,
    {
      type: "internal",
      internal_schedule_id: scheduleId,
    },
  )
  assertScheduleMutationSuccess(response, "Failed to disable schedule")
}

export async function enablePreconfiguredSchedule(
  timeclockeventId: number | string,
): Promise<void> {
  const response = await authPost<{ status?: string; message?: string }>(
    "/schedule/enable",
    undefined,
    {
      type: "preconfigured",
      timeclockevent_id: timeclockeventId,
    },
  )
  assertScheduleMutationSuccess(response, "Failed to enable schedule")
}

export async function disablePreconfiguredSchedule(
  timeclockeventId: number | string,
): Promise<void> {
  const response = await authPost<{ status?: string; message?: string }>(
    "/schedule/disable",
    undefined,
    {
      type: "preconfigured",
      timeclockevent_id: timeclockeventId,
    },
  )
  assertScheduleMutationSuccess(response, "Failed to disable schedule")
}

export async function triggerInternalSchedule(scheduleId: number): Promise<void> {
  const response = await authPost<{ status?: string; message?: string }>("/schedule/trigger", {
    schedule_type: "internal",
    schedule_id: scheduleId,
  })
  assertScheduleMutationSuccess(response, "Failed to trigger schedule")
}

export async function triggerPreconfiguredSchedule(
  timeclockeventId: number | string,
): Promise<void> {
  const response = await authPost<{ status?: string; message?: string }>("/schedule/trigger", {
    schedule_type: "pre_configure",
    timeclock_id: timeclockeventId,
  })
  assertScheduleMutationSuccess(response, "Failed to trigger schedule")
}

export async function deleteInternalSchedule(scheduleId: number): Promise<void> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  const response = await fetch(`${getApiBaseUrl()}/schedule/delete/${scheduleId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  })

  let body: { status?: string; message?: string; detail?: string } = {}
  const text = await response.text()
  if (text) {
    try {
      body = JSON.parse(text) as typeof body
    } catch {
      // ignore non-JSON bodies
    }
  }

  if (!response.ok) {
    throw new Error(body.message ?? body.detail ?? `Request failed (${response.status})`)
  }

  if (body.status?.toLowerCase() === "failed") {
    throw new Error(body.message ?? "Failed to delete schedule")
  }
}

export interface ScheduleItem {
  id: string
  title: string
  description: string
  time: string
}

export interface ScheduleTimeOfDay {
  hour?: number
  Hour?: number
  minute?: number
  Minute?: number
  second?: number
  Second?: number
}

export interface ScheduleApiItem {
  id?: number
  href?: string
  name?: string
  schedule_type?: string
  schedule_span?: string
  days?: Record<string, boolean>
  specific_dates?: Array<Record<string, number>>
  begin_date?: Record<string, number>
  end_date?: Record<string, number>
  time_of_day?: ScheduleTimeOfDay
  group_name?: string | null
  group_id?: number | null
  quick_control_id?: number
  EnableState?: string
  event_type?: string
  astronomic_type?: string
  timeclock_id?: string | number
}

export interface SchedulesListResponse {
  status: string
  processor?: string
  internal_schedules?: ScheduleApiItem[]
  preconfigured_schedules?: ScheduleApiItem[]
  message?: string
}

export type ScheduleActionCategory = "light" | "occupancy" | "scene" | "zone" | "other"

export type ScheduleStatus = "active" | "paused"

export type ScheduleStatusFilter = "all" | ScheduleStatus

export type ScheduleRoutineFilter =
  | "all"
  | "morning"
  | "weekend"
  | "midday"
  | "evening"

export type ScheduleTimePeriod = "morning" | "afternoon" | "evening" | "night"

export type ScheduleViewMode = "list" | "calendar"

export interface ScheduleListItem {
  id: string
  sourceType: "internal" | "preconfigured"
  internalScheduleId?: number
  preconfiguredHrefId?: string
  preconfiguredTimeclockId?: string
  title: string
  actionLabel: string
  actionCategory: ScheduleActionCategory
  timeLabel: string
  hour: number
  minute: number
  days: boolean[]
  locationPrimary: string
  locationSecondary: string
  status: ScheduleStatus
  timePeriod: ScheduleTimePeriod
  nextRunTimestamp: number | null
}

export const SCHEDULE_ROUTINE_OPTIONS: { value: ScheduleRoutineFilter; label: string }[] = [
  { value: "all", label: "All Schedules" },
  { value: "morning", label: "Morning routines" },
  { value: "weekend", label: "Weekend routines" },
  { value: "midday", label: "Mid Day routines" },
  { value: "evening", label: "Evening routines" },
]

export const SCHEDULE_ACTION_OPTIONS: {
  value: ScheduleActionCategory | "all"
  label: string
}[] = [
  { value: "all", label: "All actions" },
  { value: "scene", label: "Scene" },
  { value: "zone", label: "Zone" },
  { value: "occupancy", label: "Occupancy" },
  { value: "light", label: "Light" },
]

export const SCHEDULE_STATUS_OPTIONS: { value: ScheduleStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
]

export const SCHEDULE_DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"] as const

export const SCHEDULE_CATEGORY_COLORS: Record<
  ScheduleActionCategory,
  { bg: string; border: string; text: string }
> = {
  light: { bg: "#fde8e8", border: "#f472b6", text: "#9d174d" },
  occupancy: { bg: "#ede9fe", border: "#a78bfa", text: "#5b21b6" },
  scene: { bg: "#dbeafe", border: "#60a5fa", text: "#1e40af" },
  zone: { bg: "#fce7f3", border: "#f472b6", text: "#9d174d" },
  other: { bg: "#e0f2fe", border: "#38bdf8", text: "#0369a1" },
}

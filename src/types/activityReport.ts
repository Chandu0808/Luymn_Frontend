export const ACTIVITY_REPORT_TYPES = [
  "User",
  "QuickControl",
  "Schedule",
  "AreaGroup",
  "DeviceControl",
  "Shades",
  "Lights",
  "Occupancy",
  "Scene",
] as const

export type ActivityReportType = (typeof ACTIVITY_REPORT_TYPES)[number]

export interface ActivityLogEntry {
  id: number
  activityType: string
  activityDescription: string
  areaName: string | null
  areaCode: string | null
  userId: number | null
  userName: string | null
  createdAt: string
}

export interface ActivityReportFloorSelection {
  floorId: number
  floorName: string
  areaIds: number[]
}

export interface ActivityReportQuery {
  floorIds?: number[]
  areaIds?: number[]
  activityDescription: ActivityReportType[]
  startDate: string
  startTime: string
  endDate: string
  endTime: string
}

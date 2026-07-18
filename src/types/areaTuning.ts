export interface TuningZone {
  zone_id: number
  zone_code: string | null
  zone_name: string
  loadcontroller_code: number | null
  high_end_trim: number | null
  energy_trim: number | null
  low_end_trim: number | null
}

export interface TuningSettingsResponse {
  status: string
  area_id: number
  area_name: string | null
  zones: TuningZone[]
}

export interface ZoneTuningUpdateRequest {
  zone_id: number
  HighEndTrim?: number
}

export interface ZoneTuningUpdateResponse {
  status: string
  zone_id: number
  loadcontroller_code: number
  high_end_trim: number
  energy_trim: number
  low_end_trim: number
}

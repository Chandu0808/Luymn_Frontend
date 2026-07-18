export interface SpaceAreaGroupItem {
  id: number
  name: string
  occupiedPercent: number
  unoccupiedPercent: number
}

export interface SpaceAreaItem {
  rank: number
  name: string
  percent: number
}

export interface SpacePeakMinPoint {
  value: number | null
  time: string | null
}

export interface SpacePeakMinData {
  peak: SpacePeakMinPoint
  average: number | null
  min: SpacePeakMinPoint
}

export interface SpaceOccupancyChart {
  xAxis: string[]
  values: (number | null)[]
  baseline: (number | null)[]
  maxLimit: number
  peakValue: number | null
  peakTime: string
}

export interface SpaceTabData {
  areaGroups: SpaceAreaGroupItem[]
  areas: SpaceAreaItem[]
  peakMin: SpacePeakMinData
  chart: SpaceOccupancyChart
}

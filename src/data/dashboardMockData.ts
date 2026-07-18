export interface AlertItem {
  id: string
  title: string
  location: string
  timeAgo: string
}

export interface ScheduleItem {
  id: string
  title: string
  description: string
  time: string
}

export const dashboardStats = {
  floors: 12,
  sqft: "653,505",
  connectedLoad: "228 kW",
}

export const energyMetric = {
  title: "Energy Saved · Today",
  percent: 84,
  saved: { value: "64.4", unit: "kWh" },
  using: { value: "124.6", unit: "kWh" },
  color: "#F97316",
  percentColor: "#6B7280",
  accentColor: "#E98B2E",
  titleColor: "#C4A07A",
  iconColor: "#C4A07A",
  iconBg: "#FBF4EB",
  ringGradient: [
    { offset: "0%", color: "#FACC15" },
    { offset: "50%", color: "#FB923C" },
    { offset: "100%", color: "#EA580C" },
  ],
}

export const carbonMetric = {
  title: "Carbon Saved · Today",
  percent: 78,
  saved: { value: "51.5", unit: "kg CO2" },
  emitted: { value: "132", unit: "kWh" },
  color: "#14B8A6",
  percentColor: "#9B9B9B",
  accentColor: "#3B6E71",
  titleColor: "#3B6E71",
  iconColor: "#3B6E71",
  iconBg: "#E8F4F4",
  ringGradient: [
    { offset: "0%", color: "#2DD4BF" },
    { offset: "52%", color: "#14B8A6" },
    { offset: "100%", color: "#0E7490" },
  ],
  ringGradientVector: { x1: "50%", y1: "0%", x2: "0%", y2: "100%" },
}

export const spaceMetric = {
  title: "Space Utilisation",
  percent: 94,
  description: "Percentage of areas with sensors that are currently occupied.",
  color: "#7C3AED",
  percentColor: "#9B9B9B",
  titleColor: "#585981",
  iconColor: "#585981",
  iconBg: "#EEEBF3",
  ringGradient: [
    { offset: "0%", color: "#1D4ED8" },
    { offset: "48%", color: "#7C3AED" },
    { offset: "100%", color: "#EC4899" },
  ],
  ringGradientVector: { x1: "100%", y1: "100%", x2: "0%", y2: "0%" },
}

export const activeAlerts: AlertItem[] = [
  {
    id: "1",
    title: "Device Not Responding",
    location: "6th Floor - Workstations - WS-08-218 - LRN-00329-P",
    timeAgo: "2m ago",
  },
  {
    id: "2",
    title: "Lights active in unoccupied zone",
    location: "3rd Floor - Cafe Sitting Area - 10 fixtures on",
    timeAgo: "14m ago",
  },
  {
    id: "3",
    title: "Scheduled 'Evening Dim' executed",
    location: "All floors - 247 fixtures adjusted to 10%",
    timeAgo: "1h ago",
  },
  {
    id: "4",
    title: "Unexpected Energy Spike Detected",
    location: "Floor 5 - Consumption exceeded baseline by 22%",
    timeAgo: "1h 22m ago",
  },
  {
    id: "5",
    title: "Sensor offline",
    location: "Floor 2 - Lobby - Occupancy sensor unreachable",
    timeAgo: "2h ago",
  },
]

export const schedules: ScheduleItem[] = [
  {
    id: "1",
    title: "Morning Workspace Activation",
    description: "Lighting and occupancy controls enabled",
    time: "8:00 AM",
  },
  {
    id: "2",
    title: "Occupancy Lighting Routine",
    description: "Sensor-based lighting adjustments active",
    time: "9:30 AM",
  },
  {
    id: "3",
    title: "Meeting Room Optimisation",
    description: "Energy settings adjusted for scheduled usage",
    time: "10:00 AM",
  },
  {
    id: "4",
    title: "Peak Load Management",
    description: "Ground Floor · Cafe Seating-11/Z-2",
    time: "12:30 PM",
  },
  {
    id: "5",
    title: "Evening Lighting Transition",
    description: "Workspaces shifted to low-energy mode",
    time: "6:30 PM",
  },
  {
    id: "6",
    title: "After-Hours Energy Reduction",
    description: "Inactive zones automatically powered down",
    time: "8:00 PM",
  },
  {
    id: "7",
    title: "Conference Zone Occupancy Mode",
    description: "Ground Floor · Cafe Seating-11/Z-2",
    time: "9:00 PM",
  },
]

export const energyChartPoints = [
  { x: 0, live: 18, baseline: 20 },
  { x: 1, live: 22, baseline: 21 },
  { x: 2, live: 28, baseline: 24 },
  { x: 3, live: 35, baseline: 30 },
  { x: 4, live: 42, baseline: 36 },
  { x: 5, live: 48, baseline: 40 },
  { x: 6, live: 55, baseline: 44 },
  { x: 7, live: 62, baseline: 48 },
  { x: 8, live: 70, baseline: 52 },
  { x: 9, live: 78, baseline: 58 },
  { x: 10, live: 84.4, baseline: 80 },
  { x: 11, live: 82, baseline: 78 },
  { x: 12, live: 76, baseline: 74 },
]

export const energyChartTabs = ["Today", "Week", "Month", "Year"] as const

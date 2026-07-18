/** Shared SVG axis typography — matches dashboard text-xs / Inter body styles. */

export const CHART_AXIS_FONT = '"Inter", system-ui, -apple-system, sans-serif'
export const CHART_AXIS_TICK_COLOR = "#9CA3AF"
export const CHART_AXIS_LABEL_COLOR = "#6B7280"
export const CHART_AXIS_TICK_SIZE = 12
export const CHART_AXIS_TITLE_SIZE = 12
export const CHART_AXIS_FONT_WEIGHT = "400"

export type ChartAxisTextVariant = "tick" | "title" | "category"

export function chartAxisTextAttrs(variant: ChartAxisTextVariant = "tick") {
  return {
    fontFamily: CHART_AXIS_FONT,
    fontWeight: CHART_AXIS_FONT_WEIGHT,
    fontSize: variant === "title" ? CHART_AXIS_TITLE_SIZE : CHART_AXIS_TICK_SIZE,
    fill: variant === "category" ? CHART_AXIS_LABEL_COLOR : CHART_AXIS_TICK_COLOR,
  } as const
}

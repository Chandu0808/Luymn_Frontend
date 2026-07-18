import { useRef, useState, useEffect } from "react"
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import {
  canShiftPeriodForward,
  formatCustomDateDisplay,
  formatPeriodNavigatorLabel,
  setPeriodMode,
  shiftPeriod,
  updateCustomPeriodDate,
} from "../../lib/energyPeriod"
import {
  formatActivityReportDateAsTyped,
  formatActivityReportDateDisplay,
  getActivityReportDateMaskRemainder,
  parseActivityReportDateInput,
} from "../../lib/activityReportFormat"
import type { EnergyPeriodMode, EnergyPeriodSelection } from "../../types/energy"
import type { EnergyScopeSelection, FloorOption } from "../../types/floor"
import { getSelectedFloorCount } from "../../types/floor"
import { EnergyScopeDropdown } from "./energy/EnergyScopeDropdown"
import { EnergyTimeRangeDropdown } from "./energy/EnergyTimeRangeDropdown"

interface DashboardScopeToolbarProps {
  period: EnergyPeriodSelection
  onPeriodChange: (period: EnergyPeriodSelection) => void
  floors: FloorOption[]
  scope: EnergyScopeSelection
  onScopeChange: (scope: EnergyScopeSelection) => void
  floorsLoading?: boolean
}

function isWithinBounds(isoDate: string, min?: string, max?: string): boolean {
  if (min && isoDate < min) return false
  if (max && isoDate > max) return false
  return true
}

function CustomDateField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: string
  min?: string
  max?: string
  onChange: (isoDate: string) => void
}) {
  const pickerRef = useRef<HTMLInputElement>(null)
  const [inputValue, setInputValue] = useState(() => formatActivityReportDateDisplay(value))
  const [isFocused, setIsFocused] = useState(false)

  useEffect(() => {
    if (!isFocused) {
      setInputValue(formatActivityReportDateDisplay(value))
    }
  }, [value, isFocused])

  function openPicker() {
    const picker = pickerRef.current
    if (!picker) return
    if (typeof picker.showPicker === "function") {
      picker.showPicker()
      return
    }
    picker.click()
  }

  function commitTypedDate() {
    const parsed = parseActivityReportDateInput(inputValue)
    if (!parsed || !isWithinBounds(parsed, min, max)) {
      setInputValue(formatActivityReportDateDisplay(value))
      return
    }
    if (parsed !== value) {
      onChange(parsed)
      return
    }
    setInputValue(formatActivityReportDateDisplay(value))
  }

  const maskRemainder = getActivityReportDateMaskRemainder(inputValue)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setInputValue(formatActivityReportDateAsTyped(val))

    const parsed = parseActivityReportDateInput(val)
    if (parsed && isWithinBounds(parsed, min, max)) {
      onChange(parsed)
    }
  }

  return (
    <label className="energy-tab-header__custom-date-field">
      <button
        type="button"
        className="energy-tab-header__custom-date-icon-btn"
        aria-label={`Open calendar for ${label}`}
        onClick={openPicker}
      >
        <CalendarDays size={15} className="energy-tab-header__pill-icon" />
      </button>
      <div className="energy-tab-header__custom-date-input-wrap">
        <span className="energy-tab-header__custom-date-mask" aria-hidden>
          <span className="energy-tab-header__custom-date-mask-typed">{inputValue}</span>
          {maskRemainder ? (
            <span className="energy-tab-header__custom-date-mask-rest">{maskRemainder}</span>
          ) : null}
        </span>
        <input
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false)
            commitTypedDate()
          }}
          placeholder="DD-MM-YYYY"
          className="energy-tab-header__custom-date-input"
          aria-label={label}
        />
      </div>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden
        className="energy-tab-header__custom-date-picker"
        value={value}
        min={min}
        max={max}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

export function DashboardScopeToolbar({
  period,
  onPeriodChange,
  floors,
  scope,
  onScopeChange,
  floorsLoading = false,
}: DashboardScopeToolbarProps) {
  const selectedCount = getSelectedFloorCount(scope, floors)
  const showSelectedPill =
    floors.length > 0 &&
    (scope.type === "all" || scope.type === "multi") &&
    selectedCount > 0
  const canGoForward = canShiftPeriodForward(period)
  const todayIso = new Date().toISOString().slice(0, 10)

  function handleModeChange(mode: EnergyPeriodMode) {
    onPeriodChange(setPeriodMode(mode, period))
  }

  return (
    <div className="energy-tab-header__toolbar">
      <span className="energy-tab-header__scope-label">Scope</span>
      <span className="energy-tab-header__scope-divider" aria-hidden="true" />

      <EnergyScopeDropdown
        floors={floors}
        scope={scope}
        onScopeChange={onScopeChange}
        isLoading={floorsLoading}
      />

      {showSelectedPill && (
        <span className="energy-tab-header__pill energy-tab-header__pill--muted">
          <span className="energy-tab-header__pill-text">{selectedCount} selected</span>
          <ChevronDown size={15} className="energy-tab-header__pill-chevron" />
        </span>
      )}

      <EnergyTimeRangeDropdown period={period} onPeriodModeChange={handleModeChange} />

      {period.mode === "custom" ? (
        <div className="energy-tab-header__pill energy-tab-header__pill--custom-range">
          <CustomDateField
            label="Start date"
            value={period.startDate}
            max={period.endDate || todayIso}
            onChange={(isoDate) => onPeriodChange(updateCustomPeriodDate(period, "startDate", isoDate))}
          />
          <span className="energy-tab-header__custom-date-separator">to</span>
          <CustomDateField
            label="End date"
            value={period.endDate}
            min={period.startDate || undefined}
            max={todayIso}
            onChange={(isoDate) => onPeriodChange(updateCustomPeriodDate(period, "endDate", isoDate))}
          />
        </div>
      ) : (
        <div className="energy-tab-header__pill energy-tab-header__pill--date">
          <button
            type="button"
            className="energy-tab-header__date-nav"
            aria-label="Previous period"
            onClick={() => onPeriodChange(shiftPeriod(period, -1))}
          >
            <ChevronLeft size={16} />
          </button>
          <span className="energy-tab-header__date-label">
            {formatPeriodNavigatorLabel(period)}
          </span>
          <button
            type="button"
            className="energy-tab-header__date-nav"
            aria-label="Next period"
            disabled={!canGoForward}
            onClick={() => onPeriodChange(shiftPeriod(period, 1))}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from "react"
import { Calendar } from "lucide-react"
import {
  formatActivityReportDateAsTyped,
  formatActivityReportDateDisplay,
  getActivityReportDateMaskRemainder,
  parseActivityReportDateInput,
} from "../../lib/activityReportFormat"

interface ActivityReportDateFieldProps {
  label: string
  value: string
  min?: string
  max?: string
  onChange: (isoDate: string) => void
}

function isWithinBounds(isoDate: string, min?: string, max?: string): boolean {
  if (min && isoDate < min) return false
  if (max && isoDate > max) return false
  return true
}

export function ActivityReportDateField({
  label,
  value,
  min,
  max,
  onChange,
}: ActivityReportDateFieldProps) {
  const pickerRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(() => formatActivityReportDateDisplay(value))
  const [isFocused, setIsFocused] = useState(false)

  useEffect(() => {
    if (!isFocused) {
      setText(formatActivityReportDateDisplay(value))
    }
  }, [value, isFocused])

  const maskRemainder = getActivityReportDateMaskRemainder(text)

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
    const parsed = parseActivityReportDateInput(text)
    if (!parsed || !isWithinBounds(parsed, min, max)) {
      setText(formatActivityReportDateDisplay(value))
      return
    }
    if (parsed !== value) {
      onChange(parsed)
    } else {
      setText(formatActivityReportDateDisplay(value))
    }
  }

  return (
    <div className="activity-report-filters__date-field">
      <button
        type="button"
        className="activity-report-filters__date-icon-btn"
        aria-label={`Open calendar for ${label}`}
        onClick={openPicker}
      >
        <Calendar size={15} className="activity-report-filters__field-icon" aria-hidden />
      </button>
      <div className="activity-report-filters__date-input-wrap">
        <span className="activity-report-filters__date-mask" aria-hidden>
          <span className="activity-report-filters__date-mask-typed">{text}</span>
          {maskRemainder ? (
            <span className="activity-report-filters__date-mask-rest">{maskRemainder}</span>
          ) : null}
        </span>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          value={text}
          placeholder=""
          className="activity-report-filters__date-display"
          aria-label={label}
          onFocus={() => setIsFocused(true)}
          onChange={(event) => setText(formatActivityReportDateAsTyped(event.target.value))}
          onBlur={() => {
            setIsFocused(false)
            commitTypedDate()
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault()
              commitTypedDate()
              ;(event.target as HTMLInputElement).blur()
            }
          }}
        />
      </div>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden
        className="activity-report-filters__date-picker"
        value={value}
        min={min}
        max={max}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

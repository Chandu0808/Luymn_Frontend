import { ChevronDown } from "lucide-react"
import { useEffect, useId, useRef, useState } from "react"

export interface ScheduleFormSelectOption {
  value: string
  label: string
  disabled?: boolean
}

interface ScheduleFormSelectProps {
  value: string
  onChange: (value: string) => void
  options: ScheduleFormSelectOption[]
  placeholder?: string
  disabled?: boolean
  ariaLabel?: string
}

export function ScheduleFormSelect({
  value,
  onChange,
  options,
  placeholder = "Select",
  disabled = false,
  ariaLabel,
}: ScheduleFormSelectProps) {
  const listboxId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [highlightedValue, setHighlightedValue] = useState<string | null>(null)

  const selectedOption = options.find((option) => option.value === value)
  const displayLabel = selectedOption?.label ?? placeholder

  useEffect(() => {
    if (!open) return undefined

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [open])

  useEffect(() => {
    if (!open) setHighlightedValue(null)
  }, [open])

  const handleSelect = (nextValue: string) => {
    onChange(nextValue)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className="schedule-form-select">
      <button
        type="button"
        className="schedule-form-select__trigger create-area-group__input"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => {
          if (disabled) return
          setOpen((previous) => !previous)
        }}
      >
        <span
          className="schedule-form-select__value"
          data-placeholder={!selectedOption}
        >
          {displayLabel}
        </span>
        <ChevronDown
          size={16}
          strokeWidth={2}
          className="schedule-form-select__chevron"
          data-open={open}
        />
      </button>

      {open ? (
        <div
          id={listboxId}
          className="schedule-form-select__menu"
          role="listbox"
          aria-label={ariaLabel}
        >
          {options.length === 0 ? (
            <p className="schedule-form-select__empty">{placeholder}</p>
          ) : (
            options.map((option) => {
              const isSelected = option.value === value
              const isHighlighted = highlightedValue === option.value

              return (
                <button
                  key={`${option.value}-${option.label}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className="schedule-form-select__option"
                  data-selected={isSelected}
                  data-highlighted={isHighlighted}
                  disabled={option.disabled}
                  onMouseEnter={() => setHighlightedValue(option.value)}
                  onMouseLeave={() => setHighlightedValue(null)}
                  onClick={() => {
                    if (option.disabled) return
                    handleSelect(option.value)
                  }}
                >
                  {option.label}
                </button>
              )
            })
          )}
        </div>
      ) : null}
    </div>
  )
}

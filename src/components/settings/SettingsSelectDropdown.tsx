import { ChevronDown } from "lucide-react"
import { useEffect, useRef, useState } from "react"

export interface SettingsSelectOption<T extends string> {
  value: T
  label: string
}

interface SettingsSelectDropdownProps<T extends string> {
  id: string
  label: string
  value: T | ""
  options: SettingsSelectOption<T>[]
  disabled?: boolean
  placeholder?: string
  onChange: (value: T) => void
}

export function SettingsSelectDropdown<T extends string>({
  id,
  label,
  value,
  options,
  disabled = false,
  placeholder,
  onChange,
}: SettingsSelectDropdownProps<T>) {
  const selectRef = useRef<HTMLDivElement | null>(null)
  const [isOpen, setIsOpen] = useState(false)

  const selectedOption = options.find((option) => option.value === value)
  const displayLabel = selectedOption?.label ?? (value ? "" : placeholder ?? "")
  const isPlaceholder = !value && Boolean(placeholder)

  useEffect(() => {
    if (!isOpen) return undefined

    function handlePointerDown(event: MouseEvent) {
      if (selectRef.current && !selectRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [isOpen])

  return (
    <label className="settings-maintenance__field" htmlFor={id}>
      <span className="settings-maintenance__field-label">{label}</span>
      <div className="settings-maintenance__selectbox" ref={selectRef}>
        <button
          id={id}
          type="button"
          className="settings-maintenance__trigger"
          data-open={isOpen}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((previous) => !previous)}
        >
          <span
            className="settings-maintenance__trigger-value"
            data-placeholder={isPlaceholder ? "true" : undefined}
          >
            {displayLabel}
          </span>
          <ChevronDown size={14} strokeWidth={2} className="settings-maintenance__trigger-chevron" />
        </button>
        {isOpen ? (
          <div className="settings-maintenance__menu" role="listbox" aria-label={label}>
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                role="option"
                className="settings-maintenance__option"
                data-selected={value === option.value}
                aria-selected={value === option.value}
                onClick={() => {
                  onChange(option.value)
                  setIsOpen(false)
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </label>
  )
}

import { useEffect, useMemo, useState } from "react"
import {
  RENAME_WIDGET_DEFINITIONS,
  fetchWidgetTitleMap,
  renameWidgetTitle,
  type RenameableWidgetKey,
  type WidgetTitleRecord,
} from "../../api/widgetTitles"
import {
  fetchWidgetVisibilityMap,
  isWidgetVisible,
  setWidgetVisibility,
  type WidgetVisibilityMap,
} from "../../api/widgetConfiguration"
import { usePermissions } from "../../contexts/AuthProfileContext"
import { isSuperadmin } from "../../lib/permissions"
import { ActionSuccessToast } from "../feedback/ActionSuccessToast"
import { getCrudToast, type ActionToastContent } from "../../lib/actionMessages"

type WidgetTitleMap = Record<RenameableWidgetKey, WidgetTitleRecord>

function buildDraftMap(source: WidgetTitleMap): Record<RenameableWidgetKey, string> {
  return Object.fromEntries(
    Object.entries(source).map(([key, value]) => [key, value.title]),
  ) as Record<RenameableWidgetKey, string>
}

function buildFallbackTitleMap(): WidgetTitleMap {
  return Object.fromEntries(
    RENAME_WIDGET_DEFINITIONS.map((definition) => [
      definition.key,
      {
        key: definition.key,
        title: definition.defaultTitle,
        dropdownName: definition.dropdownName,
      },
    ]),
  ) as WidgetTitleMap
}

function groupDefinitions(group: "energy" | "space") {
  return RENAME_WIDGET_DEFINITIONS.filter((item) => item.group === group)
}

export function RenameWidgetPanel() {
  const { role } = usePermissions()
  const canManageVisibility = isSuperadmin(role)

  const [titles, setTitles] = useState<WidgetTitleMap | null>(null)
  const [draft, setDraft] = useState<Record<RenameableWidgetKey, string> | null>(null)
  const [visibility, setVisibility] = useState<WidgetVisibilityMap | null>(null)
  const [togglingKey, setTogglingKey] = useState<RenameableWidgetKey | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [toast, setToast] = useState<ActionToastContent | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setErrorMessage(null)
      try {
        const [result, visibilityMap] = await Promise.all([
          fetchWidgetTitleMap(),
          canManageVisibility
            ? fetchWidgetVisibilityMap()
            : Promise.resolve(null),
        ])
        if (cancelled) return
        setTitles(result)
        setDraft(buildDraftMap(result))
        if (visibilityMap) setVisibility(visibilityMap)
      } catch (error) {
        if (cancelled) return
        const fallback = buildFallbackTitleMap()
        setTitles(fallback)
        setDraft(buildDraftMap(fallback))
        setErrorMessage(error instanceof Error ? error.message : "Failed to load widget names")
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [canManageVisibility])

  const changedKeys = useMemo(() => {
    if (!titles || !draft) return []
    return (Object.keys(draft) as RenameableWidgetKey[]).filter((key) => {
      return draft[key].trim() !== titles[key].title.trim()
    })
  }, [draft, titles])

  const energyDefinitions = groupDefinitions("energy")
  const spaceDefinitions = groupDefinitions("space")

  function updateDraft(key: RenameableWidgetKey, value: string) {
    setDraft((previous) => {
      if (!previous) return previous
      return {
        ...previous,
        [key]: value,
      }
    })
    setToast(null)
  }

  async function handleVisibilityToggle(key: RenameableWidgetKey, nextVisible: boolean) {
    if (!canManageVisibility) return

    setTogglingKey(key)
    setErrorMessage(null)
    setToast(null)

    const previous = visibility
    setVisibility((current) =>
      current
        ? {
            ...current,
            [key]: nextVisible,
          }
        : current,
    )

    try {
      const next = await setWidgetVisibility(key, nextVisible)
      setVisibility(next)
      setToast(getCrudToast("Chart Visibility", "updated"))
    } catch (error) {
      setVisibility(previous)
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to update chart visibility",
      )
    } finally {
      setTogglingKey(null)
    }
  }

  async function handleSave() {
    if (!titles || !draft || changedKeys.length === 0) return

    const invalidDefinition = changedKeys.find((key) => !draft[key].trim())
    if (invalidDefinition) {
      setErrorMessage("Widget name cannot be empty.")
      return
    }

    setIsSaving(true)
    setErrorMessage(null)
    setToast(null)

    try {
      const updates = await Promise.all(
        changedKeys.map((key) => renameWidgetTitle(key, draft[key].trim())),
      )

      const nextTitles = { ...titles }
      for (const update of updates) {
        nextTitles[update.key] = update
      }

      setTitles(nextTitles)
      setDraft(buildDraftMap(nextTitles))
      setToast(getCrudToast("Widget Names", "updated"))
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to update widget names")
    } finally {
      setIsSaving(false)
    }
  }

  function renderRows(definitions: ReturnType<typeof groupDefinitions>) {
    return (
      <div className="settings-rename__list">
        {definitions.map((definition) => {
          const Icon = definition.icon
          const value = draft?.[definition.key] ?? ""
          return (
            <div key={definition.key} className="settings-rename__row">
              <div className="settings-rename__row-main">
                <div
                  className="settings-rename__icon"
                  style={{ backgroundColor: definition.tint }}
                  aria-hidden
                >
                  <Icon size={14} strokeWidth={1.9} color="#6b7280" />
                </div>
                <div className="settings-rename__copy">
                  <span className="settings-rename__eyebrow">Default</span>
                  <span className="settings-rename__default-title">{definition.defaultTitle}</span>
                </div>
              </div>

              <label className="settings-rename__field">
                <span className="settings-rename__field-label">Display Name</span>
                <input
                  type="text"
                  className="settings-rename__input"
                  value={value}
                  onChange={(event) => updateDraft(definition.key, event.target.value)}
                  placeholder={definition.defaultTitle}
                  maxLength={128}
                  disabled={isLoading || isSaving}
                />
              </label>
            </div>
          )
        })}
      </div>
    )
  }

  function renderVisibilityColumn(
    title: string,
    definitions: ReturnType<typeof groupDefinitions>,
  ) {
    return (
      <div className="settings-rename__visibility-column">
        <h3 className="settings-rename__visibility-column-title">{title}</h3>
        <ul className="settings-rename__visibility-list">
          {definitions.map((definition) => {
            const checked = isWidgetVisible(visibility, definition.key)
            const disabled = isLoading || togglingKey === definition.key
            return (
              <li key={definition.key} className="settings-rename__visibility-row">
                <span className="settings-rename__visibility-label">
                  {draft?.[definition.key]?.trim() || definition.dropdownName}
                </span>
                <label className="settings-rename__toggle">
                  <input
                    type="checkbox"
                    className="settings-rename__toggle-input"
                    checked={checked}
                    disabled={disabled}
                    onChange={(event) =>
                      void handleVisibilityToggle(definition.key, event.target.checked)
                    }
                    aria-label={`Show ${definition.defaultTitle} on dashboard`}
                  />
                  <span className="settings-rename__toggle-track" aria-hidden />
                </label>
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  return (
    <>
      <section className="settings-rename">
        <div className="settings-rename__header">
          <div>
            <h2 className="settings-about__title">Widgets</h2>
            <p className="settings-about__description">
              Update the widget names used in the Energy and Space Utilisation dashboards.
            </p>
          </div>
          <button
            type="button"
            className="settings-about__save"
            onClick={handleSave}
            disabled={isLoading || isSaving || changedKeys.length === 0}
          >
            {isSaving ? "Saving..." : "Save"}
          </button>
        </div>

        {errorMessage ? <p className="settings-about__error">{errorMessage}</p> : null}

        {isLoading && !draft ? (
          <p className="settings-placeholder__text">Loading widget names...</p>
        ) : (
          <div className="settings-rename__content">
            {renderRows([...energyDefinitions, ...spaceDefinitions])}
          </div>
        )}

        {canManageVisibility ? (
          <div className="settings-rename__visibility">
            <div className="settings-rename__visibility-header">
              <h3 className="settings-rename__visibility-title">Dashboard chart visibility</h3>
              <p className="settings-rename__visibility-text">
                Show or hide charts on the Energy and Space Utilisation tabs. Overview tiles,
                Alerts, and all other behaviour stay the same.
              </p>
            </div>
            {isLoading && !visibility ? (
              <p className="settings-placeholder__text">Loading chart visibility...</p>
            ) : (
              <div className="settings-rename__visibility-grid">
                {renderVisibilityColumn("Energy dashboard", energyDefinitions)}
                {renderVisibilityColumn("Space utilisation dashboard", spaceDefinitions)}
              </div>
            )}
          </div>
        ) : null}
      </section>

      <ActionSuccessToast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

import { useEffect, useMemo, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { Plus } from "lucide-react"
import {
  fetchFloorDetails,
  getFloorImageUrl,
  updateFloor,
} from "../../api/floors"
import { resolveProcessorAreaIdsWithCoordinates } from "../../api/processors"
import type { HandshakedProcessor } from "../../types/processor"
import { parseSettingsFloorId } from "../../lib/settingsFloorRoute"
import { getCrudToast } from "../../lib/actionMessages"
import { getSettingsSectionPath } from "../../lib/settingsRoute"
import { CreateFloorProcessorCard } from "./CreateFloorProcessorCard"
import { SelectProcessorsDialog } from "./SelectProcessorsDialog"

export function EditFloorPanel() {
  const navigate = useNavigate()
  const location = useLocation()
  const parsedFloorId = useMemo(
    () => parseSettingsFloorId(location.pathname) ?? NaN,
    [location.pathname],
  )
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [floorName, setFloorName] = useState("")
  const [existingImagePath, setExistingImagePath] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectedProcessors, setSelectedProcessors] = useState<HandshakedProcessor[]>([])
  const [isProcessorDialogOpen, setIsProcessorDialogOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    if (!Number.isFinite(parsedFloorId)) {
      setError("Invalid floor id")
      setIsLoading(false)
      return
    }

    let cancelled = false

    async function load() {
      setIsLoading(true)
      setError(null)
      try {
        const floor = await fetchFloorDetails(parsedFloorId)
        if (!cancelled) {
          setFloorName(floor.name)
          setExistingImagePath(floor.imagePath)
          const processors = await Promise.all(
            floor.processors.map(async (processor) => {
              let areaIds = processor.areaIds
              if (areaIds.length === 0) {
                areaIds = await resolveProcessorAreaIdsWithCoordinates(
                  processor.id,
                  parsedFloorId,
                )
              }
              return {
                id: processor.id,
                label: processor.label,
                areaIds,
              }
            }),
          )
          setSelectedProcessors(processors)
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load floor")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [parsedFloorId])

  const handleCancel = () => {
    navigate(getSettingsSectionPath("floor"))
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    setSelectedFile(file)
  }

  const handleAddProcessors = (processors: HandshakedProcessor[]) => {
    setSelectedProcessors((prev) => {
      const existingIds = new Set(prev.map((processor) => processor.id))
      const merged = [...prev]
      for (const processor of processors) {
        if (!existingIds.has(processor.id)) {
          merged.push({ ...processor, areaIds: [] })
        }
      }
      return merged
    })
  }

  const removeProcessor = (id: number) => {
    setSelectedProcessors((prev) => prev.filter((processor) => processor.id !== id))
  }

  const handleProcessorAreaIds = (processorId: number, areaIds: number[]) => {
    setSelectedProcessors((prev) =>
      prev.map((processor) =>
        processor.id === processorId ? { ...processor, areaIds } : processor,
      ),
    )
  }

  const handleSave = async () => {
    if (!floorName.trim()) {
      setSaveError("Floor name is required")
      return
    }

    setIsSaving(true)
    setSaveError(null)
    try {
      await updateFloor(parsedFloorId, {
        floorName: floorName.trim(),
        processors: selectedProcessors,
        floorPlan: selectedFile,
      })
      navigate(getSettingsSectionPath("floor"), {
        state: { actionToast: getCrudToast("Floor", "updated") },
      })
    } catch (saveErr) {
      setSaveError(saveErr instanceof Error ? saveErr.message : "Failed to save floor")
    } finally {
      setIsSaving(false)
    }
  }

  const objectPreviewUrl = selectedFile ? URL.createObjectURL(selectedFile) : null
  const previewUrl = objectPreviewUrl ?? getFloorImageUrl(existingImagePath)

  useEffect(() => {
    if (!objectPreviewUrl) return
    return () => {
      URL.revokeObjectURL(objectPreviewUrl)
    }
  }, [objectPreviewUrl])

  if (isLoading) {
    return <p className="create-floor__loading">Loading floor...</p>
  }

  if (error) {
    return <p className="create-floor__loading create-floor__loading--error">{error}</p>
  }

  return (
    <>
      <div className="create-floor">
        <div className="create-floor__intro">
          <h2 className="create-floor__title">Edit Floor</h2>
          <p className="create-floor__subtitle">
            Update floor name, plan PDF, and processor assignments.
          </p>
        </div>

        <div className="create-floor__grid">
          <section className="create-floor__card">
            <h3 className="create-floor__card-title">Floor details</h3>

            <label className="create-floor__field">
              <span className="create-floor__label">Floor name</span>
              <input
                type="text"
                className="create-floor__input"
                placeholder="e.g. 6th Floor"
                value={floorName}
                onChange={(event) => setFloorName(event.target.value)}
              />
            </label>

            <div className="create-floor__field">
              <span className="create-floor__label">Floor image</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf,image/*"
                className="create-floor__file-input"
                onChange={handleFileChange}
                aria-label="Upload floor image"
              />
              <button
                type="button"
                className="create-floor__upload-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <Plus size={16} strokeWidth={2.5} />
                Upload floor image
              </button>
            </div>

            <div className="create-floor__preview">
              {previewUrl ? (
                selectedFile?.type === "application/pdf" ||
                (!selectedFile && existingImagePath?.toLowerCase().endsWith(".pdf")) ? (
                  <iframe
                    title="Floor plan preview"
                    src={previewUrl}
                    className="create-floor__preview-frame"
                  />
                ) : (
                  <img
                    src={previewUrl}
                    alt="Floor plan preview"
                    className="create-floor__preview-image"
                  />
                )
              ) : (
                <p className="create-floor__preview-empty">No document selected</p>
              )}
            </div>
          </section>

          <section className="create-floor__card">
            <div className="create-floor__card-header">
              <h3 className="create-floor__card-title">Processor</h3>
              <button
                type="button"
                className="create-floor__add-processor"
                onClick={() => setIsProcessorDialogOpen(true)}
              >
                <Plus size={16} strokeWidth={2.5} />
                Add Processor
              </button>
            </div>

            {selectedProcessors.length === 0 ? (
              <div className="create-floor__processor-empty">
                <p>No processors added yet.</p>
              </div>
            ) : (
              <ul className="create-floor__processor-list">
                {selectedProcessors.map((processor) => (
                  <CreateFloorProcessorCard
                    key={processor.id}
                    processor={processor}
                    onRemove={removeProcessor}
                    onAreaIdsUploaded={handleProcessorAreaIds}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>

        {saveError ? (
          <p className="create-floor__form-error" role="alert">
            {saveError}
          </p>
        ) : null}

        <div className="create-floor__footer">
          <button type="button" className="create-floor__cancel" onClick={handleCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="create-floor__save"
            onClick={handleSave}
            disabled={isSaving}
          >
            {isSaving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      <SelectProcessorsDialog
        open={isProcessorDialogOpen}
        onClose={() => setIsProcessorDialogOpen(false)}
        onAdd={handleAddProcessors}
        excludeIds={selectedProcessors.map((processor) => processor.id)}
      />
    </>
  )
}

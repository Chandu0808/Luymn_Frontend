import { useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Plus } from "lucide-react"
import { createFloor } from "../../api/floors"
import { getCrudToast } from "../../lib/actionMessages"
import { getSettingsSectionPath } from "../../lib/settingsRoute"
import type { HandshakedProcessor } from "../../types/processor"
import { CreateFloorProcessorCard } from "./CreateFloorProcessorCard"
import { SelectProcessorsDialog } from "./SelectProcessorsDialog"

export function CreateFloorPanel() {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [floorName, setFloorName] = useState("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectedProcessors, setSelectedProcessors] = useState<HandshakedProcessor[]>([])
  const [isProcessorDialogOpen, setIsProcessorDialogOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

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
    if (!selectedFile) {
      setSaveError("Floor document is required")
      return
    }
    if (
      selectedProcessors.length > 0 &&
      selectedProcessors.every((processor) => (processor.areaIds?.length ?? 0) === 0)
    ) {
      setSaveError("Upload area coordinates for each processor before saving")
      return
    }

    setIsSaving(true)
    setSaveError(null)
    try {
      await createFloor({
        floorName: floorName.trim(),
        floorPlan: selectedFile,
        processors: selectedProcessors,
      })
      navigate(getSettingsSectionPath("floor"), {
        state: { actionToast: getCrudToast("Floor", "created") },
      })
    } catch (saveErr) {
      setSaveError(saveErr instanceof Error ? saveErr.message : "Failed to create floor")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <div className="create-floor">
        <div className="create-floor__intro">
          <h2 className="create-floor__title">Create Floor</h2>
          <p className="create-floor__subtitle">
            Add a floor plan PDF and assign processors with area coordinates.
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
              <span className="create-floor__label">Floor document (PDF)</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="create-floor__file-input"
                onChange={handleFileChange}
                aria-label="Upload floor document PDF"
              />
              <button
                type="button"
                className="create-floor__upload-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <Plus size={16} strokeWidth={2.5} />
                Upload floor document
              </button>
            </div>

            <div className="create-floor__preview">
              {selectedFile ? (
                <p className="create-floor__preview-name">{selectedFile.name}</p>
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

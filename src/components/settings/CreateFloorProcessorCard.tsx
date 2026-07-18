import { useRef, useState } from "react"
import { CheckCircle2, Download, Trash2, Upload } from "lucide-react"
import {
  downloadProcessorAreasCsv,
  uploadProcessorAreaCoordinates,
  validateAreaCoordinatesCsv,
} from "../../api/processors"
import type { HandshakedProcessor } from "../../types/processor"

interface CreateFloorProcessorCardProps {
  processor: HandshakedProcessor
  onRemove: (id: number) => void
  onAreaIdsUploaded: (processorId: number, areaIds: number[]) => void
}

export function CreateFloorProcessorCard({
  processor,
  onRemove,
  onAreaIdsUploaded,
}: CreateFloorProcessorCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDownloadingAreas, setIsDownloadingAreas] = useState(false)
  const [isUploadingCoords, setIsUploadingCoords] = useState(false)
  const [coordinatesUploaded, setCoordinatesUploaded] = useState(
    () => (processor.areaIds?.length ?? 0) > 0,
  )
  const [actionError, setActionError] = useState<string | null>(null)

  const handleDownloadAreas = async () => {
    setIsDownloadingAreas(true)
    setActionError(null)
    try {
      await downloadProcessorAreasCsv(processor.id)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Failed to download areas")
    } finally {
      setIsDownloadingAreas(false)
    }
  }

  const handleAreaCoordinatesChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    setIsUploadingCoords(true)
    setActionError(null)
    setCoordinatesUploaded(false)
    try {
      const csvText = await file.text()
      const validationError = validateAreaCoordinatesCsv(csvText, processor.id)
      if (validationError) {
        throw new Error(validationError)
      }

      const areaIds = await uploadProcessorAreaCoordinates(file)
      if (areaIds.length === 0) {
        throw new Error("No areas were imported from the coordinates file")
      }
      onAreaIdsUploaded(processor.id, areaIds)
      setCoordinatesUploaded(true)
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Failed to upload area coordinates",
      )
    } finally {
      setIsUploadingCoords(false)
    }
  }

  return (
    <li className="create-floor__processor-item">
      <div className="create-floor__processor-item-top">
        <button
          type="button"
          className="create-floor__processor-remove"
          onClick={() => onRemove(processor.id)}
          aria-label={`Remove ${processor.label}`}
        >
          <Trash2 size={16} strokeWidth={2} />
        </button>
        <span className="create-floor__processor-label">{processor.label}</span>
      </div>

      <div className="create-floor__processor-actions">
        <button
          type="button"
          className="create-floor__processor-action"
          onClick={handleDownloadAreas}
          disabled={isDownloadingAreas || isUploadingCoords}
        >
          <Download size={14} strokeWidth={2.5} />
          {isDownloadingAreas ? "Downloading..." : "Areas"}
        </button>
        <button
          type="button"
          className="create-floor__processor-action"
          onClick={() => fileInputRef.current?.click()}
          disabled={isDownloadingAreas || isUploadingCoords}
        >
          <Upload size={14} strokeWidth={2.5} />
          {isUploadingCoords ? "Uploading..." : "Area Coordinates"}
        </button>
        {coordinatesUploaded ? (
          <span
            className="create-floor__processor-upload-success"
            title="Area coordinates uploaded"
            aria-label="Area coordinates uploaded successfully"
          >
            <CheckCircle2 size={18} strokeWidth={2.25} />
          </span>
        ) : null}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="create-floor__file-input"
          onChange={handleAreaCoordinatesChange}
          aria-label={`Upload area coordinates for ${processor.label}`}
        />
      </div>

      {actionError ? (
        <p className="create-floor__processor-error" role="alert">
          {actionError}
        </p>
      ) : null}
    </li>
  )
}

import { useCallback, useEffect, useState } from "react"
import { Cpu, Plus, RefreshCw, Search } from "lucide-react"
import {
  addProcessorByIp,
  discoverProcessors,
  fetchAllProcessors,
  pingProcessor,
  runProcessorHandshake,
  toggleProcessorHandshakeStatus,
} from "../../api/processors"
import type { ProcessorTableRow } from "../../types/processor"
import { AddProcessorByIpDialog } from "./AddProcessorByIpDialog"

export function ProcessorsPanel() {
  const [processors, setProcessors] = useState<ProcessorTableRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [isDiscovering, setIsDiscovering] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isAddingByIp, setIsAddingByIp] = useState(false)
  const [busyProcessorId, setBusyProcessorId] = useState<number | null>(null)
  const [busyAction, setBusyAction] = useState<"toggle" | "handshake" | "ping" | null>(null)

  const loadProcessors = useCallback(async (showLoading = true) => {
    if (showLoading) setIsLoading(true)
    setError(null)
    try {
      const result = await fetchAllProcessors()
      setProcessors(result)
    } catch (loadError) {
      setProcessors([])
      setError(loadError instanceof Error ? loadError.message : "Failed to load processors")
    } finally {
      if (showLoading) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProcessors()
  }, [loadProcessors])

  const handleDiscover = async () => {
    setIsDiscovering(true)
    setActionMessage(null)
    setError(null)
    try {
      await discoverProcessors()
      await loadProcessors(false)
      setActionMessage("Processor discovery completed.")
    } catch (discoverError) {
      setError(discoverError instanceof Error ? discoverError.message : "Discovery failed")
    } finally {
      setIsDiscovering(false)
    }
  }

  const handleRefresh = async () => {
    setIsRefreshing(true)
    setActionMessage(null)
    try {
      await loadProcessors(false)
    } finally {
      setIsRefreshing(false)
    }
  }

  const handleAddByIp = async (ipv4: string) => {
    setIsAddingByIp(true)
    setError(null)
    try {
      await addProcessorByIp(ipv4)
      setIsAddDialogOpen(false)
      await loadProcessors(false)
      setActionMessage(`Processor ${ipv4} added.`)
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : "Failed to add processor")
    } finally {
      setIsAddingByIp(false)
    }
  }

  const handleToggleStatus = async (processor: ProcessorTableRow) => {
    if (processor.handshakeStatus === null) return

    setBusyProcessorId(processor.id)
    setBusyAction("toggle")
    setError(null)
    try {
      const nextStatus = await toggleProcessorHandshakeStatus(processor.id)
      setProcessors((prev) =>
        prev.map((row) =>
          row.id === processor.id ? { ...row, handshakeStatus: nextStatus } : row,
        ),
      )
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "Failed to update status")
    } finally {
      setBusyProcessorId(null)
      setBusyAction(null)
    }
  }

  const handleHandshake = async (processor: ProcessorTableRow) => {
    setBusyProcessorId(processor.id)
    setBusyAction("handshake")
    setError(null)
    setActionMessage("Handshake started. Press the button on the processor within 120 seconds.")
    try {
      await runProcessorHandshake(processor.id)
      await loadProcessors(false)
      setActionMessage(`Handshake completed for ${processor.ipv4}.`)
    } catch (handshakeError) {
      setError(handshakeError instanceof Error ? handshakeError.message : "Handshake failed")
      setActionMessage(null)
    } finally {
      setBusyProcessorId(null)
      setBusyAction(null)
    }
  }

  const handlePing = async (processor: ProcessorTableRow) => {
    setBusyProcessorId(processor.id)
    setBusyAction("ping")
    setError(null)
    try {
      await pingProcessor(processor.id)
      setActionMessage(`Ping terminal opened for ${processor.ipv4}.`)
    } catch (pingError) {
      setError(pingError instanceof Error ? pingError.message : "Ping failed")
    } finally {
      setBusyProcessorId(null)
      setBusyAction(null)
    }
  }

  return (
    <>
      <div className="settings-processors">
        <div className="settings-processors__header">
          <div className="settings-processors__title-wrap">
            <Cpu size={20} strokeWidth={1.75} className="settings-processors__title-icon" />
            <div>
              <h2 className="settings-processors__title">Processors</h2>
              <p className="settings-processors__description">
                Discover, handshake, and manage Lutron processors on the network.
              </p>
            </div>
          </div>
          <div className="settings-processors__actions">
            <button
              type="button"
              className="settings-processors__btn settings-processors__btn--primary"
              onClick={handleDiscover}
              disabled={isDiscovering || isRefreshing}
            >
              <Search size={15} strokeWidth={2} />
              {isDiscovering ? "Discovering..." : "Discover Processor"}
            </button>
            <button
              type="button"
              className="settings-processors__btn settings-processors__btn--primary"
              onClick={() => setIsAddDialogOpen(true)}
              disabled={isDiscovering || isRefreshing}
            >
              <Plus size={15} strokeWidth={2.5} />
              Add by IP
            </button>
            <button
              type="button"
              className="settings-processors__btn settings-processors__btn--secondary"
              onClick={handleRefresh}
              disabled={isDiscovering || isRefreshing}
            >
              <RefreshCw size={15} strokeWidth={2} />
              {isRefreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        {actionMessage ? (
          <p className="settings-processors__banner settings-processors__banner--info">{actionMessage}</p>
        ) : null}

        <div className="settings-processors__table-wrap">
          {isLoading ? (
            <p className="settings-processors__status">Loading processors...</p>
          ) : error ? (
            <p className="settings-processors__status settings-processors__status--error">{error}</p>
          ) : processors.length === 0 ? (
            <p className="settings-processors__status">
              No processors found. Use Discover Processor or Add by IP.
            </p>
          ) : (
            <table className="settings-processors__table">
              <thead>
                <tr>
                  <th scope="col">SL.NO</th>
                  <th scope="col">IPv4</th>
                  <th scope="col">System</th>
                  <th scope="col">Serial</th>
                  <th scope="col">Handshake status</th>
                  <th scope="col">Handshake</th>
                  <th scope="col">Ping</th>
                </tr>
              </thead>
              <tbody>
                {processors.map((processor, index) => {
                  const isRowBusy = busyProcessorId === processor.id
                  const toggleDisabled =
                    processor.handshakeStatus === null || (isRowBusy && busyAction === "toggle")

                  return (
                    <tr key={processor.id}>
                      <td className="settings-processors__index">{index + 1}</td>
                      <td>{processor.ipv4}</td>
                      <td>{processor.system}</td>
                      <td>{processor.serial}</td>
                      <td>
                        <label className="settings-processors__toggle">
                          <input
                            type="checkbox"
                            className="settings-processors__toggle-input"
                            checked={processor.handshakeStatus === true}
                            disabled={toggleDisabled}
                            onChange={() => handleToggleStatus(processor)}
                          />
                          <span className="settings-processors__toggle-track" />
                        </label>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="settings-processors__row-btn settings-processors__row-btn--primary"
                          onClick={() => handleHandshake(processor)}
                          disabled={isRowBusy && busyAction === "handshake"}
                        >
                          {isRowBusy && busyAction === "handshake" ? "..." : "Handshake"}
                        </button>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="settings-processors__row-btn settings-processors__row-btn--secondary"
                          onClick={() => handlePing(processor)}
                          disabled={isRowBusy && busyAction === "ping"}
                        >
                          {isRowBusy && busyAction === "ping" ? "..." : "Ping"}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <AddProcessorByIpDialog
        open={isAddDialogOpen}
        isSubmitting={isAddingByIp}
        onClose={() => setIsAddDialogOpen(false)}
        onSubmit={handleAddByIp}
      />
    </>
  )
}

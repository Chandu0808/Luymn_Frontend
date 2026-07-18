import { Eye, EyeOff, X } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import {
  fetchCurrentUserEmail,
  fetchEmailServerSettings,
  saveEmailServerSettings,
  sendEmailServerTestEmail,
  type EmailServerSettingsRecord,
} from "../../api/emailSettings"
import { ActionSuccessToast } from "../feedback/ActionSuccessToast"
import type { ActionToastContent } from "../../lib/actionMessages"

interface EmailServerDraft {
  serverName: string
  serverEmail: string
  senderName: string
  port: string
  appPassword: string
}

function isValidEmail(value: string): boolean {
  return /\S+@\S+\.\S+/.test(value.trim())
}

function buildDraft(settings: EmailServerSettingsRecord | null): EmailServerDraft {
  return {
    serverName: settings?.serverName ?? "",
    serverEmail: settings?.serverEmail ?? "",
    senderName: settings?.senderName ?? "",
    port: settings ? String(settings.port) : "587",
    appPassword: "",
  }
}

function SendTestEmailDialog({
  open,
  recipient,
  pending,
  errorMessage,
  onRecipientChange,
  onClose,
  onConfirm,
}: {
  open: boolean
  recipient: string
  pending: boolean
  errorMessage: string | null
  onRecipientChange: (value: string) => void
  onClose: () => void
  onConfirm: () => void
}) {
  if (!open) return null

  return createPortal(
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog settings-email__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-email-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="settings-email__dialog-header">
          <h2 id="settings-email-dialog-title" className="floor-dialog__title">
            Send Test Email
          </h2>
          <button
            type="button"
            className="processor-dialog__close"
            onClick={onClose}
            aria-label="Close"
            disabled={pending}
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        <p className="floor-dialog__message settings-email__dialog-message">
          Verify your SMTP configuration by sending a test email.
        </p>

        <label className="settings-email__dialog-field">
          <span className="settings-email__label">Recipient Email Address</span>
          <input
            type="email"
            className="settings-email__input"
            value={recipient}
            onChange={(event) => onRecipientChange(event.target.value)}
            placeholder="alerts@example.com"
            autoFocus
            disabled={pending}
          />
        </label>

        {errorMessage ? <p className="settings-about__error">{errorMessage}</p> : null}

        <div className="floor-dialog__footer">
          <button type="button" className="floor-dialog__cancel" onClick={onClose} disabled={pending}>
            Cancel
          </button>
          <button type="button" className="floor-dialog__confirm" onClick={onConfirm} disabled={pending}>
            {pending ? "Sending..." : "Send Email"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function EmailServerPanel() {
  const [savedSettings, setSavedSettings] = useState<EmailServerSettingsRecord | null>(null)
  const [draft, setDraft] = useState<EmailServerDraft>(() => buildDraft(null))
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null)
  const [testRecipient, setTestRecipient] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isSendingTest, setIsSendingTest] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [testEmailError, setTestEmailError] = useState<string | null>(null)
  const [toast, setToast] = useState<ActionToastContent | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [testDialogOpen, setTestDialogOpen] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setErrorMessage(null)

      try {
        const [settings, userEmail] = await Promise.all([
          fetchEmailServerSettings().catch((error: unknown) => {
            throw error
          }),
          fetchCurrentUserEmail().catch(() => null),
        ])

        if (cancelled) return

        setSavedSettings(settings)
        setDraft(buildDraft(settings))
        setCurrentUserEmail(userEmail)
        setTestRecipient(userEmail ?? settings?.serverEmail ?? "")
      } catch (error) {
        if (cancelled) return
        setSavedSettings(null)
        setDraft(buildDraft(null))
        setCurrentUserEmail(null)
        setTestRecipient("")
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load email server settings",
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [])

  const hasUnsavedChanges = useMemo(() => {
    if (!savedSettings) {
      return Boolean(
        draft.serverName.trim() ||
          draft.serverEmail.trim() ||
          draft.senderName.trim() ||
          draft.port.trim() ||
          draft.appPassword.trim(),
      )
    }

    return (
      draft.serverName.trim() !== savedSettings.serverName.trim() ||
      draft.serverEmail.trim() !== savedSettings.serverEmail.trim() ||
      draft.senderName.trim() !== savedSettings.senderName.trim() ||
      draft.port.trim() !== String(savedSettings.port) ||
      draft.appPassword.trim() !== ""
    )
  }, [draft, savedSettings])

  const canSave =
    !isLoading &&
    !isSaving &&
    draft.serverName.trim() !== "" &&
    draft.serverEmail.trim() !== "" &&
    draft.senderName.trim() !== "" &&
    draft.port.trim() !== "" &&
    draft.appPassword.trim() !== ""

  function updateDraft<K extends keyof EmailServerDraft>(key: K, value: EmailServerDraft[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }))
    setErrorMessage(null)
  }

  function validateDraft(): string | null {
    if (!draft.serverName.trim()) return "SMTP server name is required."
    if (!draft.serverEmail.trim()) return "Sender email is required."
    if (!isValidEmail(draft.serverEmail)) return "Enter a valid sender email address."
    if (!draft.senderName.trim()) return "Sender name is required."
    if (!draft.port.trim()) return "Port is required."

    const port = Number(draft.port)
    if (!Number.isInteger(port) || port <= 0) return "Enter a valid SMTP port."

    if (!draft.appPassword.trim()) return "Enter app password to save email settings."
    return null
  }

  async function handleSave() {
    const validationError = validateDraft()
    if (validationError) {
      setErrorMessage(validationError)
      return
    }

    setIsSaving(true)
    setErrorMessage(null)

    try {
      const saved = await saveEmailServerSettings({
        serverName: draft.serverName.trim(),
        serverEmail: draft.serverEmail.trim(),
        senderName: draft.senderName.trim(),
        port: Number(draft.port),
        appPassword: draft.appPassword,
      })

      setSavedSettings(saved)
      setDraft(buildDraft(saved))
      setTestRecipient(currentUserEmail ?? saved.serverEmail)
      setToast({
        title: "SMTP Settings Saved Successfully!",
        message: "All the changes are successfully saved.",
      })
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to save email settings")
    } finally {
      setIsSaving(false)
    }
  }

  function handleOpenTestDialog() {
    if (!savedSettings) {
      setErrorMessage("Save SMTP settings before sending a test email.")
      return
    }

    if (hasUnsavedChanges) {
      setErrorMessage("Save your latest SMTP changes before sending a test email.")
      return
    }

    setTestEmailError(null)
    setTestRecipient(currentUserEmail ?? savedSettings.serverEmail)
    setTestDialogOpen(true)
  }

  async function handleSendTestEmail() {
    if (!isValidEmail(testRecipient)) {
      setTestEmailError("Enter a valid recipient email address.")
      return
    }

    setIsSendingTest(true)
    setTestEmailError(null)

    try {
      await sendEmailServerTestEmail(testRecipient.trim())
      setTestDialogOpen(false)
      setToast({
        title: "Test Email Sent Successfully!",
        message: "Check your inbox to verify delivery.",
      })
    } catch (error) {
      setTestEmailError(error instanceof Error ? error.message : "Failed to send test email")
    } finally {
      setIsSendingTest(false)
    }
  }

  return (
    <>
      <section className="settings-email">
        <div className="settings-email__card">
          <div className="settings-email__intro">
            <h2 className="settings-about__title">Email Server</h2>
            <p className="settings-about__description">
              Configure SMTP settings for system emails, alerts and notifications.
            </p>
          </div>

          {errorMessage ? <p className="settings-about__error">{errorMessage}</p> : null}
          {isLoading ? <p className="settings-floor__status">Loading email server settings...</p> : null}

          <div className="settings-email__grid">
            <label className="settings-email__field">
              <span className="settings-email__label">SMTP Server Name *</span>
              <input
                type="text"
                className="settings-email__input"
                value={draft.serverName}
                onChange={(event) => updateDraft("serverName", event.target.value)}
                placeholder="smtp.example.com"
                disabled={isLoading || isSaving || isSendingTest}
              />
            </label>

            <label className="settings-email__field">
              <span className="settings-email__label">Sender Email *</span>
              <input
                type="email"
                className="settings-email__input"
                value={draft.serverEmail}
                onChange={(event) => updateDraft("serverEmail", event.target.value)}
                placeholder="alerts@example.com"
                disabled={isLoading || isSaving || isSendingTest}
              />
            </label>

            <label className="settings-email__field">
              <span className="settings-email__label">Sender Name *</span>
              <input
                type="text"
                className="settings-email__input"
                value={draft.senderName}
                onChange={(event) => updateDraft("senderName", event.target.value)}
                placeholder="Workspace Name"
                disabled={isLoading || isSaving || isSendingTest}
              />
            </label>

            <label className="settings-email__field">
              <span className="settings-email__label">Port *</span>
              <input
                type="text"
                inputMode="numeric"
                className="settings-email__input"
                value={draft.port}
                onChange={(event) => updateDraft("port", event.target.value.replace(/[^\d]/g, ""))}
                placeholder="587"
                disabled={isLoading || isSaving || isSendingTest}
              />
            </label>

            <label className="settings-email__field settings-email__field--full">
              <span className="settings-email__label">Password *</span>
              <span className="settings-email__password-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  className="settings-email__input settings-email__input--password"
                  value={draft.appPassword}
                  onChange={(event) => updateDraft("appPassword", event.target.value)}
                  placeholder={savedSettings ? "••••••••••" : "Enter app password"}
                  disabled={isLoading || isSaving || isSendingTest}
                />
                <button
                  type="button"
                  className="settings-email__password-toggle"
                  onClick={() => setShowPassword((previous) => !previous)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  disabled={isLoading || isSaving || isSendingTest}
                >
                  {showPassword ? <EyeOff size={15} strokeWidth={2} /> : <Eye size={15} strokeWidth={2} />}
                </button>
              </span>
            </label>
          </div>

          <div className="settings-email__actions">
            <button
              type="button"
              className="settings-about__save"
              onClick={handleSave}
              disabled={!canSave}
            >
              {isSaving ? "Saving..." : "Save Settings"}
            </button>
            <button
              type="button"
              className="settings-email__test-btn"
              onClick={handleOpenTestDialog}
              disabled={isLoading || isSaving || isSendingTest || !savedSettings}
            >
              Send Test Email
            </button>
          </div>
        </div>
      </section>

      <SendTestEmailDialog
        open={testDialogOpen}
        recipient={testRecipient}
        pending={isSendingTest}
        errorMessage={testEmailError}
        onRecipientChange={(value) => {
          setTestRecipient(value)
          setTestEmailError(null)
        }}
        onClose={() => {
          if (isSendingTest) return
          setTestDialogOpen(false)
          setTestEmailError(null)
        }}
        onConfirm={handleSendTestEmail}
      />

      <ActionSuccessToast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

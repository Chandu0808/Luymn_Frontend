import { authGet, authPost } from "./client"

interface EmailServerSettingsApiItem {
  id: number
  server_name: string
  port: number
  server_email: string
  sender_name: string
}

interface SaveEmailServerSettingsResponse extends EmailServerSettingsApiItem {
  app_password: string
}

export interface EmailServerSettingsRecord {
  id: number
  serverName: string
  port: number
  serverEmail: string
  senderName: string
}

export interface SaveEmailServerSettingsInput {
  serverName: string
  port: number
  serverEmail: string
  senderName: string
  appPassword: string
}

function mapEmailSettings(item: EmailServerSettingsApiItem): EmailServerSettingsRecord {
  return {
    id: item.id,
    serverName: item.server_name,
    port: item.port,
    serverEmail: item.server_email,
    senderName: item.sender_name,
  }
}

export async function fetchEmailServerSettings(): Promise<EmailServerSettingsRecord | null> {
  const response = await authGet<EmailServerSettingsApiItem[]>("/email/list")
  if (!Array.isArray(response) || response.length === 0) return null
  return mapEmailSettings(response[0])
}

export async function saveEmailServerSettings(
  input: SaveEmailServerSettingsInput,
): Promise<EmailServerSettingsRecord> {
  const response = await authPost<SaveEmailServerSettingsResponse>("/email/create", {
    server_name: input.serverName,
    port: input.port,
    server_email: input.serverEmail,
    sender_name: input.senderName,
    app_password: input.appPassword,
  })

  return mapEmailSettings(response)
}

export async function sendEmailServerTestEmail(toEmail: string): Promise<void> {
  await authPost<{ status?: string; message?: string }>("/email/send-test-email", {
    to_email: toEmail,
    subject: "SMTP Configuration Test",
  })
}

export async function fetchCurrentUserEmail(): Promise<string | null> {
  const profile = await authGet<{ email?: string }>("/auth/me")
  return profile.email?.trim() || null
}

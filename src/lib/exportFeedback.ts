export type ExportFeedbackAction = "download" | "email"

export const EXPORT_FEEDBACK_MESSAGES: Record<
  ExportFeedbackAction,
  { title: string; message: string }
> = {
  email: {
    title: "Email sent successfully!",
    message: "Report delivered to your email.",
  },
  download: {
    title: "Report downloaded successfully!",
    message: "Your export file has been saved to this device.",
  },
}

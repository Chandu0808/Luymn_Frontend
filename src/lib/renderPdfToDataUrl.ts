import { getStoredToken } from "./authSession"

export interface RenderedPdfPage {
  dataUrl: string
  width: number
  height: number
}

let pdfjsReady: Promise<typeof import("pdfjs-dist")> | null = null
const renderTasks = new Map<string, Promise<RenderedPdfPage>>()
const failedUrls = new Set<string>()

async function loadPdfJs() {
  if (!pdfjsReady) {
    pdfjsReady = (async () => {
      const pdfjs = await import("pdfjs-dist")
      const workerModule = await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
      pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default
      return pdfjs
    })()
  }

  return pdfjsReady
}

export function clearPdfRenderCache(url?: string): void {
  if (url) {
    renderTasks.delete(url)
    failedUrls.delete(url)
    return
  }

  renderTasks.clear()
  failedUrls.clear()
}

export async function renderPdfToDataUrl(
  url: string,
  scale = 2,
): Promise<RenderedPdfPage> {
  if (failedUrls.has(url)) {
    throw new Error("Unable to load PDF (404)")
  }

  const inflight = renderTasks.get(url)
  if (inflight) return inflight

  const task = (async () => {
    const { getDocument } = await loadPdfJs()
    const token = getStoredToken()
    const response = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!response.ok) {
      if (response.status === 404) {
        failedUrls.add(url)
      }
      throw new Error(`Unable to load PDF (${response.status})`)
    }

    const pdf = await getDocument({ data: await response.arrayBuffer() }).promise
    const page = await pdf.getPage(1)
    const baseViewport = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement("canvas")
    canvas.width = viewport.width
    canvas.height = viewport.height
    const context = canvas.getContext("2d")
    if (!context) throw new Error("Unable to render PDF")

    await page.render({ canvasContext: context, viewport }).promise

    return {
      dataUrl: canvas.toDataURL("image/png"),
      width: baseViewport.width,
      height: baseViewport.height,
    }
  })()

  renderTasks.set(url, task)

  try {
    return await task
  } finally {
    renderTasks.delete(url)
  }
}

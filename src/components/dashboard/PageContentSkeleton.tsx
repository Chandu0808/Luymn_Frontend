import { WidgetBodySkeleton } from "./WidgetBodySkeleton"

export function PageContentSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading page">
      <WidgetBodySkeleton className="h-24" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <WidgetBodySkeleton className="h-52" />
        <WidgetBodySkeleton className="h-52" />
      </div>
      <WidgetBodySkeleton className="h-72" />
    </div>
  )
}

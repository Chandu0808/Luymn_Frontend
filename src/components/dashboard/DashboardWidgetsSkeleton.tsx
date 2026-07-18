export function DashboardWidgetsSkeleton({ widgetCount = 4 }: { widgetCount?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading dashboard widgets">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {Array.from({ length: widgetCount }).map((_, index) => (
          <div
            key={index}
            className="dashboard-card h-52 animate-pulse bg-[#F3F4F6]"
          />
        ))}
      </div>
      <div className="dashboard-card h-72 animate-pulse bg-[#F3F4F6]" />
    </div>
  )
}

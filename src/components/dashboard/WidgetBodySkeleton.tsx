export function WidgetBodySkeleton({ className = "h-48" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-[#F3F4F6] ${className}`}
      aria-hidden="true"
    />
  )
}

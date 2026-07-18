import { EnergyExportButton } from "../dashboard/energy/EnergyExportButton"

interface ActivityReportPageHeaderProps {
  exportDisabled?: boolean
  exportLoading?: boolean
  onDownload: () => void | Promise<void>
  onEmail: () => void | Promise<void>
}

export function ActivityReportPageHeader({
  exportDisabled = false,
  exportLoading = false,
  onDownload,
  onEmail,
}: ActivityReportPageHeaderProps) {
  return (
    <div className="energy-tab-header activity-report-page-header">
      <div className="activity-report-page-header__top">
        <div className="energy-tab-header__intro activity-report-page-header__intro">
          <h1 className="energy-tab-header__title">
            <span className="energy-tab-header__title-main">Activity Report</span>
            <span className="energy-tab-header__title-sep"> – </span>
            <span className="energy-tab-header__title-sub">Who did What, When</span>
          </h1>
          <p className="activity-report-page-header__subtitle">
            A complete audit trail of every system and user action with a complete, exportable audit
            trail.
          </p>
        </div>

        <EnergyExportButton
          disabled={exportDisabled}
          isLoading={exportLoading}
          onDownload={onDownload}
          onEmail={onEmail}
        />
      </div>
    </div>
  )
}

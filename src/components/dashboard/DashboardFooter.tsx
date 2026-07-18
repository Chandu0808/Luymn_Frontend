import lutronLogo from "../../assets/lutron-logo.png"

export function DashboardFooter() {
  return (
    <footer className="dashboard-footer">
      <div className="dashboard-footer__brand">
        <span className="dashboard-footer__title">Lumyn</span>
        <span className="dashboard-footer__tagline">Light. Data. Decisions.</span>
      </div>

      <div className="dashboard-footer__powered">
        <span className="dashboard-footer__label">Powered by:</span>
        <img src={lutronLogo} alt="Lutron" className="dashboard-footer__logo" />
      </div>
    </footer>
  )
}

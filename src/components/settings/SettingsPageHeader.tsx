export function SettingsPageHeader() {
  return (
    <div className="settings-page-header">
      <h1 className="settings-page-header__title">
        <span className="settings-page-header__title-main">Settings</span>
        <span className="settings-page-header__title-sep"> - </span>
        <span className="settings-page-header__title-sub">Workspace Controls &amp; Preferences</span>
      </h1>
      <p className="settings-page-header__subtitle">
        System configuration, branding, and theme for this workspace.
      </p>
    </div>
  )
}

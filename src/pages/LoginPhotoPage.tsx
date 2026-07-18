import { ClientWorkspaceLogo } from "../components/login/photo/ClientWorkspaceLogo"
import { WelcomeSectionPhoto } from "../components/login/photo/WelcomeSectionPhoto"
import { LoginPhotoCard } from "../components/login/photo/LoginPhotoCard"
import { WorkspaceBadgePhoto } from "../components/login/photo/WorkspaceBadgePhoto"
import { LoginThemeToggle } from "../components/login/LoginThemeToggle"
import loginPhotoBg from "../assets/login-photo-bg.png"
import { loginPhotoTokens } from "../styles/loginPhotoTokens"
import { useWorkspaceBranding } from "../hooks/useWorkspaceBranding"

export function LoginPhotoPage() {
  const { layout } = loginPhotoTokens
  const { label } = useWorkspaceBranding()

  return (
    <div className="login-photo-page relative min-h-screen w-full overflow-x-hidden">
      <div
        aria-hidden="true"
        className="login-photo-page__background login-photo-page__background--backdrop"
        style={{ backgroundImage: `url(${loginPhotoBg})` }}
      />
      <div
        aria-hidden="true"
        className="login-photo-page__background login-photo-page__background--photo"
        style={{ backgroundImage: `url(${loginPhotoBg})` }}
      />

      <div
        className="fixed inset-0 z-[1] lg:hidden"
        style={{
          background:
            "linear-gradient(to bottom, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.08) 45%, rgba(0,0,0,0.08) 100%)",
        }}
        aria-hidden="true"
      />

      <div
        className="fixed inset-0 z-[1] hidden lg:block"
        style={{
          background:
            "linear-gradient(to right, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0.03) 55%, rgba(0,0,0,0.0) 100%)",
        }}
        aria-hidden="true"
      />

      <LoginThemeToggle />
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1440px] flex-col lg:flex-row">
        {/* Desktop left */}
        <div className="relative hidden w-full flex-col lg:flex lg:w-1/2 lg:px-12 lg:pb-10 xl:pl-20 xl:pr-12">
          <div className="flex flex-1 flex-col justify-start pt-[10vh] xl:pt-[14vh]">
            <ClientWorkspaceLogo />
            <div className="mt-3 sm:mt-4">
              <WelcomeSectionPhoto />
            </div>
          </div>
          <div
            className="absolute left-6 sm:left-8 lg:left-12 xl:left-20"
            style={{ bottom: layout.badgeBottom }}
          >
            <WorkspaceBadgePhoto label={label} />
          </div>
        </div>

        {/* Mobile & tablet stacked */}
        <div className="flex w-full flex-col lg:hidden">
          <div className="px-4 pb-6 pt-8 sm:px-6 sm:pt-10 md:px-10">
            <ClientWorkspaceLogo />
            <div className="mt-6 sm:mt-8">
              <WelcomeSectionPhoto />
            </div>
          </div>
          <div className="flex w-full justify-center px-4 py-6 sm:px-6 sm:py-8 md:px-10">
            <LoginPhotoCard />
          </div>
          <div className="px-4 pb-8 sm:px-6 md:px-10">
            <WorkspaceBadgePhoto label={label} />
          </div>
        </div>

        {/* Desktop right */}
        <div className="hidden w-full items-center justify-center px-6 py-10 lg:flex lg:w-1/2 lg:justify-end lg:px-12 xl:pr-20">
          <LoginPhotoCard />
        </div>
      </div>
    </div>
  )
}

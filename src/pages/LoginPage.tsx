import { WelcomeSection } from "../components/login/WelcomeSection"
import { LoginCard } from "../components/login/LoginCard"
import { WorkspaceBadge } from "../components/login/WorkspaceBadge"
import { LoginThemeToggle } from "../components/login/LoginThemeToggle"
import { loginTokens } from "../styles/loginTokens"
import { useWorkspaceBranding } from "../hooks/useWorkspaceBranding"

export function LoginPage() {
  const { layout } = loginTokens
  const { label } = useWorkspaceBranding()

  return (
    <div className="relative min-h-screen overflow-x-hidden lumyn-bg">
      <LoginThemeToggle />
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1440px] flex-col lg:flex-row">
        {/* Desktop left */}
        <div className="relative hidden w-full flex-col lg:flex lg:w-1/2 lg:px-12 lg:pb-10 xl:pl-20 xl:pr-12">
          <div className="flex flex-1 flex-col justify-start pt-[10vh] xl:pt-[14vh]">
            <WelcomeSection />
          </div>
          <div
            className="absolute left-6 sm:left-8 lg:left-12 xl:left-20"
            style={{ bottom: layout.badgeBottom }}
          >
            <WorkspaceBadge label={label} />
          </div>
        </div>

        {/* Mobile & tablet stacked */}
        <div className="flex w-full flex-col lg:hidden">
          <div className="px-4 pb-6 pt-8 sm:px-6 sm:pt-10 md:px-10">
            <WelcomeSection />
          </div>
          <div className="flex w-full justify-center px-4 py-6 sm:px-6 sm:py-8 md:px-10">
            <LoginCard />
          </div>
          <div className="px-4 pb-8 sm:px-6 md:px-10">
            <WorkspaceBadge label={label} />
          </div>
        </div>

        {/* Desktop right */}
        <div className="hidden w-full items-center justify-center px-6 py-10 lg:flex lg:w-1/2 lg:justify-end lg:px-12 xl:pr-20">
          <LoginCard />
        </div>
      </div>
    </div>
  )
}

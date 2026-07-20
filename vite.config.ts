import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { isSettingsSpaNavigationPath } from './src/lib/settingsRoute'

const API_TARGET = 'http://127.0.0.1:8000'

/** React Router page paths — must stay in sync with App.tsx */
const SPA_EXACT_ROUTES = new Set([
  '/login',
  '/login-1',
  '/change-password',
  '/dashboard',
  '/dashboard/energy',
  '/dashboard/space-utilisation',
  '/dashboard/alerts',
  '/floor-plan',
  '/floor-plan/area-group/new',
  '/schedules',
  '/schedules/new',
  '/schedules/edit',
  '/quick-controls',
  '/quick-controls/new',
  '/quick-controls/edit',
  '/activity-report',
  '/workspace',
  '/settings',
  '/settings/floor/new',
  '/maintenance',
])

function requestPath(url: string | undefined): string {
  return (url ?? '').split('?')[0]
}

function isSpaNavigationPath(path: string): boolean {
  if (SPA_EXACT_ROUTES.has(path)) return true
  if (path.startsWith('/floor-plan/')) return true
  if (isSettingsSpaNavigationPath(path)) return true
  if (path === '/schedules' || path.startsWith('/schedules/')) return true
  if (path === '/quick-controls' || path.startsWith('/quick-controls/')) return true
  if (path === '/activity-report' || path.startsWith('/activity-report/')) return true
  if (path === '/help' || path.startsWith('/help/')) return true
  if (path === '/workspace' || path.startsWith('/workspace/')) return true
  return false
}

function apiProxy() {
  return {
    target: API_TARGET,
    bypass(req: { url?: string; method?: string }) {
      const path = requestPath(req.url)
      const method = (req.method ?? 'GET').toUpperCase()
      // API writes (POST/PUT/PATCH/DELETE) must always reach the backend.
      if (method !== 'GET') return
      if (isSpaNavigationPath(path)) {
        return '/index.html'
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
    proxy: {
      '/auth': apiProxy(),
      '/dashboard': apiProxy(),
      '/home': apiProxy(),
      '/floor': apiProxy(),
      '/alert': apiProxy(),
      '/schedule': apiProxy(),
      '/quick_control': apiProxy(),
      '/activity_report': apiProxy(),
      '/processor': apiProxy(),
      '/processor_discovery': apiProxy(),
      '/area': apiProxy(),
      '/area_group': apiProxy(),
      '/setting': apiProxy(),
      '/settings': apiProxy(),
      '/users': apiProxy(),
      '/widgets': apiProxy(),
      '/email': apiProxy(),
      '/help': apiProxy(),
      '/fofp': apiProxy(),
      '/theme': apiProxy(),
      '/config': apiProxy(),
      '/occupancy': apiProxy(),
      '/exports': apiProxy(),
      '/logo_image': apiProxy(),
      '/background_image': apiProxy(),
      '/floor_plans': apiProxy(),
      '/help_files': apiProxy(),
    },
  },
})

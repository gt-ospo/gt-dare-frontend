import { useState, useEffect, useCallback } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  RectangleGroupIcon,
  ChatBubbleLeftIcon,
  FolderOpenIcon,
  QuestionMarkCircleIcon,
  Cog8ToothIcon,
  CreditCardIcon,
  AcademicCapIcon,
  BeakerIcon,
  BookOpenIcon,
  ArrowTopRightOnSquareIcon,
  RectangleStackIcon,
  Square2StackIcon,
} from '@heroicons/react/24/outline'
import { ChevronLeftIcon } from '@heroicons/react/20/solid'
import { TooltipProvider } from '../ui/tooltip'
import { useCanAccessResearch } from '@/hooks/useCanAccessResearch'
import { useFeatureFlag } from '@/hooks/useFeatureFlag'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import {
  openConversationTour,
  openPageTour,
} from '@/redux/conversationTourSlice'
import { openFeedback } from '@/redux/feedbackSlice'
import {
  AGENT_TEMPLATES_PATH, INTEGRATIONS_PATH, MEMORY_PATH,
  PROMPT_TEMPLATES_PATH, SETTINGS_PATH, TEMPLATES_PATH,
} from '@/routes/paths'
import { UsersIcon } from '@heroicons/react/24/outline'
import { getTourPageKeyFromPath } from '@/components/ConversationTour/tourRoutes'
import {
  isResearchToolsEnabled,
  researchToolsSignInUrl,
} from '@/utils/researchTools'

const PromptsIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    xmlns='http://www.w3.org/2000/svg'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='2'
    strokeLinecap='round'
    strokeLinejoin='round'
    {...props}
  >
    <polyline points='4 17 10 11 4 5' />
    <line x1='12' x2='20' y1='19' y2='19' />
  </svg>
)

const WorkflowsIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    xmlns='http://www.w3.org/2000/svg'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='2'
    strokeLinecap='round'
    strokeLinejoin='round'
    {...props}
  >
    <rect x='16' y='16' width='6' height='6' rx='1' />
    <rect x='2' y='16' width='6' height='6' rx='1' />
    <rect x='9' y='2' width='6' height='6' rx='1' />
    <path d='M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3' />
    <path d='M12 12V8' />
  </svg>
)

const AgentsIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    xmlns='http://www.w3.org/2000/svg'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='2'
    strokeLinecap='round'
    strokeLinejoin='round'
    {...props}
  >
    <path d='M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2' />
    <circle cx='9' cy='7' r='4' />
    <path d='M23 21v-2a4 4 0 0 0-3-3.87' />
    <path d='M16 3.13a4 4 0 0 1 0 7.75' />
  </svg>
)

const IntegrationsIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    xmlns='http://www.w3.org/2000/svg'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='2'
    strokeLinecap='round'
    strokeLinejoin='round'
    {...props}
  >
    <path d='M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z' />
    <path d='m14.7 6.3-4.4 4.4' />
    <path d='m6.3 14.7 4.4-4.4' />
    <path d='m9.3 17.7 4.4-4.4' />
    <path d='m17.7 9.3-4.4 4.4' />
  </svg>
)

const MemoryIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    xmlns='http://www.w3.org/2000/svg'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='2'
    strokeLinecap='round'
    strokeLinejoin='round'
    {...props}
  >
    <path d='M12 2a4 4 0 0 1 4 4v1a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V6a4 4 0 0 1 4-4z' />
    <path d='M9.5 8v.5a2.5 2.5 0 0 0 5 0V8' />
    <path d='M12 2v1' />
    <path d='M4.6 11a8 8 0 1 0 14.8 0' />
    <path d='M12 13v9' />
    <path d='M9 22h6' />
  </svg>
)

// Nav items whose sub-routes (a chat, a project) keep the item highlighted.
const NESTED_ROUTE_PATHS = [
  '/conversation',
  '/projects',
  '/help/user-guide',
  TEMPLATES_PATH,
  SETTINGS_PATH,
]

// Old GT shortcuts redirect to these current locations.
const NAV_DESTINATIONS: Record<string, string> = {
  '/prompts': PROMPT_TEMPLATES_PATH,
  '/agents': AGENT_TEMPLATES_PATH,
  '/mcp': INTEGRATIONS_PATH,
  '/memory': MEMORY_PATH,
}

function isNavigationActive(path: string, pathname: string, visiblePaths: string[]): boolean {
  const canonical = NAV_DESTINATIONS[path] ?? path
  const nested = canonical !== path || NESTED_ROUTE_PATHS.includes(path)
  const normalizedPathname = pathname.replace(/\/+$/, '') || '/'
  const matches = (target: string) => normalizedPathname === target || normalizedPathname.startsWith(`${target}/`)
  if ((path === SETTINGS_PATH || path === TEMPLATES_PATH) &&
      Object.entries(NAV_DESTINATIONS).some(([shortcut, target]) =>
        visiblePaths.includes(shortcut) && target.startsWith(`${path}/`) && matches(target)
      )) return false
  return nested ? matches(canonical) : normalizedPathname === (canonical.replace(/\/+$/, '') || '/')
}

const Sidebar = () => {
  const location = useLocation()
  const dispatch = useAppDispatch()
  const [isCollapsed, setIsCollapsed] = useState(false)
  const hasOwnedGroups = useAppSelector(
    (state) => state.billing.ownedGroups.length > 0
  )
  const canAccessResearch = useCanAccessResearch()
  const enableMcp = useFeatureFlag('enableMcp')
  const enableMemory = useFeatureFlag('enableMemory')
  const showResearchTools =
    useFeatureFlag('enableResearchTools') && isResearchToolsEnabled()

  const handleStartTutorial = useCallback(() => {
    const pageKey = getTourPageKeyFromPath(location.pathname)
    if (!pageKey) {
      // No tour for this page: Ask DARE can explain it instead.
      dispatch(openFeedback())
      return
    }

    if (pageKey === 'conversation') {
      // Conversation tour uses its own overlay inside ConversationLayout
      dispatch(openConversationTour())
    } else {
      dispatch(openPageTour(pageKey))
    }
  }, [location.pathname, dispatch])

  useEffect(() => {
    let isMobile = window.innerWidth < 768
    setIsCollapsed(isMobile)
    const handleResize = () => {
      const nextIsMobile = window.innerWidth < 768
      if (nextIsMobile !== isMobile) {
        isMobile = nextIsMobile
        setIsCollapsed(isMobile)
      }
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  interface MenuItem {
    name: string
    icon: React.ElementType
    path: string
  }

  const menuItems: MenuItem[] = [
    { name: 'Dashboard', icon: RectangleGroupIcon, path: '/dashboard' },
    { name: 'Conversations', icon: ChatBubbleLeftIcon, path: '/conversation' },
    { name: 'Projects', icon: RectangleStackIcon, path: '/projects' },
    { name: 'Sources', icon: FolderOpenIcon, path: '/files' },
    { name: 'Templates', icon: Square2StackIcon, path: TEMPLATES_PATH },
    { name: 'Prompts', icon: PromptsIcon, path: '/prompts' },
    { name: 'Agents', icon: AgentsIcon, path: '/agents' },
    { name: 'Workflows', icon: WorkflowsIcon, path: '/workflows' },
    ...(canAccessResearch
      ? [{ name: 'Research', icon: BeakerIcon, path: '/research' }]
      : []),
    ...(enableMcp
      ? [{ name: 'Integrations', icon: IntegrationsIcon, path: '/mcp' }]
      : []),
    ...(enableMemory
      ? [{ name: 'Memory', icon: MemoryIcon, path: '/memory' }]
      : []),
  ]

  const visiblePaths = menuItems.map((item) => item.path)

  // noopener keeps the new tab from reaching back through window.opener --
  // it is a different origin holding a signed-in session, so it should not be
  // scriptable from here.
  const handleGoToResearchTools = () => {
    const url = researchToolsSignInUrl()
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
  }

  const bottomItems = [
    { name: 'Cost Tracking', icon: CreditCardIcon, path: '/billing/' },
    ...(hasOwnedGroups
      ? [{ name: 'Group Wallet', icon: UsersIcon, path: '/group-wallet' }]
      : []),
    { name: 'User Manual', icon: BookOpenIcon, path: '/help/user-guide' },
    { name: 'Help & support', icon: QuestionMarkCircleIcon, path: '/help' },
    { name: 'Settings', icon: Cog8ToothIcon, path: SETTINGS_PATH },
  ]

  return (
    <TooltipProvider>
      <div
        className={`relative flex shrink-0 ${
          isCollapsed ? 'w-[80px]' : 'w-[160px] md:w-[200px] lg:w-[200px]'
        } h-full flex-col border border-t-0 border-sidebar-border bg-sidebar bg-clip-border text-sidebar-foreground transition-all duration-300 print:hidden`}
      >
        <div className='flex items-center justify-between p-4'>
          <button
            aria-label={
              isCollapsed ? 'Expand navigation' : 'Collapse navigation'
            }
            aria-expanded={!isCollapsed}
            onClick={() => setIsCollapsed(!isCollapsed)}
            className={`absolute top-4 -right-4 z-10 mt-1 translate-x-0 transform rounded-full border-2 border-border bg-background p-1 transition-all hover:bg-accent`}
          >
            <ChevronLeftIcon
              className={`h-5 w-5 font-bold text-primary transition-transform duration-300 ${
                isCollapsed ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
        <nav
          aria-label='Workspace navigation'
          className='flex min-h-0 grow flex-col gap-1 overflow-y-auto p-2 font-sans text-base font-normal'
        >
          {menuItems.map((item) => {
            const isActive = isNavigationActive(item.path, location.pathname, visiblePaths)
            return (
              <Link
                key={item.name}
                to={item.path}
                title={isCollapsed ? item.name : undefined}
                aria-label={item.name}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center rounded-xl p-3 text-start leading-tight outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset transition-all ${
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus:bg-sidebar-accent focus:text-sidebar-accent-foreground active:bg-sidebar-accent active:text-sidebar-accent-foreground'
                }`}
              >
                <div className={`${isCollapsed ? 'mx-auto' : 'mr-2'} relative`}>
                  {isActive ? (
                    <item.icon
                      aria-hidden='true'
                      className='h-5 w-5 shrink-0 font-bold transition-all duration-300'
                      style={{
                        fill: 'none',
                        stroke: 'var(--dare)',
                        color: 'var(--dare)',
                      }}
                    />
                  ) : (
                    <item.icon aria-hidden='true' className='h-5 w-5 shrink-0 font-bold transition-all duration-300' />
                  )}
                </div>
                <span
                  className={`whitespace-nowrap transition-all duration-300 ${
                    isCollapsed
                      ? 'w-0 overflow-hidden opacity-0'
                      : 'w-auto opacity-100'
                  }`}
                >
                  {isActive ? (
                    <span className='text-dare'>{item.name}</span>
                  ) : (
                    item.name
                  )}
                </span>
              </Link>
            )
          })}

          <div className='mt-auto bg-sidebar'>
            {/* Tutorial button */}
            <button
              onClick={handleStartTutorial}
              className='flex w-full items-center rounded-lg p-3 text-start leading-tight outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset transition-all hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus:bg-sidebar-accent focus:text-sidebar-accent-foreground'
            >
              <div className={`${isCollapsed ? 'mx-auto' : 'mr-4'} relative`}>
                <AcademicCapIcon aria-hidden='true' className='h-5 w-5 shrink-0 font-bold transition-all duration-300' />
              </div>
              <span
                className={`whitespace-nowrap transition-all duration-300 ${
                  isCollapsed
                    ? 'w-0 overflow-hidden opacity-0'
                    : 'w-auto opacity-100'
                }`}
              >
                Tutorial
              </span>
            </button>

            {showResearchTools && (
              <button
                onClick={handleGoToResearchTools}
                className='flex w-full items-center rounded-lg p-3 text-start leading-tight outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset transition-all hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus:bg-sidebar-accent focus:text-sidebar-accent-foreground'
              >
                <div className={`${isCollapsed ? 'mx-auto' : 'mr-4'} relative`}>
                  <ArrowTopRightOnSquareIcon aria-hidden='true' className='h-5 w-5 shrink-0 font-bold transition-all duration-300' />
                </div>
                <span
                  className={`whitespace-nowrap transition-all duration-300 ${
                    isCollapsed
                      ? 'w-0 overflow-hidden opacity-0'
                      : 'w-auto opacity-100'
                  }`}
                >
                  Research Tools
                </span>
              </button>
            )}

            {bottomItems.map((item) => {
              const isActive = isNavigationActive(item.path, location.pathname, visiblePaths)
              return (
                <Link
                  key={item.name}
                  to={item.path}
                  title={isCollapsed ? item.name : undefined}
                  aria-label={item.name}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center rounded-lg p-3 text-start leading-tight outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset transition-all ${
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus:bg-sidebar-accent focus:text-sidebar-accent-foreground active:bg-sidebar-accent active:text-sidebar-accent-foreground'
                  }`}
                >
                  <div
                    className={`${isCollapsed ? 'mx-auto' : 'mr-4'} relative`}
                  >
                    {isActive ? (
                      <item.icon
                        aria-hidden='true'
                        className='h-5 w-5 shrink-0 font-bold transition-all duration-300'
                        style={{
                          fill: 'none',
                          stroke: 'var(--dare)',
                          color: 'var(--dare)',
                        }}
                      />
                    ) : (
                      <item.icon aria-hidden='true' className='h-5 w-5 shrink-0 font-bold transition-all duration-300' />
                    )}
                  </div>
                  <span
                    className={`whitespace-nowrap transition-all duration-300 ${
                      isCollapsed
                        ? 'w-0 overflow-hidden opacity-0'
                        : 'w-auto opacity-100'
                    }`}
                  >
                    {isActive ? (
                      <span className='text-dare'>{item.name}</span>
                    ) : (
                      item.name
                    )}
                  </span>
                </Link>
              )
            })}
          </div>
        </nav>
      </div>
    </TooltipProvider>
  )
}

export default Sidebar

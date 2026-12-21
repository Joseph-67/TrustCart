import { Link, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { useAuth } from '@/contexts/AuthContext'
import {
  LayoutDashboard, ShieldCheck, ArrowLeftRight,
  Settings, Wallet, X, ChevronRight, Flag,
} from 'lucide-react'

interface NavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  adminOnly?: boolean
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard',    href: '/dashboard',         icon: LayoutDashboard },
  { label: 'Escrow',       href: '/escrow',             icon: ShieldCheck },
  { label: 'Transactions', href: '/transactions',       icon: ArrowLeftRight },
  { label: 'Wallet',       href: '/settings/wallet',   icon: Wallet },
  { label: 'Settings',     href: '/settings',           icon: Settings },
  { label: 'Disputes',     href: '/admin/disputes',     icon: Flag, adminOnly: true },
]

interface SidebarProps {
  open: boolean
  expanded: boolean
  onClose: () => void
  onToggleExpanded: () => void
}

export default function Sidebar({ open, expanded, onClose, onToggleExpanded }: SidebarProps) {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const isAdmin = user?.roles?.includes('ADMIN')

  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin)

  return (
    <div
      className={cn(
        'no-scrollbar absolute left-0 top-0 z-40 flex h-[100dvh] shrink-0 flex-col overflow-y-scroll bg-white p-4 shadow-sm transition-all duration-200 ease-in-out dark:bg-gray-800',
        // Mobile: visible when open, hidden off-screen otherwise
        open ? 'translate-x-0' : '-translate-x-full',
        // Desktop: always visible, width toggles
        'lg:static lg:left-auto lg:top-auto lg:translate-x-0 lg:overflow-y-auto',
        expanded ? 'w-64' : 'lg:w-20 w-64',
      )}>
      {/* Top — logo + mobile close */}
      <div className="mb-10 flex items-center justify-between pr-3 sm:px-2">
        <button className="text-gray-500 hover:text-gray-400 lg:hidden" onClick={onClose} aria-label="Close sidebar">
          <X className="h-6 w-6" />
        </button>
        <Link to="/dashboard" className="flex items-center gap-2">
          <ShieldCheck className="h-8 w-8 shrink-0 text-violet-500" />
          <span className={cn(
            'text-xl font-bold text-gray-800 transition-all duration-200 dark:text-gray-100',
            expanded ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden lg:hidden',
          )}>
            TrustCart
          </span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1">
        {visibleItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== '/dashboard' && pathname.startsWith(item.href))

          return (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-violet-500/10 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-100',
                item.adminOnly && 'border-t border-gray-100 pt-3 mt-2 dark:border-gray-700',
              )}
            >
              <item.icon className={cn(
                'h-5 w-5 shrink-0',
                isActive
                  ? 'text-violet-500'
                  : 'text-gray-400 group-hover:text-gray-500 dark:text-gray-500',
                item.adminOnly && 'text-red-400 group-hover:text-red-500',
              )} />
              <span className={cn(
                'transition-all duration-200',
                expanded ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden lg:hidden',
              )}>
                {item.label}
              </span>
            </Link>
          )
        })}
      </nav>

      {/* Expand / collapse toggle */}
      <button
        className="mt-4 hidden items-center justify-center rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-700 dark:hover:text-gray-300 lg:flex"
        onClick={onToggleExpanded}
        aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
      >
        <ChevronRight className={cn('h-5 w-5 transition-transform duration-200', expanded && 'rotate-180')} />
      </button>
    </div>
  )
}

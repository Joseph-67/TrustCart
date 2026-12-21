import { useState, useRef, useEffect } from 'react'
import { Bell } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '@/lib/api'
import { formatRelativeTime, cn } from '@/lib/utils'

interface NotifItem {
  id: string
  escrowId: string
  escrowTitle: string
  type: string
  createdAt: string
  read: boolean
}

const EVENT_LABEL: Record<string, string> = {
  ESCROW_CREATED:            'Escrow created',
  CONTRACT_DEPLOYED:         'Contract deployed',
  STATUS_CHANGED_TO_FUNDED:  'Escrow funded',
  STATUS_CHANGED_TO_RELEASED: 'Funds released',
  STATUS_CHANGED_TO_DISPUTED: 'Dispute opened',
  STATUS_CHANGED_TO_CANCELLED: 'Escrow cancelled',
  STATUS_CHANGED_TO_REFUNDED: 'Funds refunded',
  MILESTONE_SUBMITTED:       'Milestone submitted',
  MILESTONE_APPROVED:        'Milestone approved',
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Fetch last 15 escrow events across all user's escrows
  const { data: notifications = [] } = useQuery<NotifItem[]>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data } = await api.get<{ escrows: any[] }>('/escrow')
      const items: NotifItem[] = []
      data.escrows.forEach((e: any) => {
        (e.events ?? []).forEach((ev: any) => {
          if (ev.type === 'ESCROW_CREATED' && items.length > 0) return // skip noisy creates
          items.push({
            id: ev.id,
            escrowId: e.id,
            escrowTitle: e.title,
            type: ev.type,
            createdAt: ev.createdAt,
            read: false,
          })
        })
      })
      return items
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 15)
    },
    refetchInterval: 60_000,
    staleTime: 30_000,
  })

  const unread = notifications.length

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-violet-500 text-[9px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 rounded-2xl border border-gray-200 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-800">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-gray-700">
            <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">Notifications</p>
            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-700 dark:bg-violet-900/30 dark:text-violet-400">
              {unread} new
            </span>
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-gray-400">
                No recent activity
              </div>
            ) : (
              notifications.map((n) => (
                <Link
                  key={n.id}
                  to={`/escrow/${n.escrowId}`}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex items-start gap-3 px-4 py-3 transition hover:bg-gray-50 dark:hover:bg-gray-700/40',
                    'border-b border-gray-50 last:border-0 dark:border-gray-700/50',
                  )}
                >
                  {/* Dot */}
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-gray-800 dark:text-gray-100">
                      {EVENT_LABEL[n.type] ?? n.type.replace(/_/g, ' ')}
                    </p>
                    <p className="truncate text-xs text-gray-500">{n.escrowTitle}</p>
                  </div>
                  <span className="shrink-0 text-xs text-gray-400">{formatRelativeTime(n.createdAt)}</span>
                </Link>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-gray-100 px-4 py-2 dark:border-gray-700">
            <Link
              to="/escrow"
              onClick={() => setOpen(false)}
              className="block text-center text-xs text-violet-500 hover:text-violet-600"
            >
              View all escrows →
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

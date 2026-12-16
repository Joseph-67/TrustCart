import { useAuth } from '@/contexts/AuthContext'

export default function SettingsPage() {
  const { user } = useAuth()

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">Manage your account and preferences.</p>
      </div>

      <div className="card">
        <h2 className="mb-4 text-base font-semibold text-gray-800 dark:text-gray-100">Profile</h2>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between border-b border-gray-100 pb-3 dark:border-gray-700">
            <span className="text-gray-500">Full Name</span>
            <span className="font-medium text-gray-800 dark:text-gray-100">{user?.fullName}</span>
          </div>
          <div className="flex justify-between border-b border-gray-100 pb-3 dark:border-gray-700">
            <span className="text-gray-500">Email</span>
            <span className="font-medium text-gray-800 dark:text-gray-100">{user?.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Roles</span>
            <span className="font-medium text-gray-800 dark:text-gray-100">{user?.roles?.join(', ') ?? '—'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

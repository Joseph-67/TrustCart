import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-gray-100 dark:bg-gray-900 px-4 text-center">
      <ShieldCheck className="mb-6 h-16 w-16 text-violet-200 dark:text-violet-900" />
      <h1 className="text-6xl font-bold text-gray-800 dark:text-gray-100">404</h1>
      <p className="mt-3 text-gray-500 dark:text-gray-400">This page doesn't exist.</p>
      <Link
        to="/dashboard"
        className="btn mt-6 bg-gray-900 text-white hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-white"
      >
        Back to Dashboard
      </Link>
    </main>
  )
}

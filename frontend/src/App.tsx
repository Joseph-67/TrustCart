import { Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'sonner'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { AuthProvider } from '@/contexts/AuthContext'
import { ThemeProvider } from '@/contexts/ThemeContext'
import { StellarProvider } from '@/contexts/StellarContext'
import ProtectedRoute from '@/components/auth/ProtectedRoute'

// Auth pages
import SignInPage from '@/pages/auth/SignInPage'
import SignUpPage from '@/pages/auth/SignUpPage'
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage'

// App layout
import DashboardLayout from '@/layouts/DashboardLayout'

// Dashboard
import DashboardPage from '@/pages/dashboard/DashboardPage'

// Escrow
import EscrowListPage from '@/pages/escrow/EscrowListPage'
import CreateEscrowPage from '@/pages/escrow/CreateEscrowPage'
import EscrowDetailPage from '@/pages/escrow/EscrowDetailPage'

// Transactions
import TransactionsPage from '@/pages/transactions/TransactionsPage'

// Settings
import SettingsPage from '@/pages/settings/SettingsPage'
import WalletPage from '@/pages/settings/WalletPage'

// Admin
import DisputeDashboardPage from '@/pages/admin/DisputeDashboardPage'

// Utility
import NotFoundPage from '@/pages/utility/NotFoundPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <StellarProvider>
            <Toaster
              position="top-right"
              richColors
              expand
              toastOptions={{
                classNames: {
                  toast:
                    'font-inter text-sm rounded-xl shadow-lg border border-gray-200 dark:border-gray-700',
                },
              }}
            />

            <Routes>
              {/* Public auth routes */}
              <Route path="/signin" element={<SignInPage />} />
              <Route path="/signup" element={<SignUpPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              {/* Protected app routes */}
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="dashboard" element={<DashboardPage />} />

                {/* Escrow */}
                <Route path="escrow" element={<EscrowListPage />} />
                <Route path="escrow/new" element={<CreateEscrowPage />} />
                <Route path="escrow/:id" element={<EscrowDetailPage />} />

                {/* Transactions */}
                <Route path="transactions" element={<TransactionsPage />} />

                {/* Settings */}
                <Route path="settings" element={<SettingsPage />} />
                <Route path="settings/wallet" element={<WalletPage />} />

                {/* Admin */}
                <Route path="admin/disputes" element={<DisputeDashboardPage />} />
              </Route>

              {/* 404 */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>

            {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
          </StellarProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

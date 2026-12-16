import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ShieldCheck, Loader2, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})

type FormData = z.infer<typeof schema>

export default function SignInPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname ?? '/dashboard'

  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (data: FormData) => {
    try {
      await signIn(data.email, data.password)
      navigate(from, { replace: true })
    } catch (err) {
      toast.error('Sign in failed', {
        description: err instanceof Error ? err.message : 'Invalid credentials',
      })
    }
  }

  return (
    <main className="bg-white dark:bg-gray-900">
      <div className="relative md:flex">
        {/* Left — form */}
        <div className="md:w-1/2">
          <div className="flex h-full min-h-[100dvh] flex-col after:flex-1">
            {/* Logo bar */}
            <div className="flex-1">
              <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
                <Link to="/" className="flex items-center gap-2">
                  <ShieldCheck className="h-8 w-8 shrink-0 text-violet-500" />
                  <span className="text-xl font-bold text-gray-800 dark:text-gray-100">
                    TrustCart
                  </span>
                </Link>
              </div>
            </div>

            {/* Form */}
            <div className="mx-auto w-full max-w-sm px-4 py-8">
              <h1 className="mb-2 text-3xl font-bold text-gray-800 dark:text-gray-100">
                Welcome back!
              </h1>
              <p className="mb-8 text-sm text-gray-500 dark:text-gray-400">
                Sign in to your TrustCart escrow account.
              </p>

              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <div className="space-y-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="email">
                      Email Address
                    </label>
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      className="form-input"
                      placeholder="you@example.com"
                      {...register('email')}
                    />
                    {errors.email && (
                      <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="password">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        className="form-input pr-10"
                        placeholder="••••••••"
                        {...register('password')}
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                        onClick={() => setShowPassword((p) => !p)}
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>
                    )}
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between">
                  <Link
                    to="/reset-password"
                    className="text-sm text-violet-500 underline hover:no-underline hover:text-violet-600"
                  >
                    Forgot Password?
                  </Link>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn bg-gray-900 text-gray-100 hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-800 dark:hover:bg-white disabled:opacity-60"
                  >
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Sign In
                  </button>
                </div>
              </form>

              <div className="mt-6 border-t border-gray-100 pt-5 dark:border-gray-700/60">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Don't have an account?{' '}
                  <Link
                    to="/signup"
                    className="font-medium text-violet-500 hover:text-violet-600 dark:hover:text-violet-400"
                  >
                    Sign Up
                  </Link>
                </p>

                {/* Stellar testnet note */}
                <div className="mt-4 rounded-lg bg-violet-50 px-3 py-2 text-violet-700 dark:bg-violet-900/20 dark:text-violet-400">
                  <p className="text-xs">
                    🔭 Currently running on <strong>Stellar Testnet</strong>. All funds are test XLM.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right — decorative panel */}
        <div
          className="absolute inset-y-0 right-0 hidden w-1/2 md:block"
          aria-hidden="true"
        >
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-violet-600 to-violet-900 p-12 text-white">
            <ShieldCheck className="mb-6 h-20 w-20 opacity-80" />
            <h2 className="mb-3 text-3xl font-bold">Secure Escrow on Stellar</h2>
            <p className="max-w-xs text-center text-violet-200">
              Lock funds in a smart contract. Release only when both parties agree. Fully on-chain, fully trustless.
            </p>
            <div className="mt-10 grid grid-cols-3 gap-6 text-center">
              {[
                { label: 'Transactions', value: '0 Fees*' },
                { label: 'Settlement', value: '< 5s' },
                { label: 'Disputes', value: 'Governed' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl bg-white/10 px-4 py-3">
                  <p className="text-lg font-bold">{stat.value}</p>
                  <p className="mt-0.5 text-xs text-violet-200">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}

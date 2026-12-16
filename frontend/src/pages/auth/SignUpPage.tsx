import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ShieldCheck, Loader2, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'

const schema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Enter a valid email'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[0-9]/, 'Password must contain a number'),
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

type FormData = z.infer<typeof schema>

export default function SignUpPage() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (data: FormData) => {
    try {
      await signUp({ fullName: data.fullName, email: data.email, password: data.password })
      toast.success('Account created!', { description: 'Welcome to TrustCart.' })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      toast.error('Sign up failed', {
        description: err instanceof Error ? err.message : 'Please try again',
      })
    }
  }

  return (
    <main className="bg-white dark:bg-gray-900">
      <div className="relative md:flex">
        {/* Left */}
        <div className="md:w-1/2">
          <div className="flex h-full min-h-[100dvh] flex-col after:flex-1">
            <div className="flex-1">
              <div className="flex h-16 items-center px-4 sm:px-6 lg:px-8">
                <Link to="/" className="flex items-center gap-2">
                  <ShieldCheck className="h-8 w-8 text-violet-500" />
                  <span className="text-xl font-bold text-gray-800 dark:text-gray-100">TrustCart</span>
                </Link>
              </div>
            </div>

            <div className="mx-auto w-full max-w-sm px-4 py-8">
              <h1 className="mb-2 text-3xl font-bold text-gray-800 dark:text-gray-100">Create account</h1>
              <p className="mb-8 text-sm text-gray-500">Start using secure escrow in minutes.</p>

              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <div className="space-y-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="fullName">
                      Full Name
                    </label>
                    <input id="fullName" type="text" className="form-input" placeholder="Alex Johnson" {...register('fullName')} />
                    {errors.fullName && <p className="mt-1 text-xs text-red-500">{errors.fullName.message}</p>}
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="email">
                      Email Address
                    </label>
                    <input id="email" type="email" className="form-input" placeholder="you@example.com" {...register('email')} />
                    {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="password">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        className="form-input pr-10"
                        placeholder="Min. 8 chars, 1 uppercase, 1 number"
                        {...register('password')}
                      />
                      <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" onClick={() => setShowPassword((p) => !p)} tabIndex={-1}>
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>}
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="confirmPassword">
                      Confirm Password
                    </label>
                    <input id="confirmPassword" type="password" className="form-input" placeholder="Repeat your password" {...register('confirmPassword')} />
                    {errors.confirmPassword && <p className="mt-1 text-xs text-red-500">{errors.confirmPassword.message}</p>}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn mt-6 w-full bg-violet-500 text-white hover:bg-violet-600 disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create Account
                </button>
              </form>

              <div className="mt-6 border-t border-gray-100 pt-5 dark:border-gray-700/60">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Already have an account?{' '}
                  <Link to="/signin" className="font-medium text-violet-500 hover:text-violet-600">Sign In</Link>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right */}
        <div className="absolute inset-y-0 right-0 hidden w-1/2 md:block" aria-hidden="true">
          <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-violet-600 to-violet-900 p-12 text-white">
            <ShieldCheck className="mb-6 h-20 w-20 opacity-80" />
            <h2 className="mb-3 text-3xl font-bold">Built for Trust</h2>
            <p className="max-w-xs text-center text-violet-200">
              Marketplace sellers, freelancers, and service providers all use one unified escrow platform.
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}

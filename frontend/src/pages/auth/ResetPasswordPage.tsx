import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ShieldCheck, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'

const schema = z.object({
  email: z.string().email('Enter a valid email'),
})
type FormData = z.infer<typeof schema>

export default function ResetPasswordPage() {
  const { register, handleSubmit, formState: { errors, isSubmitting, isSubmitSuccessful } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (data: FormData) => {
    try {
      await api.post('/auth/reset-password', { email: data.email })
      toast.success('Reset link sent', { description: 'Check your inbox.' })
    } catch {
      toast.error('Could not send reset link')
    }
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-gray-100 dark:bg-gray-900 px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-sm dark:bg-gray-800">
        <div className="mb-6 flex flex-col items-center gap-2">
          <ShieldCheck className="h-10 w-10 text-violet-500" />
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Reset Password</h1>
          <p className="text-center text-sm text-gray-500">
            Enter your email and we'll send a reset link.
          </p>
        </div>

        {isSubmitSuccessful ? (
          <div className="rounded-lg bg-emerald-50 p-4 text-center text-sm text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400">
            ✅ Check your inbox for the reset link.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="mb-4">
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="email">Email Address</label>
              <input id="email" type="email" className="form-input" placeholder="you@example.com" {...register('email')} />
              {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
            </div>
            <button type="submit" disabled={isSubmitting} className="btn w-full bg-violet-500 text-white hover:bg-violet-600 disabled:opacity-60">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Send Reset Link
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-gray-500">
          <Link to="/signin" className="text-violet-500 hover:text-violet-600">← Back to Sign In</Link>
        </p>
      </div>
    </main>
  )
}

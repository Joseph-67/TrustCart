import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2, Save, User, Shield, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useStellar } from '@/contexts/StellarContext'
import api from '@/lib/api'

const profileSchema = z.object({
  fullName: z.string().min(2, 'At least 2 characters').max(100),
})
type ProfileForm = z.infer<typeof profileSchema>

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Required'),
  newPassword: z
    .string()
    .min(8, 'At least 8 characters')
    .regex(/[A-Z]/, 'Must contain uppercase')
    .regex(/[0-9]/, 'Must contain a number'),
  confirmPassword: z.string(),
}).refine((d) => d.newPassword === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})
type PasswordForm = z.infer<typeof passwordSchema>

export default function SettingsPage() {
  const { user, refreshUser } = useAuth()
  const { publicKey, isConnected } = useStellar()
  const [walletSaved, setWalletSaved] = useState(false)

  // ── Profile form ───────────────────────────────────────────────────────────
  const {
    register: regProfile,
    handleSubmit: handleProfile,
    reset: resetProfile,
    formState: { errors: profileErrors, isSubmitting: savingProfile, isDirty: profileDirty },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: user?.fullName ?? '' },
  })

  useEffect(() => {
    if (user) resetProfile({ fullName: user.fullName })
  }, [user, resetProfile])

  const onSaveProfile = async (data: ProfileForm) => {
    try {
      await api.patch('/users/me', data)
      await refreshUser()
      toast.success('Profile updated')
    } catch {
      toast.error('Failed to save profile')
    }
  }

  // ── Wallet auto-save ───────────────────────────────────────────────────────
  // When a wallet connects and the key differs from what's stored, offer to save
  const walletLinked = user?.stellarPublicKey === publicKey
  const canLinkWallet = isConnected && publicKey && !walletLinked

  const saveWalletKey = async () => {
    if (!publicKey) return
    try {
      await api.patch('/users/me/wallet', { stellarPublicKey: publicKey })
      await refreshUser()
      setWalletSaved(true)
      toast.success('Wallet linked to your account')
    } catch {
      toast.error('Failed to link wallet')
    }
  }

  // ── Password form ──────────────────────────────────────────────────────────
  const {
    register: regPwd,
    handleSubmit: handlePwd,
    reset: resetPwd,
    formState: { errors: pwdErrors, isSubmitting: savingPwd },
  } = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) })

  const onChangePassword = async (data: PasswordForm) => {
    try {
      await api.post('/auth/change-password', {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      })
      resetPwd()
      toast.success('Password changed successfully')
    } catch (err: any) {
      toast.error('Failed to change password', {
        description: err?.response?.data?.error ?? 'Check your current password',
      })
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">Manage your account and preferences.</p>
      </div>

      {/* ── Profile ── */}
      <div className="card">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-100 dark:bg-violet-900/30">
            <User className="h-5 w-5 text-violet-500" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">Profile</h2>
            <p className="text-xs text-gray-500">Your public name and contact email</p>
          </div>
        </div>

        <form onSubmit={handleProfile(onSaveProfile)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Full Name
            </label>
            <input type="text" className="form-input" {...regProfile('fullName')} />
            {profileErrors.fullName && (
              <p className="mt-1 text-xs text-red-500">{profileErrors.fullName.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Email Address
            </label>
            <input
              type="email"
              className="form-input cursor-not-allowed opacity-60"
              value={user?.email ?? ''}
              disabled
              readOnly
            />
            <p className="mt-1 text-xs text-gray-400">Email cannot be changed.</p>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Roles
            </label>
            <div className="flex flex-wrap gap-1.5">
              {user?.roles?.map((r) => (
                <span key={r} className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-medium text-violet-700 dark:bg-violet-900/30 dark:text-violet-400">
                  {r}
                </span>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingProfile || !profileDirty}
              className="btn bg-violet-500 text-white hover:bg-violet-600 disabled:opacity-50"
            >
              {savingProfile ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save Profile
            </button>
          </div>
        </form>
      </div>

      {/* ── Stellar Wallet ── */}
      <div className="card">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/30">
            <Shield className="h-5 w-5 text-emerald-500" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">Stellar Wallet</h2>
            <p className="text-xs text-gray-500">Your linked wallet key — required for escrow funding</p>
          </div>
        </div>

        {user?.stellarPublicKey ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <span className="text-sm text-gray-700 dark:text-gray-300">Wallet linked</span>
            </div>
            <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-700/40">
              <p className="text-xs text-gray-500">Public Key</p>
              <p className="mt-1 break-all font-mono text-xs text-gray-800 dark:text-gray-100">
                {user.stellarPublicKey}
              </p>
            </div>
            {/* Show update option if a different wallet is connected */}
            {canLinkWallet && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-900/20">
                <p className="text-xs text-amber-800 dark:text-amber-400">
                  Your connected wallet is different from the linked key. Update it?
                </p>
                <button
                  onClick={saveWalletKey}
                  className="btn mt-2 bg-amber-500 text-white hover:bg-amber-600 text-xs"
                >
                  Update to current wallet
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {!isConnected ? (
              <p className="text-sm text-gray-500">
                Connect your Stellar wallet in the header, then link it here.
              </p>
            ) : (
              <>
                <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-700/40">
                  <p className="text-xs text-gray-500">Connected wallet</p>
                  <p className="mt-1 break-all font-mono text-xs text-gray-800 dark:text-gray-100">
                    {publicKey}
                  </p>
                </div>
                <button
                  onClick={saveWalletKey}
                  disabled={walletSaved}
                  className="btn bg-violet-500 text-white hover:bg-violet-600 disabled:opacity-60"
                >
                  {walletSaved ? (
                    <><CheckCircle2 className="mr-2 h-4 w-4" /> Linked</>
                  ) : (
                    <><Save className="mr-2 h-4 w-4" /> Link this wallet</>
                  )}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* ── Change Password ── */}
      <div className="card">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-700">
            <Shield className="h-5 w-5 text-gray-500" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">Change Password</h2>
            <p className="text-xs text-gray-500">Must be at least 8 chars with uppercase and number</p>
          </div>
        </div>

        <form onSubmit={handlePwd(onChangePassword)} className="space-y-4">
          {(['currentPassword', 'newPassword', 'confirmPassword'] as const).map((field) => (
            <div key={field}>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                {field === 'currentPassword' ? 'Current Password' : field === 'newPassword' ? 'New Password' : 'Confirm New Password'}
              </label>
              <input type="password" className="form-input" {...regPwd(field)} />
              {pwdErrors[field] && (
                <p className="mt-1 text-xs text-red-500">{pwdErrors[field]?.message}</p>
              )}
            </div>
          ))}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingPwd}
              className="btn bg-gray-900 text-white hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-white disabled:opacity-50"
            >
              {savingPwd && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update Password
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

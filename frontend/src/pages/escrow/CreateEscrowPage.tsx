import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  ArrowLeft, ArrowRight, ShoppingCart, Briefcase, Wrench,
  Plus, Trash2, Loader2, CheckCircle2, ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useCreateEscrow } from '@/hooks/useEscrows'
import { useStellar } from '@/contexts/StellarContext'
import type { EscrowCategory } from '@/types/escrow'

// ── Category config ─────────────────────────────────────────────────────────
const CATEGORIES = [
  {
    id: 'MARKETPLACE' as EscrowCategory,
    label: 'Marketplace Escrow',
    description: 'Buyer and seller transactions. Funds release when buyer confirms delivery.',
    icon: ShoppingCart,
    color: 'text-violet-500',
    bg: 'bg-violet-50 dark:bg-violet-900/20',
    border: 'border-violet-200 dark:border-violet-800',
    activeBorder: 'border-violet-500',
    counterpartyRole: 'SELLER',
    counterpartyLabel: 'Seller',
    initiatorLabel: 'Buyer',
  },
  {
    id: 'FREELANCE' as EscrowCategory,
    label: 'Freelance Escrow',
    description: 'Client and freelancer projects with milestone-based payments.',
    icon: Briefcase,
    color: 'text-blue-500',
    bg: 'bg-blue-50 dark:bg-blue-900/20',
    border: 'border-blue-200 dark:border-blue-800',
    activeBorder: 'border-blue-500',
    counterpartyRole: 'FREELANCER',
    counterpartyLabel: 'Freelancer',
    initiatorLabel: 'Client',
  },
  {
    id: 'SERVICE' as EscrowCategory,
    label: 'Service Escrow',
    description: 'Businesses and service providers. Payment released on completion.',
    icon: Wrench,
    color: 'text-emerald-500',
    bg: 'bg-emerald-50 dark:bg-emerald-900/20',
    border: 'border-emerald-200 dark:border-emerald-800',
    activeBorder: 'border-emerald-500',
    counterpartyRole: 'SERVICE_PROVIDER',
    counterpartyLabel: 'Service Provider',
    initiatorLabel: 'Client',
  },
] as const

// ── Zod schema ───────────────────────────────────────────────────────────────
const milestoneSchema = z.object({
  title: z.string().min(1, 'Title required'),
  description: z.string().optional(),
  amount: z.string().regex(/^\d+(\.\d{1,7})?$/, 'Invalid amount'),
  dueDate: z.string().optional(),
})

const schema = z.object({
  category: z.enum(['MARKETPLACE', 'FREELANCE', 'SERVICE']),
  title: z.string().min(3, 'At least 3 characters').max(200),
  description: z.string().max(2000).optional(),
  amount: z.string().regex(/^\d+(\.\d{1,7})?$/, 'Enter a valid XLM amount (e.g. 100 or 100.5)'),
  counterpartyEmail: z.string().email('Enter a valid email'),
  expiresAt: z.string().optional().or(z.literal('')),
  milestones: z.array(milestoneSchema).optional(),
})

type FormData = z.infer<typeof schema>

// ── Component ────────────────────────────────────────────────────────────────
export default function CreateEscrowPage() {
  const navigate = useNavigate()
  const { isConnected } = useStellar()
  const { mutateAsync: createEscrow } = useCreateEscrow()

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [selectedCategory, setSelectedCategory] = useState<EscrowCategory | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const catConfig = CATEGORIES.find((c) => c.id === selectedCategory)

  const {
    register,
    watch,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { milestones: [] },
  })

  const { fields: milestones, append, remove } = useFieldArray({
    control,
    name: 'milestones',
  })

  const watchAmount = watch('amount')
  const watchTitle = watch('title')
  const watchEmail = watch('counterpartyEmail')
  const isMilestone = selectedCategory !== 'MARKETPLACE'

  // Step 1 → 2
  const handleSelectCategory = (cat: EscrowCategory) => {
    setSelectedCategory(cat)
    setValue('category', cat)
    setStep(2)
  }

  // Step 2 → 3: skip full validation on preview — just advance
  const handlePreview = (e: React.FormEvent) => {
    e.preventDefault()
    setStep(3)
  }

  // Convert datetime-local string ("2024-12-20T10:30") to full ISO 8601
  const toISO = (v?: string) => {
    if (!v) return undefined
    if (v.includes('Z') || /[+-]\d{2}:\d{2}$/.test(v)) return v
    const withSeconds = v.length === 16 ? v + ':00' : v
    return withSeconds + '.000Z'
  }

  // Final submit
  const onSubmit = async (data: FormData) => {
    setSubmitting(true)
    try {
      const catCfg = CATEGORIES.find((c) => c.id === data.category)!
      const escrow = await createEscrow({
        ...data,
        counterpartyEmail: data.counterpartyEmail.trim().toLowerCase(),
        expiresAt: toISO(data.expiresAt),
        counterpartyRole: catCfg.counterpartyRole as any,
        milestones: data.milestones?.length
          ? data.milestones.map((m) => ({ ...m, dueDate: toISO(m.dueDate) }))
          : undefined,
      })
      navigate(`/escrow/${escrow.id}`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message
        : (err as { response?: { data?: { error?: string } } })?.response?.data?.error
        ?? 'Unknown error'
      toast.error('Could not create escrow', { description: msg })
    } finally {
      setSubmitting(false)
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="mx-auto max-w-2xl">
      {/* Back link */}
      <Link
        to="/escrow"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Escrows
      </Link>

      {/* Progress stepper */}
      <div className="mb-8 flex items-center gap-2">
        {(['Choose Type', 'Set Details', 'Confirm'].map((label, i) => {
          const n = i + 1
          const active = step === n
          const done = step > n
          return (
            <div key={label} className="flex items-center gap-2 flex-1 last:flex-none">
              <div className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors',
                done  ? 'bg-violet-500 text-white' :
                active ? 'border-2 border-violet-500 text-violet-600 dark:text-violet-400' :
                         'border-2 border-gray-200 text-gray-400 dark:border-gray-700',
              )}>
                {done ? <CheckCircle2 className="h-4 w-4" /> : n}
              </div>
              <span className={cn(
                'text-xs font-medium hidden sm:block',
                active ? 'text-gray-800 dark:text-gray-100' : 'text-gray-400',
              )}>{label}</span>
              {i < 2 && <div className={cn('h-px flex-1 mx-1', done ? 'bg-violet-500' : 'bg-gray-200 dark:bg-gray-700')} />}
            </div>
          )
        }))}
      </div>

      {/* Wallet warning */}
      {!isConnected && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-400">
          <ShieldCheck className="h-5 w-5 shrink-0" />
          Connect your Stellar wallet before funding this escrow.
        </div>
      )}

      {/* ── STEP 1: Choose category ── */}
      {step === 1 && (
        <div>
          <h1 className="mb-1 text-2xl font-bold text-gray-800 dark:text-gray-100">
            What type of escrow?
          </h1>
          <p className="mb-6 text-sm text-gray-500">Choose the category that matches your transaction.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => handleSelectCategory(cat.id)}
                className={cn(
                  'card flex flex-col items-start gap-3 border-2 text-left transition hover:shadow-md',
                  cat.border,
                )}
              >
                <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl', cat.bg)}>
                  <cat.icon className={cn('h-5 w-5', cat.color)} />
                </div>
                <div>
                  <p className="font-semibold text-gray-800 dark:text-gray-100">{cat.label}</p>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{cat.description}</p>
                </div>
                <span className={cn('mt-auto text-xs font-medium', cat.color)}>
                  Select → <ArrowRight className="inline h-3 w-3" />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── STEP 2: Details form ── */}
      {step === 2 && catConfig && (
        <form onSubmit={handlePreview}>
          {/* Hidden field so category is registered in RHF */}
          <input type="hidden" {...register('category')} />
          <div className="mb-1 flex items-center gap-2">
            <catConfig.icon className={cn('h-5 w-5', catConfig.color)} />
            <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">
              {catConfig.label}
            </h1>
          </div>
          <p className="mb-6 text-sm text-gray-500">
            You are the <strong>{catConfig.initiatorLabel}</strong>. Enter the details below.
          </p>

          <div className="card space-y-5">
            {/* Title */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Escrow Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Logo design project"
                {...register('title')}
              />
              {errors.title && <p className="mt-1 text-xs text-red-500">{errors.title.message}</p>}
            </div>

            {/* Description */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Description
              </label>
              <textarea
                className="form-textarea min-h-[80px]"
                placeholder="Describe what is being transacted…"
                {...register('description')}
              />
            </div>

            {/* Amount */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Total Amount (XLM) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  className="form-input pr-14"
                  placeholder="0.0000000"
                  {...register('amount')}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-400">
                  XLM
                </span>
              </div>
              {errors.amount && <p className="mt-1 text-xs text-red-500">{errors.amount.message}</p>}
            </div>

            {/* Counterparty email */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                {catConfig.counterpartyLabel} Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                className="form-input"
                placeholder={`${catConfig.counterpartyLabel.toLowerCase()}@example.com`}
                {...register('counterpartyEmail')}
              />
              {errors.counterpartyEmail && (
                <p className="mt-1 text-xs text-red-500">{errors.counterpartyEmail.message}</p>
              )}
              <p className="mt-1 text-xs text-gray-400">
                They must already have a TrustCart account.
              </p>
            </div>

            {/* Expiry */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Expiry Date (optional)
              </label>
              <input
                type="datetime-local"
                className="form-input"
                {...register('expiresAt')}
              />
            </div>

            {/* Milestones — only for FREELANCE / SERVICE */}
            {isMilestone && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Milestones (optional)
                  </label>
                  <button
                    type="button"
                    onClick={() => append({ title: '', description: '', amount: '', dueDate: '' })}
                    className="btn border border-violet-200 bg-violet-50 py-1 px-2.5 text-xs text-violet-700 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-900/20 dark:text-violet-400"
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" /> Add Milestone
                  </button>
                </div>
                {milestones.length === 0 && (
                  <p className="text-xs text-gray-400">
                    No milestones added — full amount releases at once.
                  </p>
                )}
                <div className="space-y-3">
                  {milestones.map((field, idx) => (
                    <div key={field.id} className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-500">Milestone {idx + 1}</span>
                        <button type="button" onClick={() => remove(idx)} className="text-gray-400 hover:text-red-500">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div>
                          <input
                            type="text"
                            className="form-input text-sm"
                            placeholder="Title"
                            {...register(`milestones.${idx}.title`)}
                          />
                          {errors.milestones?.[idx]?.title && (
                            <p className="mt-0.5 text-xs text-red-500">{errors.milestones[idx]?.title?.message}</p>
                          )}
                        </div>
                        <div className="relative">
                          <input
                            type="text"
                            className="form-input pr-12 text-sm"
                            placeholder="Amount (XLM)"
                            {...register(`milestones.${idx}.amount`)}
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">XLM</span>
                        </div>
                        <input
                          type="text"
                          className="form-input text-sm sm:col-span-2"
                          placeholder="Description (optional)"
                          {...register(`milestones.${idx}.description`)}
                        />
                        <input
                          type="datetime-local"
                          className="form-input text-sm sm:col-span-2"
                          {...register(`milestones.${idx}.dueDate`)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Nav buttons */}
          <div className="mt-6 flex justify-between">
            <button type="button" onClick={() => setStep(1)} className="btn border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
              <ArrowLeft className="mr-2 h-4 w-4" /> Back
            </button>
            <button type="submit" className="btn bg-violet-500 text-white hover:bg-violet-600">
              Review <ArrowRight className="ml-2 h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {/* ── STEP 3: Confirm ── */}
      {step === 3 && catConfig && (
        <form onSubmit={(e) => { e.preventDefault(); void onSubmit(getValues()) }}>
          <h1 className="mb-1 text-2xl font-bold text-gray-800 dark:text-gray-100">
            Review & Create
          </h1>
          <p className="mb-6 text-sm text-gray-500">
            Check the details before creating your escrow contract.
          </p>

          <div className="card space-y-4 mb-5">
            <Row label="Type">
              <div className="flex items-center gap-2">
                <catConfig.icon className={cn('h-4 w-4', catConfig.color)} />
                {catConfig.label}
              </div>
            </Row>
            <Row label="Title">{watchTitle}</Row>
            <Row label="Amount">
              <span className="font-semibold text-gray-800 dark:text-gray-100">
                {watchAmount} XLM
              </span>
            </Row>
            <Row label={catConfig.counterpartyLabel}>{watchEmail}</Row>
            {milestones.length > 0 && (
              <Row label="Milestones">
                <ul className="space-y-1">
                  {milestones.map((m, i) => (
                    <li key={m.id} className="flex justify-between text-xs">
                      <span>{m.title || `Milestone ${i + 1}`}</span>
                      <span className="font-medium">{m.amount} XLM</span>
                    </li>
                  ))}
                </ul>
              </Row>
            )}
          </div>

          {/* Blockchain note */}
          <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-700 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-400">
            <strong>Note:</strong> Creating the escrow record does not lock funds yet.
            After creation you'll be prompted to <strong>fund</strong> the contract on Stellar Testnet.
          </div>

          <div className="flex justify-between">
            <button type="button" onClick={() => setStep(2)} className="btn border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
              <ArrowLeft className="mr-2 h-4 w-4" /> Edit
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn bg-violet-500 text-white hover:bg-violet-600 disabled:opacity-60"
            >
              {submitting ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating…</>
              ) : (
                <><ShieldCheck className="mr-2 h-4 w-4" /> Create Escrow</>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

// ── Helper component ─────────────────────────────────────────────────────────
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-3 last:border-0 last:pb-0 dark:border-gray-700">
      <span className="shrink-0 text-sm text-gray-500">{label}</span>
      <span className="text-right text-sm text-gray-800 dark:text-gray-100">{children}</span>
    </div>
  )
}

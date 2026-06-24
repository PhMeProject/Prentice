'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { formatDistance, computeMoic, type DilutionEvent } from '@/lib/utils'

interface Company {
  id: string
  name: string
  canonical_domain: string | null
  website_url: string | null
  last_known_valuation: number | null
}

interface Investment {
  id: string
  amount: number
  valuation_at_investment: number | null
  note: string | null
  created_at: string
  companies: Company | null
}

const BG_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#06b6d4',
]

function nameToColor(name: string): string {
  let hash = 0
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff
  return BG_COLORS[Math.abs(hash) % BG_COLORS.length]
}

function CompanyAvatar({ company }: { company: Company }) {
  const [failed, setFailed] = useState(false)
  const initials = company.name.slice(0, 2).toUpperCase()
  const bg = nameToColor(company.name)

  if (failed || !company.canonical_domain) {
    return (
      <div
        className="w-10 h-10 rounded-full flex items-center justify-center text-white text-xs font-semibold shrink-0"
        style={{ backgroundColor: bg }}
      >
        {initials}
      </div>
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://www.google.com/s2/favicons?domain=${company.canonical_domain}&sz=64`}
      alt={company.name}
      width={40}
      height={40}
      className="w-10 h-10 rounded-full object-contain bg-gray-50 shrink-0"
      onError={() => setFailed(true)}
    />
  )
}

const ROUND_TYPES = ['YC', 'Pre-Seed', 'Seed', 'Series A', 'Series B', 'Series C', 'Series D+', 'Acquisition', 'IPO', 'Custom']
const YC_VALUATION = 5_000_000

function FundingModal({ company, onClose }: { company: Company; onClose: () => void }) {
  const supabase = createClient()
  const [roundType, setRoundType] = useState('')
  const [valuation, setValuation] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const isYC = roundType === 'YC'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!roundType) return setError('Select a round type.')
    const valNum = isYC ? YC_VALUATION : parseInt(valuation, 10)
    if (!isYC && (isNaN(valNum) || valNum <= 0)) return setError('Enter a valid valuation.')

    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return setError('You must be signed in.') }

    const { error: err } = await supabase.from('funding_announcements').insert({
      company_id: company.id,
      announced_by: user.id,
      round_type: roundType,
      new_valuation: valNum,
      source_url: sourceUrl || null,
      status: 'pending',
    })
    setLoading(false)
    if (err) return setError(err.message)
    setSubmitted(true)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
        {submitted ? (
          <div className="text-center py-4">
            <p className="text-gray-900 font-medium mb-1">Submitted for review.</p>
            <p className="text-sm text-gray-500 mb-4">Thanks for logging the funding round for {company.name}.</p>
            <button onClick={onClose} className="btn-secondary">Close</button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Log funding round</h2>
                <p className="text-sm text-gray-500">{company.name}</p>
              </div>
              <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Round type</label>
                <select
                  value={roundType}
                  onChange={e => setRoundType(e.target.value)}
                  required
                  className="input"
                >
                  <option value="">Select…</option>
                  {ROUND_TYPES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>

              {isYC ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Post-money valuation cap</label>
                  <input
                    type="text"
                    value="$5,000,000"
                    readOnly
                    className="input bg-gray-50 text-gray-500 cursor-default"
                  />
                  <p className="text-xs text-gray-400 mt-1">YC standard deal: $500K at $5M valuation cap</p>
                </div>
              ) : roundType ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Post-money valuation ($)</label>
                  <input
                    type="number"
                    value={valuation}
                    onChange={e => setValuation(e.target.value)}
                    required
                    min={1}
                    className="input"
                    placeholder="10000000"
                  />
                </div>
              ) : null}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Source URL <span className="text-gray-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={e => setSourceUrl(e.target.value)}
                  className="input"
                  placeholder="Link to announcement"
                />
              </div>

              {error && <p className="text-sm text-red-600">{error}</p>}

              <div className="flex gap-3 pt-1">
                <button type="submit" disabled={loading} className="btn-primary">
                  {loading ? 'Submitting…' : 'Submit for review'}
                </button>
                <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  )
}

function InvestmentRow({ inv, dilutionEvents }: { inv: Investment; dilutionEvents: DilutionEvent[] }) {
  const company = inv.companies as Company | null
  const [modalOpen, setModalOpen] = useState(false)
  const moic = company ? computeMoic(inv.amount, inv.valuation_at_investment, company.last_known_valuation, inv.created_at, dilutionEvents, company.id) : null
  const moicDisplay = moic === null ? '--' : moic.toFixed(1) + 'x'
  const moicColor = moic === null ? 'text-gray-400' : moic > 1 ? 'text-green-600' : 'text-red-600'

  return (
    <>
      {modalOpen && company && (
        <FundingModal company={company} onClose={() => setModalOpen(false)} />
      )}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {company && <CompanyAvatar company={company} />}
            <div className="min-w-0">
              <div className="font-medium text-gray-900">
                {company?.website_url ? (
                  <a href={company.website_url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {company?.name}
                  </a>
                ) : (
                  company?.name
                )}
              </div>
              {inv.note && <p className="text-sm text-gray-500 mt-0.5">{inv.note}</p>}
              <p className="text-xs text-gray-400 mt-1" suppressHydrationWarning>{formatDistance(inv.created_at)}</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-sm font-medium text-gray-900">${inv.amount.toLocaleString()}</div>
            {inv.valuation_at_investment != null && (
              <div className="text-xs text-gray-400 mt-0.5">
                Entry valuation ${inv.valuation_at_investment.toLocaleString()}
              </div>
            )}
            <div className="text-xs text-gray-400 mt-0.5">
              <span>MOIC </span>
              <span className={moicColor}>{moicDisplay}</span>
            </div>
          </div>
        </div>
        {company && (
          <div className="mt-3 pt-3 border-t border-gray-100">
            <button
              onClick={() => setModalOpen(true)}
              className="text-xs font-medium text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-md px-2.5 py-1.5 transition-colors"
            >
              + Log funding round
            </button>
          </div>
        )}
      </div>
    </>
  )
}

export default function FundPortfolioClient({ investments, dilutionEvents }: { investments: Investment[]; dilutionEvents: DilutionEvent[] }) {
  if (investments.length === 0) {
    return <p className="text-sm text-gray-500">No investments yet.</p>
  }

  return (
    <div className="space-y-3">
      {investments.map((inv) => (
        <InvestmentRow key={inv.id} inv={inv} dilutionEvents={dilutionEvents} />
      ))}
    </div>
  )
}

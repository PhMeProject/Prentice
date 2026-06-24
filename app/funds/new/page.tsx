'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

const CAPITAL_OPTIONS = [1_000_000, 5_000_000, 10_000_000, 25_000_000, 50_000_000, 100_000_000]

function formatCapital(n: number) {
  return `$${(n / 1_000_000).toFixed(0)}M`
}

export default function NewFundPage() {
  const [name, setName] = useState('')
  const [capital, setCapital] = useState(CAPITAL_OPTIONS[1])
  const [thesis, setThesis] = useState('')
  const [geo, setGeo] = useState('')
  const [stage, setStage] = useState('')
  const [industry, setIndustry] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setError('Not signed in'); setLoading(false); return }

    const { data, error } = await supabase
      .from('funds')
      .insert({
        user_id: user.id,
        name,
        capital_amount: capital,
        thesis: thesis || null,
        tag_geography: geo || null,
        tag_stage: stage || null,
        tag_industry: industry || null,
      })
      .select('id')
      .single()

    setLoading(false)
    if (error) return setError(error.message)
    router.push(`/funds/${data.id}`)
  }

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">Create a fund</h1>
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field label="Fund name">
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            required
            className="input"
            placeholder="Acme Ventures I"
          />
        </Field>
        <Field label="Capital amount">
          <select
            value={capital}
            onChange={e => setCapital(Number(e.target.value))}
            className="input"
          >
            {CAPITAL_OPTIONS.map(opt => (
              <option key={opt} value={opt}>{formatCapital(opt)}</option>
            ))}
          </select>
        </Field>
        <Field label="Thesis" hint="Optional">
          <textarea
            value={thesis}
            onChange={e => setThesis(e.target.value)}
            rows={3}
            className="input resize-none"
            placeholder="We back ambitious founders building…"
          />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Geography">
            <input type="text" value={geo} onChange={e => setGeo(e.target.value)} className="input" placeholder="US" />
          </Field>
          <Field label="Stage">
            <input type="text" value={stage} onChange={e => setStage(e.target.value)} className="input" placeholder="Pre-seed" />
          </Field>
          <Field label="Industry">
            <input type="text" value={industry} onChange={e => setIndustry(e.target.value)} className="input" placeholder="B2B SaaS" />
          </Field>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? 'Creating…' : 'Create fund'}
        </button>
      </form>
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}{hint && <span className="text-gray-400 font-normal"> ({hint})</span>}
      </label>
      {children}
    </div>
  )
}

'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter, useParams } from 'next/navigation'
import { toCanonicalDomain } from '@/lib/utils'
import Link from 'next/link'

type Step = 'url' | 'confirm-existing' | 'new-company' | 'amount'

interface Company {
  id: string
  name: string
  canonical_domain: string
  website_url: string | null
  github_url: string | null
  producthunt_url: string | null
  last_known_valuation: number | null
}

interface Fund {
  id: string
  name: string
  capital_amount: number
  capital_deployed: number
}

export default function InvestPage() {
  const { id: fundId } = useParams<{ id: string }>()
  const router = useRouter()
  const supabase = createClient()

  const [fund, setFund] = useState<Fund | null>(null)
  const [step, setStep] = useState<Step>('url')

  const [urlInput, setUrlInput] = useState('')
  const [domain, setDomain] = useState('')
  const [existingCompany, setExistingCompany] = useState<Company | null>(null)

  const [companyName, setCompanyName] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [githubUrl, setGithubUrl] = useState('')
  const [phUrl, setPhUrl] = useState('')

  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [valuation, setValuation] = useState('')
  const [valuationPrefilled, setValuationPrefilled] = useState(false)

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    supabase
      .from('funds')
      .select('id, name, capital_amount, capital_deployed')
      .eq('id', fundId)
      .single()
      .then(({ data }) => setFund(data))
  }, [fundId])

  const remaining = fund ? fund.capital_amount - fund.capital_deployed : 0

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const d = toCanonicalDomain(urlInput)
    setDomain(d)
    const { data } = await supabase.from('companies').select('*').eq('canonical_domain', d).single()
    if (data) {
      setExistingCompany(data)
      setStep('confirm-existing')
    } else {
      setWebsiteUrl(urlInput.trim().startsWith('http') ? urlInput.trim() : '')
      setStep('new-company')
    }
  }

  const handleNewCompanySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    const { data, error } = await supabase
      .from('companies')
      .insert({
        name: companyName,
        canonical_domain: domain,
        website_url: websiteUrl || null,
        github_url: githubUrl || null,
        producthunt_url: phUrl || null,
        created_by: user?.id,
      })
      .select()
      .single()
    setLoading(false)
    if (error) return setError(error.message)
    setSelectedCompany(data)
    setValuation('')
    setValuationPrefilled(false)
    setStep('amount')
  }

  const handleInvest = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const amt = parseInt(amount, 10)
    if (isNaN(amt) || amt <= 0) return setError('Enter a valid amount.')
    if (amt > remaining) return setError(`Amount exceeds remaining capital ($${remaining.toLocaleString()}).`)

    setLoading(true)
    const valAmt = valuation ? parseInt(valuation, 10) : null
    const { error: invErr } = await supabase.from('investments').insert({
      fund_id: fundId,
      company_id: selectedCompany!.id,
      amount: amt,
      note: note || null,
      valuation_at_investment: valAmt && !isNaN(valAmt) ? valAmt : null,
    })

    if (invErr) {
      setLoading(false)
      if (invErr.code === '23505') {
        return setError('This fund already has an investment in that company.')
      }
      return setError(invErr.message)
    }

    const { error: fundErr } = await supabase
      .from('funds')
      .update({ capital_deployed: fund!.capital_deployed + amt })
      .eq('id', fundId)

    setLoading(false)
    if (fundErr) return setError(fundErr.message)
    router.push(`/funds/${fundId}`)
    router.refresh()
  }

  if (!fund) return <p className="text-gray-500 text-sm">Loading…</p>

  return (
    <div className="max-w-lg mx-auto">
      <div className="mb-6">
        <Link href={`/funds/${fundId}`} className="text-sm text-gray-500 hover:text-gray-900">
          ← {fund.name}
        </Link>
      </div>
      <h1 className="text-2xl font-semibold text-gray-900 mb-1">Add investment</h1>
      <p className="text-sm text-gray-500 mb-6">
        ${remaining.toLocaleString()} remaining in fund
      </p>

      {step === 'url' && (
        <form onSubmit={handleUrlSubmit} className="space-y-4">
          <Field label="Company URL or domain">
            <input
              type="text"
              value={urlInput}
              onChange={e => setUrlInput(e.target.value)}
              required
              placeholder="https://stripe.com"
              className="input"
            />
            <p className="text-xs text-gray-400 mt-1">
              Paste any URL — we strip it to the canonical domain.
            </p>
          </Field>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" className="btn-primary">Look up company</button>
        </form>
      )}

      {step === 'confirm-existing' && existingCompany && (
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <p className="text-xs text-gray-500 mb-1">Found existing company</p>
            <p className="font-medium text-gray-900">{existingCompany.name}</p>
            <p className="text-sm text-gray-500">{existingCompany.canonical_domain}</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => {
              setSelectedCompany(existingCompany)
              if (existingCompany.last_known_valuation) {
                setValuation(String(existingCompany.last_known_valuation))
                setValuationPrefilled(true)
              }
              setStep('amount')
            }}
              className="btn-primary"
            >
              Yes, invest in {existingCompany.name}
            </button>
            <button onClick={() => setStep('url')} className="btn-secondary">Back</button>
          </div>
        </div>
      )}

      {step === 'new-company' && (
        <form onSubmit={handleNewCompanySubmit} className="space-y-4">
          <p className="text-sm text-gray-500">
            No company found for <strong>{domain}</strong>. Add it:
          </p>
          <Field label="Company name">
            <input
              type="text"
              value={companyName}
              onChange={e => setCompanyName(e.target.value)}
              required
              className="input"
            />
          </Field>
          <Field label="Website URL" hint="Optional">
            <input
              type="url"
              value={websiteUrl}
              onChange={e => setWebsiteUrl(e.target.value)}
              className="input"
            />
          </Field>
          <Field label="GitHub URL" hint="Optional">
            <input
              type="url"
              value={githubUrl}
              onChange={e => setGithubUrl(e.target.value)}
              className="input"
              placeholder="https://github.com/…"
            />
          </Field>
          <Field label="Product Hunt URL" hint="Optional">
            <input
              type="url"
              value={phUrl}
              onChange={e => setPhUrl(e.target.value)}
              className="input"
              placeholder="https://www.producthunt.com/posts/…"
            />
          </Field>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Saving…' : 'Add company'}
            </button>
            <button type="button" onClick={() => setStep('url')} className="btn-secondary">
              Back
            </button>
          </div>
        </form>
      )}

      {step === 'amount' && selectedCompany && (
        <form onSubmit={handleInvest} className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <p className="text-xs text-gray-500 mb-1">Investing in</p>
            <p className="font-medium text-gray-900">{selectedCompany.name}</p>
            <p className="text-sm text-gray-500">{selectedCompany.canonical_domain}</p>
          </div>
          <Field label="Investment amount ($)">
            <input
              type="number"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              required
              min={1}
              max={remaining}
              className="input"
              placeholder="250000"
            />
            <p className="text-xs text-gray-400 mt-1">Max: ${remaining.toLocaleString()}</p>
          </Field>
          <Field label="Valuation at investment ($)" hint={valuationPrefilled ? undefined : 'Optional'}>
            {valuationPrefilled ? (
              <>
                <input
                  type="text"
                  value={`$${parseInt(valuation).toLocaleString()}`}
                  readOnly
                  className="input bg-gray-50 text-gray-500 cursor-default"
                />
                <p className="text-xs text-gray-400 mt-1">Verified valuation.</p>
              </>
            ) : (
              <input
                type="number"
                value={valuation}
                onChange={e => setValuation(e.target.value)}
                min={1}
                className="input"
                placeholder="10000000"
              />
            )}
          </Field>
          <Field label="Note" hint="Optional">
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              rows={2}
              className="input resize-none"
              placeholder="Why this company…"
            />
          </Field>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Saving…' : 'Confirm investment'}
            </button>
            <button type="button" onClick={() => setStep('url')} className="btn-secondary">
              Start over
            </button>
          </div>
        </form>
      )}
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

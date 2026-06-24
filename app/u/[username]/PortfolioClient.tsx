'use client'

import { useState } from 'react'
import Link from 'next/link'
import { computeMoic, type DilutionEvent } from '@/lib/utils'

interface Profile {
  id: string
  username: string
  display_name: string | null
}

interface Fund {
  id: string
  name: string
}

interface Company {
  id: string
  name: string
  canonical_domain: string
  website_url: string | null
  last_known_valuation: number | null
}

interface Investment {
  id: string
  amount: number
  valuation_at_investment: number | null
  created_at: string
  fund_id: string
  companies: Company | null
}

interface Props {
  profile: Profile
  funds: Fund[]
  investments: Investment[]
  isOwner: boolean
  dilutionEvents: DilutionEvent[]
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

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatAmount(n: number): string {
  return '$' + n.toLocaleString('en-US')
}

function CompanyAvatar({ company }: { company: Company }) {
  const [failed, setFailed] = useState(false)
  const initials = company.name.slice(0, 2).toUpperCase()
  const bg = nameToColor(company.name)

  if (failed) {
    return (
      <div
        className="w-10 h-10 rounded-lg flex items-center justify-center text-white text-xs font-semibold shrink-0"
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
      className="w-10 h-10 rounded-lg object-contain bg-gray-50 shrink-0"
      onError={() => setFailed(true)}
    />
  )
}

function InvestmentCard({ investment, dilutionEvents }: { investment: Investment; dilutionEvents: DilutionEvent[] }) {
  const company = investment.companies
  if (!company) return null

  const moic = computeMoic(investment.amount, investment.valuation_at_investment, company.last_known_valuation, investment.created_at, dilutionEvents, company.id)
  const moicDisplay = moic === null ? '--' : moic.toFixed(1) + 'x'
  const moicColor = moic === null ? 'text-gray-400' : moic > 1 ? 'text-green-600' : 'text-red-600'

  const inner = (
    <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col gap-3 hover:shadow-sm hover:border-gray-300 transition-all">
      <div className="flex items-center gap-3">
        <CompanyAvatar company={company} />
        <div className="min-w-0">
          <p className="font-semibold text-gray-900 truncate">{company.name}</p>
          <p className="text-sm font-medium text-gray-700">{formatAmount(investment.amount)}</p>
          {investment.valuation_at_investment != null && (
            <p className="text-xs text-gray-400">
              Entry valuation {formatAmount(investment.valuation_at_investment)}
            </p>
          )}
          <p className="text-xs text-gray-400">
            MOIC <span className={moicColor}>{moicDisplay}</span>
          </p>
        </div>
      </div>
      <p className="text-xs text-gray-400">{formatDate(investment.created_at)}</p>
    </div>
  )

  if (company.website_url) {
    return (
      <a href={company.website_url} target="_blank" rel="noopener noreferrer" className="block">
        {inner}
      </a>
    )
  }

  return <div>{inner}</div>
}

export default function PortfolioClient({ profile, funds, investments, isOwner, dilutionEvents }: Props) {
  const [activeFundId, setActiveFundId] = useState<string | 'all'>('all')

  const filtered = activeFundId === 'all'
    ? investments
    : investments.filter((inv) => inv.fund_id === activeFundId)

  const displayName = profile.display_name || profile.username

  let totalCurrentValue = 0
  let totalInvested = 0
  let hasAnyMoicData = false
  for (const inv of investments) {
    const company = inv.companies
    if (!company) continue
    const moic = computeMoic(inv.amount, inv.valuation_at_investment, company.last_known_valuation, inv.created_at, dilutionEvents, company.id)
    if (moic !== null) {
      totalCurrentValue += moic * inv.amount
      totalInvested += inv.amount
      hasAnyMoicData = true
    }
  }
  const portfolioMoic = hasAnyMoicData && totalInvested > 0 ? totalCurrentValue / totalInvested : null

  return (
    <div>
      <div className="text-sm text-gray-500 mb-4">
        <Link href="/" className="hover:text-gray-900">← All funds</Link>
      </div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">{displayName}</h1>
        <p className="text-sm text-gray-500 mt-0.5">Portfolio</p>
      </div>
      {portfolioMoic !== null && (
        <div className="mb-6">
          <span className="text-sm text-gray-500">Portfolio MOIC </span>
          <span className={`text-sm font-semibold ${portfolioMoic > 1 ? 'text-green-600' : 'text-red-600'}`}>
            {portfolioMoic.toFixed(1)}x
          </span>
        </div>
      )}

      {funds.length > 0 && (
        <div className="flex items-center gap-1 mb-6 border-b border-gray-200">
          <Tab active={activeFundId === 'all'} onClick={() => setActiveFundId('all')}>All</Tab>
          {funds.map((fund) => (
            <Tab key={fund.id} active={activeFundId === fund.id} onClick={() => setActiveFundId(fund.id)}>
              {fund.name}
            </Tab>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-400 text-sm">No investments yet.</p>
          {isOwner && (
            <Link href="/funds/new" className="inline-block mt-3 text-sm text-gray-900 underline underline-offset-2">
              Create a fund to get started
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((inv) => (
            <InvestmentCard key={inv.id} investment={inv} dilutionEvents={dilutionEvents} />
          ))}
        </div>
      )}
    </div>
  )
}

function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-2 text-sm transition-colors border-b-2 -mb-px ${
        active
          ? 'border-gray-900 text-gray-900 font-medium'
          : 'border-transparent text-gray-500 hover:text-gray-700'
      }`}
    >
      {children}
    </button>
  )
}

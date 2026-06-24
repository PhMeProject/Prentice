import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import FundPortfolioClient from './FundPortfolioClient'
import { computeMoic, formatCurrency, type DilutionEvent } from '@/lib/utils'

export const revalidate = 0

export default async function FundPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: fund } = await supabase
    .from('funds')
    .select('*')
    .eq('id', id)
    .single()

  if (!fund) notFound()

  const { data: investments } = await supabase
    .from('investments')
    .select('id, amount, valuation_at_investment, note, created_at, companies(id, name, website_url, last_known_valuation)')
    .eq('fund_id', id)
    .order('created_at', { ascending: false })

  const companyIds = (investments ?? []).map((inv) => (inv.companies as unknown as { id: string } | null)?.id).filter(Boolean) as string[]
  const { data: dilutionEvents } = companyIds.length
    ? await supabase
        .from('funding_announcements')
        .select('company_id, created_at')
        .in('company_id', companyIds)
        .eq('status', 'approved')
    : { data: [] }
  const dilutions: DilutionEvent[] = dilutionEvents ?? []

  const remaining = fund.capital_amount - fund.capital_deployed
  const pct = Math.round((fund.capital_deployed / fund.capital_amount) * 100)

  let totalCurrentValue = 0
  let hasAnyMoicData = false
  for (const inv of investments ?? []) {
    const company = inv.companies as unknown as { id: string; last_known_valuation: number | null } | null
    const moic = computeMoic(inv.amount, inv.valuation_at_investment, company?.last_known_valuation ?? null, inv.created_at, dilutions, company?.id ?? '')
    if (moic !== null) {
      const ownership = inv.amount / inv.valuation_at_investment!
      const dilutionCount = dilutions.filter((d) => d.company_id === company?.id && d.created_at > inv.created_at).length
      const currentOwnership = ownership * Math.pow(0.8, dilutionCount)
      totalCurrentValue += currentOwnership * (company?.last_known_valuation ?? 0)
      hasAnyMoicData = true
    }
  }
  const fundMoic = hasAnyMoicData && fund.capital_deployed > 0 ? totalCurrentValue / fund.capital_deployed : null

  const { data: { user } } = await supabase.auth.getUser()
  const isOwner = user?.id === fund.user_id

  const { data: ownerProfile } = await supabase
    .from('profiles')
    .select('username')
    .eq('id', fund.user_id)
    .single()

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <div className="text-sm text-gray-500 mb-1">
            <Link href="/" className="hover:text-gray-900">← All funds</Link>
          </div>
          <h1 className="text-2xl font-semibold text-gray-900">{fund.name}</h1>
          <div className="flex flex-wrap gap-2 mt-2">
            {fund.tag_geography && <Tag>{fund.tag_geography}</Tag>}
            {fund.tag_stage && <Tag>{fund.tag_stage}</Tag>}
            {fund.tag_industry && <Tag>{fund.tag_industry}</Tag>}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {ownerProfile?.username && (
            <Link href={`/u/${ownerProfile.username}`} className="text-sm text-gray-500 hover:text-gray-900">
              View public portfolio →
            </Link>
          )}
          {isOwner && (
            <Link href={`/funds/${id}/invest`} className="btn-primary">
              Add investment
            </Link>
          )}
        </div>
      </div>

      {fund.thesis && (
        <p className="text-gray-600 mb-6 text-sm leading-relaxed">{fund.thesis}</p>
      )}

      <div className="bg-white border border-gray-200 rounded-lg p-5 mb-6">
        <div className="grid grid-cols-5 gap-4 text-center">
          <Stat label="Fund size" value={`$${(fund.capital_amount / 1_000_000).toFixed(0)}M`} />
          <Stat
            label="Deployed"
            value={`$${fund.capital_deployed >= 1_000_000
              ? (fund.capital_deployed / 1_000_000).toFixed(1) + 'M'
              : (fund.capital_deployed / 1_000).toFixed(0) + 'K'}`}
          />
          <Stat
            label="Remaining"
            value={`$${remaining >= 1_000_000
              ? (remaining / 1_000_000).toFixed(1) + 'M'
              : (remaining / 1_000).toFixed(0) + 'K'}`}
          />
          <Stat label="Current Value" value={hasAnyMoicData ? formatCurrency(totalCurrentValue) : '--'} />
          <MoicStat label="MOIC" moic={fundMoic} />
        </div>
        <div className="mt-4 h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gray-900 rounded-full transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-xs text-gray-400 mt-1 text-right">{pct}% deployed</p>
      </div>

      <h2 className="font-medium text-gray-900 mb-3">
        Portfolio ({investments?.length ?? 0})
      </h2>

      <FundPortfolioClient investments={(investments ?? []) as unknown as Investment[]} dilutionEvents={dilutions} />
    </div>
  )
}

interface Investment {
  id: string
  amount: number
  valuation_at_investment: number | null
  note: string | null
  created_at: string
  companies: { id: string; name: string; website_url: string | null; last_known_valuation: number | null } | null
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
      {children}
    </span>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-lg font-semibold text-gray-900">{value}</div>
      <div className="text-xs text-gray-500 mt-0.5">{label}</div>
    </div>
  )
}

function MoicStat({ label, moic }: { label: string; moic: number | null }) {
  const display = moic === null ? '--' : moic.toFixed(1) + 'x'
  const color = moic === null ? 'text-gray-900' : moic > 1 ? 'text-green-600' : 'text-red-600'
  return (
    <div>
      <div className={`text-lg font-semibold ${color}`}>{display}</div>
      <div className="text-xs text-gray-500 mt-0.5">{label}</div>
    </div>
  )
}

import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import PortfolioClient from './PortfolioClient'
import { type DilutionEvent } from '@/lib/utils'

export const revalidate = 0

export default async function PublicPortfolioPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params
  const supabase = await createClient()

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, username, display_name')
    .eq('username', username)
    .single()

  if (!profile) notFound()

  const { data: funds } = await supabase
    .from('funds')
    .select('id, name')
    .eq('user_id', profile.id)
    .order('created_at', { ascending: true })

  const fundIds = (funds ?? []).map((f) => f.id)

  const { data: investments } = fundIds.length
    ? await supabase
        .from('investments')
        .select('id, amount, valuation_at_investment, created_at, fund_id, companies(id, name, canonical_domain, website_url, last_known_valuation)')
        .in('fund_id', fundIds)
        .order('created_at', { ascending: false })
    : { data: [] }

  const companyIds = (investments ?? []).map((inv) => (inv.companies as unknown as { id: string } | null)?.id).filter(Boolean) as string[]
  const { data: dilutionEvents } = companyIds.length
    ? await supabase
        .from('funding_announcements')
        .select('company_id, created_at')
        .in('company_id', companyIds)
        .eq('status', 'approved')
    : { data: [] }
  const dilutions: DilutionEvent[] = dilutionEvents ?? []

  const { data: { user } } = await supabase.auth.getUser()
  const isOwner = user?.id === profile.id

  return (
    <PortfolioClient
      profile={profile}
      funds={funds ?? []}
      investments={(investments ?? []) as unknown as Investment[]}
      isOwner={isOwner}
      dilutionEvents={dilutions}
    />
  )
}

interface Investment {
  id: string
  amount: number
  valuation_at_investment: number | null
  created_at: string
  fund_id: string
  companies: { id: string; name: string; canonical_domain: string; website_url: string | null; last_known_valuation: number | null } | null
}

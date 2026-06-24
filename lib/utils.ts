export interface DilutionEvent {
  company_id: string
  created_at: string
}

export function computeMoic(
  amount: number,
  valuation_at_investment: number | null,
  last_known_valuation: number | null,
  investmentDate: string,
  dilutionEvents: DilutionEvent[],
  companyId: string,
): number | null {
  if (!valuation_at_investment || !last_known_valuation) return null
  const dilutions = dilutionEvents.filter(
    (d) => d.company_id === companyId && d.created_at > investmentDate,
  ).length
  const ownership = amount / valuation_at_investment
  const currentOwnership = ownership * Math.pow(0.8, dilutions)
  const currentStakeValue = currentOwnership * last_known_valuation
  return currentStakeValue / amount
}

export function formatCurrency(n: number): string {
  if (n >= 1_000_000) return '$' + (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return '$' + (n / 1_000).toFixed(0) + 'K'
  return '$' + n.toLocaleString('en-US')
}

export function formatDistance(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function toCanonicalDomain(raw: string): string {
  try {
    let url = raw.trim()
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url
    const hostname = new URL(url).hostname
    return hostname.replace(/^www\./, '')
  } catch {
    return raw.trim().replace(/^www\./, '').toLowerCase()
  }
}

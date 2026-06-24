import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'

export const revalidate = 0

export default async function HomePage() {
  const supabase = await createClient()
  const { data: funds } = await supabase
    .from('funds')
    .select('id, name, capital_amount, capital_deployed, thesis, tag_geography, tag_stage, tag_industry, created_at')
    .order('created_at', { ascending: false })

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">All Funds</h1>
      </div>

      {!funds || funds.length === 0 ? (
        <p className="text-gray-500">
          No funds yet.{' '}
          <Link href="/auth/signup" className="text-gray-900 underline">
            Sign up
          </Link>{' '}
          to create the first one.
        </p>
      ) : (
        <div className="grid gap-4">
          {funds.map((fund) => {
            const pct = Math.round((fund.capital_deployed / fund.capital_amount) * 100)
            return (
              <Link
                key={fund.id}
                href={`/funds/${fund.id}`}
                className="block bg-white border border-gray-200 rounded-lg p-5 hover:border-gray-400 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-gray-900">{fund.name}</h2>
                    {fund.thesis && (
                      <p className="text-sm text-gray-500 mt-1 line-clamp-2">{fund.thesis}</p>
                    )}
                    <div className="flex flex-wrap gap-2 mt-2">
                      {fund.tag_geography && <Tag>{fund.tag_geography}</Tag>}
                      {fund.tag_stage && <Tag>{fund.tag_stage}</Tag>}
                      {fund.tag_industry && <Tag>{fund.tag_industry}</Tag>}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-medium text-gray-900">
                      ${(fund.capital_amount / 1_000_000).toFixed(0)}M
                    </div>
                    <div className="text-xs text-gray-500">{pct}% deployed</div>
                  </div>
                </div>
                <div className="mt-3 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gray-900 rounded-full"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
      {children}
    </span>
  )
}

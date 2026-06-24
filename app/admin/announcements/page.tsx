'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

interface Announcement {
  id: string
  round_type: string
  source_url: string | null
  created_at: string
  companies: { id: string; name: string } | null
}

export default function AdminAnnouncementsPage() {
  const supabase = createClient()
  const [rows, setRows] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [valuations, setValuations] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [toast, setToast] = useState('')

  useEffect(() => {
    supabase
      .from('funding_announcements')
      .select('id, round_type, source_url, created_at, companies(id, name)')
      .eq('status', 'pending')
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        setRows((data as unknown as Announcement[]) ?? [])
        setLoading(false)
      })
  }, [])

  const handleApprove = async (ann: Announcement) => {
    const val = valuations[ann.id]?.trim()
    if (!val) {
      setErrors(e => ({ ...e, [ann.id]: 'Enter a valuation before approving.' }))
      return
    }
    const valNum = parseInt(val, 10)
    if (isNaN(valNum) || valNum <= 0) {
      setErrors(e => ({ ...e, [ann.id]: 'Enter a valid dollar amount.' }))
      return
    }

    const { error: annErr } = await supabase
      .from('funding_announcements')
      .update({ status: 'approved', reviewed_at: new Date().toISOString() })
      .eq('id', ann.id)

    if (annErr) {
      setErrors(e => ({ ...e, [ann.id]: annErr.message }))
      return
    }

    if (ann.companies) {
      const { error: coErr } = await supabase
        .from('companies')
        .update({ last_known_valuation: valNum })
        .eq('id', ann.companies.id)

      if (coErr) {
        setErrors(e => ({ ...e, [ann.id]: coErr.message }))
        return
      }
    }

    setRows(r => r.filter(x => x.id !== ann.id))
    setToast(`Approved ${ann.companies?.name ?? 'company'}.`)
    setTimeout(() => setToast(''), 3000)
  }

  if (loading) return <p className="text-sm text-gray-500">Loading…</p>

  return (
    <div>
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">Pending announcements</h1>

      {toast && (
        <div className="mb-4 px-4 py-3 bg-green-50 border border-green-200 text-green-800 text-sm rounded-lg">
          {toast}
        </div>
      )}

      {rows.length === 0 ? (
        <p className="text-sm text-gray-500">No pending announcements.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs text-gray-500 uppercase tracking-wide">
                <th className="pb-3 pr-4 font-medium">Company</th>
                <th className="pb-3 pr-4 font-medium">Round</th>
                <th className="pb-3 pr-4 font-medium">Source</th>
                <th className="pb-3 pr-4 font-medium">Submitted</th>
                <th className="pb-3 pr-4 font-medium">Verified valuation ($)</th>
                <th className="pb-3 font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map(ann => (
                <tr key={ann.id} className="align-top">
                  <td className="py-4 pr-4 font-medium text-gray-900">{ann.companies?.name ?? '—'}</td>
                  <td className="py-4 pr-4 text-gray-700">{ann.round_type}</td>
                  <td className="py-4 pr-4">
                    {ann.source_url ? (
                      <a
                        href={ann.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline truncate max-w-[180px] block"
                      >
                        {ann.source_url}
                      </a>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="py-4 pr-4 text-gray-500 whitespace-nowrap">
                    {new Date(ann.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-4 pr-4">
                    <div>
                      <input
                        type="number"
                        min={1}
                        value={valuations[ann.id] ?? ''}
                        onChange={e => {
                          setValuations(v => ({ ...v, [ann.id]: e.target.value }))
                          setErrors(err => ({ ...err, [ann.id]: '' }))
                        }}
                        className="input w-40"
                        placeholder="10000000"
                      />
                      {errors[ann.id] && (
                        <p className="text-xs text-red-600 mt-1">{errors[ann.id]}</p>
                      )}
                    </div>
                  </td>
                  <td className="py-4">
                    <button onClick={() => handleApprove(ann)} className="btn-primary whitespace-nowrap">
                      Approve
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

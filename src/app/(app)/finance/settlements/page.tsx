'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Eye, Plus, Send } from 'lucide-react'
import { DataTable } from '@/components/data-table'
import { Badge, Button, ErrorText, PageHeader, Select, fmtDate, fmtMoney, statusLabel } from '@/components/ui'
import { post } from '@/lib/api'
import { useList } from '@/lib/use-list'

type StlRow = {
  id: string
  docNo: string | null
  docDate: string
  status: string
  title: string
  caId: string
  caDocNo: string | null
  caTitle: string | null
  advanceAmount: string
  spentAmount: string
  differenceAmount: string
  currencyCode: string
  ownerName: string
  lineCount: number
}

export default function SettlementsPage() {
  const [status, setStatus] = useState('')
  const list = useList<StlRow>('/settlements', 'createdAt:desc', { status: status || undefined })
  const [error, setError] = useState<string | null>(null)

  const submitDoc = async (id: string) => {
    setError(null)
    try {
      await post(`/settlements/${id}/submit`)
      list.reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div>
      <PageHeader
        title="Cash Advance Settlements (STL)"
        subtitle="Account for actual realizations against disbursed Cash Advances, calculate refund or top-up differences, and route for approval."
        actions={
          <Link href="/finance/settlements/new"><Button>
            <Plus className="h-4 w-4" />
            <span>New Settlement</span>
          </Button></Link>
        }
      />

      <ErrorText error={error} />

      <DataTable
        list={list}
        columns={[
          {
            key: 'docNo',
            header: 'STL Number',
            sortable: true,
            render: (r) => (
              <Link className="font-semibold text-brand-600 hover:underline" href={`/finance/settlements/${r.id}`}>
                {r.docNo ?? '(Draft)'}
              </Link>
            ),
          },
          { key: 'title', header: 'Title' },
          {
            key: 'caDocNo',
            header: 'Cash Advance Ref.',
            render: (r) => (
              <Link href={`/documents/${r.caId}`} className="font-mono text-xs font-semibold text-brand-600 hover:underline">
                {r.caDocNo ?? r.caTitle}
              </Link>
            ),
          },
          { key: 'docDate', header: 'Date', sortable: true, render: (r) => fmtDate(r.docDate) },
          {
            key: 'advanceAmount',
            header: 'Advance Amount',
            render: (r) => fmtMoney(r.advanceAmount, r.currencyCode),
          },
          {
            key: 'spentAmount',
            header: 'Actual Spent',
            sortable: true,
            render: (r) => <span className="font-semibold text-gray-900">{fmtMoney(r.spentAmount, r.currencyCode)}</span>,
          },
          {
            key: 'differenceAmount',
            header: 'Difference (Refund / Top-up)',
            render: (r) => {
              const d = Number(r.differenceAmount)
              return (
                <span className={`font-semibold ${d < 0 ? 'text-error-600' : 'text-emerald-700'}`}>
                  {fmtMoney(r.differenceAmount, r.currencyCode)}
                </span>
              )
            },
          },
          { key: 'ownerName', header: 'Submitted By' },
          { key: 'status', header: 'Status', sortable: true, render: (r) => <Badge value={r.status} /> },
          {
            key: '_a',
            header: 'Actions',
            render: (r) => (
              <div className="flex items-center gap-1.5">
                <Link
                  href={`/finance/settlements/${r.id}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Detail / Edit</span>
                </Link>
                {['DRAFT', 'RETURNED'].includes(r.status) && (
                  <button
                    type="button"
                    onClick={() => submitDoc(r.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-600 hover:bg-brand-100"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Submit</span>
                  </button>
                )}
              </div>
            ),
          },
        ]}
        actions={
          <Select
            className="h-[40px] w-44"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              list.setPage(1)
            }}
          >
            <option value="">All Statuses</option>
            {['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'CLOSED', 'RETURNED', 'REJECTED'].map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </Select>
        }
      />
    </div>
  )
}

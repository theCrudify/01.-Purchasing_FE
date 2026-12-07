'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Eye, Plus, Send } from 'lucide-react'
import { DataTable } from '@/components/data-table'
import { Badge, Button, ErrorText, PageHeader, Select, fmtDate, fmtMoney, statusLabel } from '@/components/ui'
import { post } from '@/lib/api'
import { useList } from '@/lib/use-list'
import { useAreaHref } from '@/lib/area-href'

type QuoRow = {
  id: string
  docNo: string | null
  docDate: string
  status: string
  title: string
  bpCode: string | null
  bpName: string | null
  rfqDocNo: string | null
  bpReference: string | null
  validUntil: string | null
  currencyCode: string
  totalAmount: string
  ownerName: string
  lineCount: number
}

export default function QuotationsPage() {
  const [status, setStatus] = useState('')
  const to = useAreaHref()
  const list = useList<QuoRow>('/quotations', 'createdAt:desc', { status: status || undefined })
  const [error, setError] = useState<string | null>(null)

  const submitDoc = async (id: string) => {
    setError(null)
    try {
      await post(`/quotations/${id}/submit`)
      list.reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div>
      <PageHeader
        title="Vendor Quotations (QUO)"
        subtitle="Record, evaluate, and compare supplier price quotations submitted against RFQs."
        actions={
          <Link href={to('/purchasing/quotations/new')}><Button>
            <Plus className="h-4 w-4" />
            <span>New Quotation</span>
          </Button></Link>
        }
      />

      <ErrorText error={error} />

      <DataTable
        list={list}
        columns={[
          {
            key: 'docNo',
            header: 'Quotation No',
            sortable: true,
            render: (r) => (
              <Link className="font-semibold text-brand-600 hover:underline" href={to(`/purchasing/quotations/${r.id}`)}>
                {r.docNo ?? '(Draft)'}
              </Link>
            ),
          },
          { key: 'title', header: 'Title' },
          {
            key: 'bpName',
            header: 'Vendor',
            render: (r) => (
              <div>
                <div className="font-medium text-gray-900">{r.bpName ?? '—'}</div>
                <div className="font-mono text-xs text-gray-500">{r.bpCode}</div>
              </div>
            ),
          },
          { key: 'rfqDocNo', header: 'Ref. RFQ' },
          { key: 'validUntil', header: 'Valid Until', render: (r) => fmtDate(r.validUntil) },
          {
            key: 'totalAmountBase',
            header: 'Quoted Total',
            sortable: true,
            render: (r) => <span className="font-semibold">{fmtMoney(r.totalAmount, r.currencyCode)}</span>,
          },
          { key: 'status', header: 'Status', sortable: true, render: (r) => <Badge value={r.status} /> },
          {
            key: '_a',
            header: 'Actions',
            render: (r) => (
              <div className="flex items-center gap-1.5">
                <Link
                  href={to(`/purchasing/quotations/${r.id}`)}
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
            aria-label="Filter status"
          >
            <option value="">All Statuses</option>
            {['DRAFT', 'SUBMITTED', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'].map((s) => (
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

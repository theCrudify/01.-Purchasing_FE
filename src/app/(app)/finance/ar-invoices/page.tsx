'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Eye, Plus, Send } from 'lucide-react'
import { DataTable } from '@/components/data-table'
import { Badge, Button, ErrorText, PageHeader, Select, fmtDate, fmtMoney, statusLabel } from '@/components/ui'
import { post } from '@/lib/api'
import { useList } from '@/lib/use-list'

type AriRow = {
  id: string
  docNo: string | null
  invoiceDate: string
  dueDate: string | null
  status: string
  title: string
  bpCode: string | null
  bpName: string | null
  invoiceKind: string
  customerPoNo: string | null
  commercialInvoiceNo: string | null
  taxInvoiceNo: string | null
  subtotalAmount: string
  vatAmount: string
  netReceivable: string
  currencyCode: string
  totalAmount: string
  ownerName: string
}

export default function ArInvoicesPage() {
  const [status, setStatus] = useState('')
  const list = useList<AriRow>('/ar-invoices', 'createdAt:desc', { status: status || undefined })
  const [error, setError] = useState<string | null>(null)

  const submitDoc = async (id: string) => {
    setError(null)
    try {
      await post(`/ar-invoices/${id}/submit`)
      list.reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div>
      <PageHeader
        title="AR Invoices (ARI)"
        subtitle="Issue accounts receivable customer billing invoices, credit memos, and tax invoices."
        actions={
          <Link href="/finance/ar-invoices/new"><Button>
            <Plus className="h-4 w-4" />
            <span>New AR Invoice</span>
          </Button></Link>
        }
      />

      <ErrorText error={error} />

      <DataTable
        list={list}
        columns={[
          {
            key: 'docNo',
            header: 'ARI Number',
            sortable: true,
            render: (r) => (
              <Link className="font-semibold text-brand-600 hover:underline" href={`/finance/ar-invoices/${r.id}`}>
                {r.docNo ?? '(Draft)'}
              </Link>
            ),
          },
          { key: 'title', header: 'Title' },
          {
            key: 'bpName',
            header: 'Customer / Partner',
            render: (r) => (
              <div>
                <div className="font-medium text-gray-900">{r.bpName}</div>
                <div className="font-mono text-xs text-gray-500">{r.bpCode}</div>
              </div>
            ),
          },
          { key: 'customerPoNo', header: 'Customer PO', render: (r) => <span className="font-mono text-xs">{r.customerPoNo ?? '—'}</span> },
          { key: 'invoiceDate', header: 'Inv Date', sortable: true, render: (r) => fmtDate(r.invoiceDate) },
          { key: 'dueDate', header: 'Due Date', sortable: true, render: (r) => fmtDate(r.dueDate) },
          {
            key: 'totalAmount',
            header: 'Net Receivable',
            sortable: true,
            render: (r) => <span className="font-semibold text-gray-900">{fmtMoney(r.netReceivable, r.currencyCode)}</span>,
          },
          { key: 'status', header: 'Status', sortable: true, render: (r) => <Badge value={r.status} /> },
          {
            key: '_a',
            header: 'Actions',
            render: (r) => (
              <div className="flex items-center gap-1.5">
                <Link
                  href={`/finance/ar-invoices/${r.id}`}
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
            {['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'RETURNED', 'REJECTED'].map(
              (s) => (
                <option key={s} value={s}>
                  {statusLabel(s)}
                </option>
              )
            )}
          </Select>
        }
      />
    </div>
  )
}

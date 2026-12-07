'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Eye, Plus, Send } from 'lucide-react'
import { DataTable } from '@/components/data-table'
import { Badge, Button, ErrorText, PageHeader, Select, fmtDate, fmtMoney, statusLabel } from '@/components/ui'
import { post } from '@/lib/api'
import { useList } from '@/lib/use-list'
import { useAreaHref } from '@/lib/area-href'

type InvRow = {
  id: string
  docNo: string | null
  invoiceDate: string
  dueDate: string | null
  status: string
  title: string
  bpCode: string | null
  bpName: string | null
  invoiceKind: string
  poDocNo: string | null
  bpInvoiceNo: string
  taxInvoiceNo: string | null
  transactionAmount: string
  vatAmount: string
  whtAmount: string
  netPayable: string
  currencyCode: string
  totalAmount: string
  ownerName: string
}

export default function ApInvoicesPage() {
  const [status, setStatus] = useState('')
  const to = useAreaHref()
  const list = useList<InvRow>('/ap-invoices', 'createdAt:desc', { status: status || undefined })
  const [error, setError] = useState<string | null>(null)

  const submitDoc = async (id: string) => {
    setError(null)
    try {
      await post(`/ap-invoices/${id}/submit`)
      list.reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div>
      <PageHeader
        title="AP Invoices (INV)"
        subtitle="Record and verify supplier accounts payable invoices, down payment invoices, and tax invoices (Faktur Pajak) for OPAP disbursement."
        actions={
          <Link href={to('/finance/ap-invoices/new')}><Button>
            <Plus className="h-4 w-4" />
            <span>New AP Invoice</span>
          </Button></Link>
        }
      />

      <ErrorText error={error} />

      <DataTable
        list={list}
        columns={[
          {
            key: 'docNo',
            header: 'INV Number',
            sortable: true,
            render: (r) => (
              <Link className="font-semibold text-brand-600 hover:underline" href={to(`/finance/ap-invoices/${r.id}`)}>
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
                <div className="font-medium text-gray-900">{r.bpName}</div>
                <div className="font-mono text-xs text-gray-500">{r.bpCode}</div>
              </div>
            ),
          },
          { key: 'bpInvoiceNo', header: 'Vendor Inv No.', render: (r) => <span className="font-mono text-xs">{r.bpInvoiceNo}</span> },
          { key: 'poDocNo', header: 'PO Ref.', render: (r) => <span className="font-mono text-xs">{r.poDocNo ?? '—'}</span> },
          { key: 'invoiceDate', header: 'Inv Date', sortable: true, render: (r) => fmtDate(r.invoiceDate) },
          { key: 'dueDate', header: 'Due Date', sortable: true, render: (r) => fmtDate(r.dueDate) },
          {
            key: 'totalAmount',
            header: 'Net Payable',
            sortable: true,
            render: (r) => <span className="font-semibold text-gray-900">{fmtMoney(r.netPayable, r.currencyCode)}</span>,
          },
          { key: 'status', header: 'Status', sortable: true, render: (r) => <Badge value={r.status} /> },
          {
            key: '_a',
            header: 'Actions',
            render: (r) => (
              <div className="flex items-center gap-1.5">
                <Link
                  href={to(`/finance/ap-invoices/${r.id}`)}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Detail / Edit</span>
                </Link>
                {['DRAFT', 'SUBMITTED', 'RETURNED'].includes(r.status) && (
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
            {['DRAFT', 'SUBMITTED', 'PENDING_APPROVAL', 'APPROVED', 'PAYMENT_PROCESSING', 'PARTIALLY_PAID', 'PAID', 'RETURNED', 'REJECTED'].map(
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

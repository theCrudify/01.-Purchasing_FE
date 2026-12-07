'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Eye, Plus, Send } from 'lucide-react'
import { DataTable } from '@/components/data-table'
import { Badge, Button, ErrorText, PageHeader, Select, fmtDate, fmtMoney, statusLabel } from '@/components/ui'
import { post } from '@/lib/api'
import { useList } from '@/lib/use-list'

type RmbRow = {
  id: string
  docNo: string | null
  docDate: string
  status: string
  title: string
  departmentName: string | null
  payeeType: string
  employeeName: string | null
  bpName: string | null
  transactionTypeName: string | null
  referenceNo: string | null
  currencyCode: string
  totalAmount: string
  ownerName: string
  lineCount: number
}

export default function ReimbursementsPage() {
  const [status, setStatus] = useState('')
  const list = useList<RmbRow>('/reimbursements', 'createdAt:desc', { status: status || undefined })
  const [error, setError] = useState<string | null>(null)

  const submitDoc = async (id: string) => {
    setError(null)
    try {
      await post(`/reimbursements/${id}/submit`)
      list.reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div>
      <PageHeader
        title="Reimbursements (RMB)"
        subtitle="Submit employee or operational expense reimbursement claims with receipt breakdown for approval and Outgoing Reimbursement payment."
        actions={
          <Link href="/finance/reimbursements/new"><Button>
            <Plus className="h-4 w-4" />
            <span>New Reimbursement</span>
          </Button></Link>
        }
      />

      <ErrorText error={error} />

      <DataTable
        list={list}
        columns={[
          {
            key: 'docNo',
            header: 'RMB Number',
            sortable: true,
            render: (r) => (
              <Link className="font-semibold text-brand-600 hover:underline" href={`/finance/reimbursements/${r.id}`}>
                {r.docNo ?? '(Draft)'}
              </Link>
            ),
          },
          { key: 'title', header: 'Claim Title' },
          {
            key: 'employeeName',
            header: 'Claimant / Payee',
            render: (r) => <span>{r.payeeType === 'BP' ? r.bpName : r.employeeName}</span>,
          },
          { key: 'departmentName', header: 'Department' },
          { key: 'transactionTypeName', header: 'Transaction Type' },
          { key: 'docDate', header: 'Claim Date', sortable: true, render: (r) => fmtDate(r.docDate) },
          {
            key: 'totalAmountBase',
            header: 'Claim Total',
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
                  href={`/finance/reimbursements/${r.id}`}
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
            {['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'PAYMENT_PROCESSING', 'PAID', 'RETURNED', 'REJECTED'].map((s) => (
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

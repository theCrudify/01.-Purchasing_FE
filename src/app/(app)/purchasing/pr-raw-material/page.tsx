'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Eye, Plus, Send } from 'lucide-react'
import { DataTable } from '@/components/data-table'
import { Badge, Button, ErrorText, PageHeader, Select, fmtDate, fmtMoney, statusLabel } from '@/components/ui'
import { post } from '@/lib/api'
import { useList } from '@/lib/use-list'

type PrRow = {
  id: string
  docNo: string | null
  docDate: string
  requiredDate: string
  status: string
  title: string
  departmentName: string | null
  purchaseClassCode: string | null
  purchaseClassName: string | null
  sourcingMethod: string
  currencyCode: string
  totalAmount: string
  ownerName: string
  lineCount: number
}

export default function PurchaseRequestRawMaterialPage() {
  const [status, setStatus] = useState('')
  const list = useList<PrRow>('/pr', 'createdAt:desc', {
    status: status || undefined,
    purchaseClassCode: 'RAW_MAT',
  })
  const [error, setError] = useState<string | null>(null)

  const submitDoc = async (id: string) => {
    setError(null)
    try {
      await post(`/pr/${id}/submit`)
      list.reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div>
      <PageHeader
        title="Purchase Request — Raw Material (PR Raw Material)"
        subtitle="Dedicated requisition module for production raw materials, chemical resin, solvent, pigment, and bulk manufacturing supplies."
        actions={
          <Link href="/purchasing/pr-raw-material/new"><Button>
            <Plus className="h-4 w-4" />
            <span>New PR Raw Material</span>
          </Button></Link>
        }
      />

      <ErrorText error={error} />

      <DataTable
        list={list}
        columns={[
          {
            key: 'docNo',
            header: 'PR Number',
            sortable: true,
            render: (r) => (
              <Link className="font-semibold text-brand-600 hover:underline" href={`/purchasing/pr-raw-material/${r.id}`}>
                {r.docNo ?? '(Draft)'}
              </Link>
            ),
          },
          { key: 'title', header: 'Raw Material Requisition Title' },
          { key: 'departmentName', header: 'Department' },
          {
            key: 'purchaseClassName',
            header: 'Class',
            render: (r) => <Badge value={r.purchaseClassCode ?? 'RAW_MAT'} />,
          },
          { key: 'requiredDate', header: 'Required Date', sortable: true, render: (r) => fmtDate(r.requiredDate) },
          { key: 'lineCount', header: 'Materials', render: (r) => `${r.lineCount} item(s)` },
          {
            key: 'totalAmountBase',
            header: 'Est. Total',
            sortable: true,
            render: (r) => <span className="font-semibold">{fmtMoney(r.totalAmount, r.currencyCode)}</span>,
          },
          { key: 'ownerName', header: 'Requester' },
          { key: 'status', header: 'Status', sortable: true, render: (r) => <Badge value={r.status} /> },
          {
            key: '_a',
            header: 'Actions',
            render: (r) => (
              <div className="flex items-center gap-1.5">
                <Link
                  href={`/purchasing/pr-raw-material/${r.id}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Detail / Edit</span>
                </Link>
                {['DRAFT', 'RETURNED', 'REVISION_REQUIRED'].includes(r.status) && (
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
            {['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'RETURNED', 'REJECTED', 'CANCELLED'].map((s) => (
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

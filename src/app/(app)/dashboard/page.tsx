'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  CreditCard,
  Database,
  FileCheck2,
  FileText,
  Plus,
  ShieldCheck,
} from 'lucide-react'
import { Badge, Button, Card, ErrorText, PageHeader, fmtDateTime, fmtMoney } from '@/components/ui'
import { Legend, MonthlyBars, StatusBar } from '@/components/dashboard-charts'
import { api, type Paged } from '@/lib/api'
import { docHref } from '@/lib/doc-links'
import { useMe } from '@/lib/me'

type DashboardData = {
  pendingApprovals: number
  unreadNotifications: number
  myDocuments: { docType: string; status: string; n: number }[]
  monthly: { month: string; draft: number; pending: number; approved: number }[]
  recentNotifications: { id: string; title: string; readAt: string | null; createdAt: string }[]
}

type ApprovalTask = {
  id: string
  documentId: string
  docType: string
  docNo: string
  title: string
  ownerName: string
  stepName: string
  startedAt: string
  currencyCode: string
  totalAmount: string
  docStatus: string
}

const DOC_TYPES: { code: string; name: string; href: string }[] = [
  { code: 'PR', name: 'Purchase Request & PR Raw Material', href: '/purchasing/pr' },
  { code: 'RFQ', name: 'Request for Quotation', href: '/purchasing/rfq' },
  { code: 'QUO', name: 'Vendor Quotation', href: '/purchasing/quotations' },
  { code: 'CTR', name: 'Purchase Contract', href: '/purchasing/contracts' },
  { code: 'PO', name: 'Purchase Order', href: '/purchasing/po' },
  { code: 'GR', name: 'Goods Receipt', href: '/purchasing/gr' },
  { code: 'CA', name: 'Cash Advance (Kasbon)', href: '/finance/cash-advances' },
  { code: 'STL', name: 'Cash Advance Settlement', href: '/finance/settlements' },
  { code: 'RMB', name: 'Reimbursement Claim', href: '/finance/reimbursements' },
  { code: 'INV', name: 'AP Invoice (Tagihan Vendor)', href: '/finance/ap-invoices' },
  { code: 'PAY', name: 'Outgoing Payment', href: '/finance/outgoing-ap' },
  { code: 'ARI', name: 'AR Invoice (Tagihan Customer)', href: '/finance/ar-invoices' },
  { code: 'SVR', name: 'Supplier Verification', href: '/vendors/verifications' },
]

const QUICK_CREATE = [
  { href: '/purchasing/pr/new', title: 'Buat Purchase Request', desc: 'Ajukan pembelian barang atau jasa', icon: FileText },
  { href: '/purchasing/rfq/new', title: 'Terbitkan Tender (RFQ)', desc: 'Undang rekanan untuk penawaran harga', icon: Database },
  { href: '/purchasing/po/new', title: 'Buat Purchase Order', desc: 'Terbitkan PO langsung ke supplier', icon: CreditCard },
  { href: '/vendors/verifications', title: 'Verifikasi Vendor', desc: 'Review onboarding rekanan baru', icon: ShieldCheck },
]

export default function Dashboard() {
  const me = useMe()
  const [d, setD] = useState<DashboardData | null>(null)
  const [tasks, setTasks] = useState<ApprovalTask[]>([])
  const [showAllTypes, setShowAllTypes] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      api<{ data: DashboardData }>('/dashboard'),
      api<Paged<ApprovalTask>>('/approvals/tasks?pageSize=6&sort=startedAt:asc').catch(() => ({
        data: [],
        meta: { page: 1, pageSize: 6, total: 0, totalPages: 1 },
      })),
    ])
      .then(([dashRes, taskRes]) => {
        setD(dashRes.data)
        setTasks(taskRes.data ?? [])
      })
      .catch((e) => setError(e.message))
  }, [])

  const totalMyDocs = d ? d.myDocuments.reduce((acc, curr) => acc + Number(curr.n), 0) : 0
  const approvedDocs = d
    ? d.myDocuments
        .filter((x) => ['APPROVED', 'ISSUED', 'POSTED', 'PAID'].includes(x.status))
        .reduce((acc, curr) => acc + Number(curr.n), 0)
    : 0
  const pendingMyDocs = d
    ? d.myDocuments
        .filter((x) => ['PENDING_APPROVAL', 'SUBMITTED'].includes(x.status))
        .reduce((acc, curr) => acc + Number(curr.n), 0)
    : 0
  const draftMyDocs = d
    ? d.myDocuments
        .filter((x) => ['DRAFT', 'RETURNED', 'REVISION_REQUIRED'].includes(x.status))
        .reduce((acc, curr) => acc + Number(curr.n), 0)
    : 0

  const summaryRows = DOC_TYPES.map((dt) => {
    const rows = d?.myDocuments.filter((x) => x.docType === dt.code) ?? []
    const draft = rows
      .filter((x) => ['DRAFT', 'RETURNED', 'REVISION_REQUIRED'].includes(x.status))
      .reduce((a, b) => a + Number(b.n), 0)
    const pending = rows
      .filter((x) => ['PENDING_APPROVAL', 'SUBMITTED'].includes(x.status))
      .reduce((a, b) => a + Number(b.n), 0)
    const approved = rows
      .filter((x) => ['APPROVED', 'ISSUED', 'POSTED', 'PAID'].includes(x.status))
      .reduce((a, b) => a + Number(b.n), 0)
    const total = rows.reduce((a, b) => a + Number(b.n), 0)
    return { ...dt, draft, pending, approved, total }
  })

  const visibleSummary = showAllTypes || summaryRows.every((r) => r.total === 0)
    ? summaryRows
    : summaryRows.filter((r) => r.total > 0)

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Dashboard${me ? ` — ${me.displayName}` : ''}`}
        subtitle="Ringkasan tugas persetujuan, status dokumen pengadaan, dan notifikasi terbaru."
        actions={
          <>
            <Link href="/purchasing/pr/new">
              <Button>
                <Plus className="h-4 w-4" />
                <span>Buat Purchase Request</span>
              </Button>
            </Link>
            <Link href="/purchasing/po">
              <Button variant="secondary">
                <FileCheck2 className="h-4 w-4" />
                <span>Purchase Orders</span>
              </Button>
            </Link>
          </>
        }
      />

      <ErrorText error={error} />

      {/* 4 Uniform Metric Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Link
          href="/approvals"
          className="group rounded-xl border border-gray-200 bg-white p-4 sm:p-5 shadow-theme-xs hover:border-brand-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase leading-tight tracking-wider text-gray-500 sm:text-[11px]">
              Pending My Approval
            </span>
            <div className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-700 group-hover:border-brand-200 group-hover:bg-brand-50 group-hover:text-brand-600 transition-colors">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-gray-900">{d?.pendingApprovals ?? 0}</p>
          <p className="mt-1 flex items-center gap-1 text-xs font-medium text-brand-600">
            <span>Review pending tasks</span>
            <ArrowRight className="h-3 w-3" />
          </p>
        </Link>

        <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5 shadow-theme-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase leading-tight tracking-wider text-gray-500 sm:text-[11px]">
              My Total Documents
            </span>
            <div className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-700">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-gray-900">{totalMyDocs}</p>
          <p className="mt-1 text-xs text-gray-500">
            {pendingMyDocs} in approval · {draftMyDocs} draft
          </p>
          <StatusBar className="mt-3 h-1.5" counts={{ draft: draftMyDocs, pending: pendingMyDocs, approved: approvedDocs }} />
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5 shadow-theme-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase leading-tight tracking-wider text-gray-500 sm:text-[11px]">
              Approved Documents
            </span>
            <div className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-700">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-gray-900">{approvedDocs}</p>
          <p className="mt-1 text-xs text-gray-500">
            {totalMyDocs > 0 ? `${Math.round((approvedDocs / totalMyDocs) * 100)}% completion rate` : 'No documents submitted yet'}
          </p>
        </div>

        <Link
          href="/notifications"
          className="group rounded-xl border border-gray-200 bg-white p-4 sm:p-5 shadow-theme-xs hover:border-brand-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase leading-tight tracking-wider text-gray-500 sm:text-[11px]">
              Unread Notifications
            </span>
            <div className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-700 group-hover:border-brand-200 group-hover:bg-brand-50 group-hover:text-brand-600 transition-colors">
              <Bell className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-gray-900">{d?.unreadNotifications ?? 0}</p>
          <p className="mt-1 flex items-center gap-1 text-xs font-medium text-brand-600">
            <span>View notification feed</span>
            <ArrowRight className="h-3 w-3" />
          </p>
        </Link>
      </div>

      {/* Main Content Grid: 8/4 balanced columns */}
      <div className="grid grid-cols-12 gap-6 items-start">
        <div className="col-span-12 space-y-6 xl:col-span-8">
          <Card
            title="Tren Dokumen Saya"
            desc="Jumlah dokumen per bulan (tanggal dokumen), 6 bulan terakhir, menurut tahap persetujuan."
            actions={<Legend />}
          >
            {!d ? <div className="h-56 animate-pulse rounded-lg bg-gray-50" />
              : d.monthly?.length ? <MonthlyBars data={d.monthly} />
              : <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-gray-200 text-sm text-gray-500">Belum ada data tren untuk ditampilkan.</div>}
          </Card>

          <Card
            noPadding
            title="Waiting for My Approval"
            desc="Dokumen yang saat ini ditugaskan atau didelegasikan ke kotak masuk Anda."
            actions={
              <Link href="/approvals" className="text-xs font-semibold text-brand-600 hover:underline">
                View all →
              </Link>
            }
          >
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className={`${tasks.length === 0 ? "hidden " : ""}border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500`}>
                  <tr>
                    <th className="px-5 py-3">Document</th>
                    <th className="hidden px-4 py-3 md:table-cell">Title</th>
                    <th className="hidden px-4 py-3 2xl:table-cell">Requester</th>
                    <th className="hidden px-4 py-3 2xl:table-cell">Step</th>
                    <th className="hidden px-4 py-3 text-right md:table-cell">Amount</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {tasks.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-xs text-gray-500">
                        Tidak ada dokumen yang menunggu persetujuan Anda saat ini.
                      </td>
                    </tr>
                  ) : (
                    tasks.map((t) => (
                      <tr key={t.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-5 py-3">
                          <span className="whitespace-nowrap">
                            <span className="mr-2 rounded border border-gray-200 bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-gray-700">
                              {t.docType}
                            </span>
                            <span className="font-semibold text-gray-900">{t.docNo}</span>
                          </span>
                          <span className="mt-1 block text-xs text-gray-600 md:hidden">{t.title}</span>
                          <span className="block text-xs text-gray-500 2xl:hidden">{t.ownerName} · {t.stepName}<span className="md:hidden"> · <span className="font-semibold tabular-nums text-gray-900">{fmtMoney(t.totalAmount, t.currencyCode)}</span></span></span>
                        </td>
                        <td className="hidden max-w-[200px] truncate px-4 py-3 text-gray-700 md:table-cell">{t.title}</td>
                        <td className="hidden px-4 py-3 text-xs text-gray-600 whitespace-nowrap 2xl:table-cell">{t.ownerName}</td>
                        <td className="hidden px-4 py-3 whitespace-nowrap 2xl:table-cell">
                          <Badge value="PENDING" />
                          <span className="ml-1.5 text-xs text-gray-600">{t.stepName}</span>
                        </td>
                        <td className="hidden px-4 py-3 text-right text-xs font-semibold tabular-nums text-gray-900 whitespace-nowrap md:table-cell">
                          {fmtMoney(t.totalAmount, t.currencyCode)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <Link
                            href={docHref(t.docType, t.documentId)}
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                          >
                            <span>Open</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <Card
            noPadding
            title="Document Summary by Type & Status"
            desc="Distribusi dokumen yang Anda buat berdasarkan tahap persetujuan."
            actions={
              summaryRows.some((r) => r.total > 0) && summaryRows.some((r) => r.total === 0) ? (
                <button
                  type="button"
                  onClick={() => setShowAllTypes((v) => !v)}
                  className="text-xs font-semibold text-brand-600 hover:underline cursor-pointer"
                >
                  {showAllTypes ? 'Active types only' : `Show all (${summaryRows.length})`}
                </button>
              ) : undefined
            }
          >
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="hidden px-5 py-3 sm:table-cell">Code</th>
                    <th className="px-5 py-3 sm:px-4">Document Type</th>
                    <th className="hidden px-4 py-3 text-center sm:table-cell">Draft / Returned</th>
                    <th className="hidden px-4 py-3 text-center sm:table-cell">Pending</th>
                    <th className="hidden px-4 py-3 text-center sm:table-cell">Approved / Issued</th>
                    <th className="px-4 py-3 sm:hidden xl:table-cell">Progress</th>
                    <th className="px-5 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {visibleSummary.map((dt) => (
                    <tr key={dt.code} className="hover:bg-gray-50 transition-colors">
                      <td className="hidden px-5 py-3 sm:table-cell">
                        <span className="inline-flex items-center rounded border border-gray-200 bg-gray-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-gray-800">
                          {dt.code}
                        </span>
                      </td>
                      <td className="px-5 py-3 font-medium text-gray-800 sm:px-4">
                        <Link href={dt.href} className="hover:text-brand-600 hover:underline">
                          {dt.name}
                        </Link>
                      </td>
                      <td className="hidden px-4 py-3 text-center text-xs font-medium tabular-nums text-gray-600 sm:table-cell">{dt.draft}</td>
                      <td className="hidden px-4 py-3 text-center text-xs font-medium tabular-nums text-gray-600 sm:table-cell">{dt.pending}</td>
                      <td className="hidden px-4 py-3 text-center text-xs font-medium tabular-nums text-gray-600 sm:table-cell">{dt.approved}</td>
                      <td className="w-28 px-4 py-3 sm:hidden xl:table-cell"><StatusBar counts={dt} /></td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums text-gray-900">{dt.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Right 4 Columns */}
        <div className="col-span-12 space-y-6 xl:col-span-4">
          <Card title="Quick Actions" desc="Mulai transaksi atau tinjauan baru.">
            <div className="divide-y divide-gray-100 -my-2">
              {QUICK_CREATE.map((s) => {
                const Icon = s.icon
                return (
                  <Link
                    key={s.href}
                    href={s.href}
                    className="group flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-600 group-hover:border-brand-200 group-hover:bg-brand-50 group-hover:text-brand-600 transition-colors">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-gray-900 group-hover:text-brand-600 transition-colors">
                          {s.title}
                        </p>
                        <p className="truncate text-[11px] text-gray-500">{s.desc}</p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-gray-400 group-hover:text-brand-600 transition-colors" />
                  </Link>
                )
              })}
            </div>
          </Card>

          <Card
            title="Recent Notifications"
            desc="Pembaruan sistem dan persetujuan terbaru."
            actions={
              <Link href="/notifications" className="text-xs font-semibold text-brand-600 hover:underline">
                All →
              </Link>
            }
          >
            {!d?.recentNotifications.length ? (
              <p className="py-6 text-center text-xs text-gray-400">Belum ada notifikasi terbaru.</p>
            ) : (
              <ul className="divide-y divide-gray-100 -my-2">
                {d.recentNotifications.map((n) => (
                  <li key={n.id} className="flex items-start gap-2.5 py-2.5">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        n.readAt ? 'bg-gray-300' : 'bg-brand-600'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs ${n.readAt ? 'text-gray-600' : 'font-semibold text-gray-900'}`}>
                        {n.title}
                      </p>
                      <span className="mt-0.5 block text-[11px] text-gray-400">{fmtDateTime(n.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

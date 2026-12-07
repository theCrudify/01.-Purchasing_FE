'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowRight, Award, Check, CheckCircle2, GitBranch, Lock, Send } from 'lucide-react'
import { api, post } from '@/lib/api'
import { useAreaHref } from '@/lib/area-href'
import { docHref } from '@/lib/doc-links'
import { useMe } from '@/lib/me'
import { Badge, Button, Card, ErrorText, fmtDate, fmtMoney } from '../ui'
import type { DocView } from './index'

/** Happy-path lifecycle per document type; side exits (cancel/reject/return) show as the current badge instead. */
const LIFECYCLE: Record<string, string[]> = {
  PR: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'CLOSED'],
  RFQ: ['DRAFT', 'PUBLISHED', 'CLOSED', 'AWARDED'],
  QUO: ['DRAFT', 'SUBMITTED', 'AWARDED'],
  CTR: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'CLOSED'],
  PO: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'],
  GR: ['DRAFT', 'POSTED'],
  INV: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'PAYMENT_PROCESSING', 'PAID'],
  ARI: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ISSUED', 'PAID'],
  CA: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'PAYMENT_PROCESSING', 'DISBURSED', 'SETTLED', 'CLOSED'],
  STL: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'CLOSED'],
  RMB: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'PAYMENT_PROCESSING', 'PAID'],
  PAY: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SENT_TO_BANK', 'COMPLETED'],
}

export function LifecycleStepper({ doc }: { doc: DocView }) {
  const steps = LIFECYCLE[doc.docType]
  if (!steps) return null
  const at = steps.indexOf(doc.status)
  const offPath = at < 0
  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-theme-xs print:hidden">
      {/* phones: compact "step x of n" with a bar instead of a row that would need side-scrolling */}
      <div className="sm:hidden">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-gray-500">{offPath ? 'Status saat ini' : `Langkah ${at + 1} dari ${steps.length}`}</span>
          <Badge value={doc.status} />
        </div>
        {!offPath && (
          <div className="mt-2 flex gap-1">
            {steps.map((s, i) => (
              <span key={s} className={`h-1.5 flex-1 rounded-full ${i < at ? 'bg-emerald-500' : i === at ? 'bg-brand-600' : 'bg-gray-200'}`} />
            ))}
          </div>
        )}
      </div>
      <ol className="hidden items-center gap-1 overflow-x-auto sm:flex">
        {steps.map((s, i) => {
          const done = !offPath && i < at
          const current = !offPath && i === at
          return (
            <li key={s} className="flex shrink-0 items-center gap-1">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                  done ? 'bg-emerald-500 text-white' : current ? 'bg-brand-600 text-white ring-4 ring-brand-100' : 'bg-gray-100 text-gray-400'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className={`whitespace-nowrap text-xs ${current ? 'font-bold text-gray-900' : done ? 'hidden font-medium text-gray-700 xl:inline' : 'hidden text-gray-400 xl:inline'}`}>
                {s.toLowerCase().replace(/(^|_)(\w)/g, (_, sep, c) => (sep ? ' ' : '') + c.toUpperCase())}
              </span>
              {i < steps.length - 1 && <span className={`mx-0.5 h-px w-4 xl:mx-1 xl:w-6 ${done ? 'bg-emerald-400' : 'bg-gray-200'}`} />}
            </li>
          )
        })}
        {offPath && (
          <li className="ml-3 flex shrink-0 items-center gap-2 border-l border-gray-200 pl-3 text-xs text-gray-500">
            Status saat ini <Badge value={doc.status} />
          </li>
        )}
      </ol>
    </div>
  )
}

type Step = { label: string; hint: string; href?: string; action?: string; perm?: string; primary?: boolean; confirm?: string }

const OPEN_PO = ['APPROVED', 'ISSUED', 'ACKNOWLEDGED', 'PARTIALLY_RECEIVED']

/** What the business flow expects next for this document, as links to the next form (prefilled via ?from=) or lifecycle calls. */
function nextSteps(doc: DocView, poType?: string): Step[] {
  const from = `?from=${doc.id}`
  const s = doc.status
  switch (doc.docType) {
    case 'PR':
      return s === 'APPROVED'
        ? [
            { label: 'Buat RFQ', hint: 'Minta penawaran ke beberapa vendor', href: `/purchasing/rfq/new${from}`, perm: 'RFQ.CREATE' },
            { label: 'Buat PO langsung', hint: 'Vendor sudah ditentukan', href: `/purchasing/po/new${from}`, perm: 'PO.CREATE', primary: true },
            { label: 'Tutup PR', hint: 'Sisa kebutuhan tidak dilanjutkan', action: `/pr/${doc.id}/close`, perm: 'PR.MANAGE', confirm: 'Tutup PR ini? Sisa kuantitas tidak bisa dipesan lagi.' },
          ]
        : []
    case 'RFQ':
      return s === 'PUBLISHED'
        ? [
            { label: 'Catat Penawaran', hint: 'Input penawaran vendor', href: `/purchasing/quotations/new${from}`, perm: 'QUO.CREATE' },
            { label: 'Tutup RFQ', hint: 'Hentikan penerimaan penawaran', action: `/rfq/${doc.id}/close`, perm: 'RFQ.MANAGE', confirm: 'Tutup RFQ? Vendor tidak bisa mengirim penawaran lagi.' },
          ]
        : []
    case 'QUO':
      if (s === 'SUBMITTED')
        return [{ label: 'Pilih Pemenang', hint: 'Penawaran lain otomatis tidak terpilih', action: `/quotations/${doc.id}/award`, perm: 'RFQ.MANAGE', primary: true, confirm: 'Tetapkan penawaran ini sebagai pemenang? Penawaran lain pada RFQ yang sama ditandai Not Awarded.' }]
      return s === 'AWARDED' ? [{ label: 'Buat PO', hint: 'Pesan ke vendor pemenang', href: `/purchasing/po/new${from}`, perm: 'PO.CREATE', primary: true }] : []
    case 'CTR':
      return s === 'APPROVED' ? [{ label: 'Buat PO (Release)', hint: 'Pesan sesuai harga kontrak', href: `/purchasing/po/new${from}`, perm: 'PO.CREATE', primary: true }] : []
    case 'PO': {
      const out: Step[] = []
      if (s === 'APPROVED') out.push({ label: 'Terbitkan ke Vendor', hint: 'PO resmi dikirim ke vendor', action: `/po/${doc.id}/issue`, perm: 'PO.MANAGE', primary: true })
      if (OPEN_PO.includes(s))
        out.push({ label: poType === 'SERVICE' ? 'Buat BAST' : 'Terima Barang', hint: 'Catat penerimaan (GR)', href: `/purchasing/gr/new${from}`, perm: 'GR.CREATE', primary: s !== 'APPROVED' })
      if ([...OPEN_PO, 'RECEIVED'].includes(s)) out.push({ label: 'Buat AP Invoice', hint: 'Catat tagihan vendor', href: `/finance/ap-invoices/new${from}`, perm: 'INV.CREATE' })
      if (['ACKNOWLEDGED', 'PARTIALLY_RECEIVED', 'RECEIVED'].includes(s))
        out.push({ label: 'Tutup PO', hint: 'Tidak ada penerimaan lagi', action: `/po/${doc.id}/close`, perm: 'PO.MANAGE', confirm: 'Tutup PO ini? Sisa barang tidak bisa diterima lagi.' })
      return out
    }
    case 'INV':
      return ['APPROVED', 'PARTIALLY_PAID'].includes(s) ? [{ label: 'Buat Pembayaran', hint: 'Outgoing payment ke vendor', href: `/finance/outgoing-ap/new${from}`, perm: 'PAY.CREATE', primary: true }] : []
    case 'CA':
      if (s === 'APPROVED') return [{ label: 'Cairkan Dana', hint: 'Outgoing payment uang muka', href: `/finance/outgoing-ca/new${from}`, perm: 'PAY.CREATE', primary: true }]
      return s === 'DISBURSED' ? [{ label: 'Buat Settlement', hint: 'Pertanggungjawaban uang muka', href: `/finance/settlements/new${from}`, perm: 'STL.CREATE', primary: true }] : []
    case 'RMB':
      return ['APPROVED', 'PARTIALLY_PAID'].includes(s) ? [{ label: 'Bayar Reimbursement', hint: 'Outgoing payment ke karyawan', href: `/finance/outgoing-reimbursement/new${from}`, perm: 'PAY.CREATE', primary: true }] : []
  }
  return []
}

export function NextSteps({ doc, poType, onDone }: { doc: DocView; poType?: string; onDone: () => void }) {
  const me = useMe()
  const areaHref = useAreaHref()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (doc.isDeleted) return null
  const steps = nextSteps(doc, poType).filter((x) => !x.perm || me?.permissions.includes(x.perm))
  if (!steps.length) return null

  const run = async (x: Step) => {
    if (x.confirm && !confirm(x.confirm)) return
    setBusy(x.label)
    setError(null)
    try {
      await post(x.action!, {})
      onDone()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="rounded-2xl border border-brand-200 bg-brand-50/40 px-4 py-3 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-900">Langkah Berikutnya</p>
          <p className="mt-0.5 text-xs text-gray-600">{steps.map((x) => x.hint).join(' · ')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {steps.map((x) =>
            x.href ? (
              <Link key={x.label} href={areaHref(x.href)}>
                <Button size="sm" variant={x.primary ? undefined : 'secondary'}>
                  <span>{x.label}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <Button key={x.label} size="sm" variant={x.primary ? undefined : 'secondary'} disabled={!!busy} onClick={() => run(x)}>
                {x.action?.endsWith('/award') ? <Award className="h-3.5 w-3.5" /> : x.action?.endsWith('/issue') ? <Send className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                <span>{busy === x.label ? 'Memproses…' : x.label}</span>
              </Button>
            ),
          )}
        </div>
      </div>
      <ErrorText error={error} />
    </div>
  )
}

type Related = { id: string; docType: string; docNo: string | null; title: string | null; status: string; totalAmount: string; currencyCode: string; docDate: string; relation: 'source' | 'derived' }

export function RelatedDocuments({ doc }: { doc: DocView }) {
  const areaHref = useAreaHref()
  const [rows, setRows] = useState<Related[] | null>(null)
  useEffect(() => {
    api<{ data: Related[] }>(`/documents/${doc.id}/related`).then((r) => setRows(r.data), () => setRows([]))
  }, [doc.id, doc.status])
  if (!rows?.length) return null
  const group = (rel: Related['relation'], title: string) => {
    const list = rows.filter((r) => r.relation === rel)
    if (!list.length) return null
    return (
      <div>
        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500">{title}</p>
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
          {list.map((r) => (
            <li key={r.id}>
              <Link href={areaHref(docHref(r.docType, r.id))} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-gray-50">
                <span className="w-10 shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-center text-[10px] font-bold text-gray-600">{r.docType}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-gray-900">{r.docNo ?? '(Draft)'}</span>
                  <span className="block truncate text-xs text-gray-500">
                    {r.title ?? '—'} · {fmtDate(r.docDate)}
                  </span>
                </span>
                {Number(r.totalAmount) > 0 && <span className="hidden whitespace-nowrap text-xs font-medium text-gray-700 sm:block">{fmtMoney(r.totalAmount, r.currencyCode)}</span>}
                <Badge value={r.status} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <Card title="Dokumen Terkait" desc="Dokumen sumber dan turunan dalam alur bisnis ini.">
      <div className="space-y-4">
        {group('source', 'Dibuat dari')}
        {group('derived', 'Dilanjutkan ke')}
      </div>
    </Card>
  )
}

type Quote = {
  id: string; docNo: string | null; status: string; totalAmount: string; currencyCode: string
  bpName: string; bpCode: string; validUntil: string | null; paymentTermName: string | null; leadTimeDays: number | null; deliveryTerms: string | null
}

/** Side-by-side view of the vendors' quotations on an RFQ, cheapest first, with the award action. */
export function QuotationComparison({ doc, onDone }: { doc: DocView; onDone: () => void }) {
  const me = useMe()
  const areaHref = useAreaHref()
  const [rows, setRows] = useState<Quote[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    api<{ data: Quote[] }>(`/rfq/${doc.id}/quotations`).then((r) => setRows(r.data), () => setRows([]))
  }, [doc.id, doc.status])
  if (!rows) return null
  const canAward = me?.permissions.includes('RFQ.MANAGE') && !rows.some((r) => r.status === 'AWARDED')
  const award = async (q: Quote) => {
    if (!confirm(`Tetapkan ${q.bpName} (${q.docNo}) sebagai pemenang? Penawaran lain ditandai Not Awarded.`)) return
    setBusy(q.id)
    setError(null)
    try {
      await post(`/quotations/${q.id}/award`, {})
      onDone()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }
  return (
    <Card title="Perbandingan Penawaran" desc="Penawaran vendor yang sudah masuk, diurutkan dari harga terendah.">
      {rows.length === 0 ? (
        <p className="text-xs text-gray-400">Belum ada penawaran yang dikirim vendor.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-[11px] uppercase tracking-wider text-gray-500">
                <th className="py-2 pr-3">Vendor</th>
                <th className="py-2 pr-3 text-right">Total</th>
                <th className="hidden py-2 pr-3 md:table-cell">Lead Time</th>
                <th className="hidden py-2 pr-3 md:table-cell">Termin</th>
                <th className="hidden py-2 pr-3 md:table-cell">Berlaku s/d</th>
                <th className="hidden py-2 pr-3 md:table-cell">Status</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((q, i) => (
                <tr key={q.id} className={q.status === 'AWARDED' ? 'bg-emerald-50/60' : undefined}>
                  <td className="py-2 pr-3">
                    <Link href={areaHref(docHref('QUO', q.id))} className="font-semibold text-gray-900 hover:text-brand-700">
                      {q.bpName}
                    </Link>
                    <span className="block text-xs text-gray-500">{q.docNo}</span>
                    <span className="mt-1 block space-y-1 text-xs text-gray-500 md:hidden">
                      <span className="block">{[q.leadTimeDays != null ? `${q.leadTimeDays} hari` : null, q.paymentTermName, q.validUntil ? `s/d ${fmtDate(q.validUntil)}` : null].filter(Boolean).join(' · ') || '—'}</span>
                      <Badge value={q.status} />
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-right align-top font-semibold md:whitespace-nowrap">
                    {fmtMoney(q.totalAmount, q.currencyCode)}
                    {i === 0 && rows.length > 1 && <span className="ml-1.5 inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">TERMURAH</span>}
                  </td>
                  <td className="hidden py-2 pr-3 md:table-cell">{q.leadTimeDays != null ? `${q.leadTimeDays} hari` : '—'}</td>
                  <td className="hidden py-2 pr-3 md:table-cell">{q.paymentTermName ?? '—'}</td>
                  <td className="hidden py-2 pr-3 md:table-cell">{q.validUntil ? fmtDate(q.validUntil) : '—'}</td>
                  <td className="hidden py-2 pr-3 md:table-cell">
                    <Badge value={q.status} />
                  </td>
                  <td className="py-2 text-right">
                    {q.status === 'AWARDED' ? (
                      <CheckCircle2 className="ml-auto h-4 w-4 text-emerald-600" />
                    ) : (
                      canAward && q.status === 'SUBMITTED' && (
                        <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => award(q)}>
                          <Award className="h-3.5 w-3.5" />
                          <span>{busy === q.id ? 'Memproses…' : 'Pilih'}</span>
                        </Button>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ErrorText error={error} />
    </Card>
  )
}

export function SourceBanner({ source }: { source: { docType: string; docNo: string; id: string } }) {
  const areaHref = useAreaHref()
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 print:hidden">
      <GitBranch className="h-4 w-4 shrink-0 text-sky-600" />
      <span>
        Diisi otomatis dari{' '}
        <Link href={areaHref(docHref(source.docType, source.id))} className="font-bold underline">
          {source.docNo.startsWith(source.docType) ? source.docNo : `${source.docType} ${source.docNo}`}
        </Link>
        . Periksa kuantitas dan harga sebelum menyimpan.
      </span>
    </div>
  )
}

/** Per-line fulfilment of an approved PR (ordered) or PO (received), from the live downstream documents. */
export function LineProgress({ docType, lines }: { docType: string; lines: { description: string; quantity: string; uomLabel?: string; doneQty?: string; openQty?: string }[] }) {
  const rows = lines.filter((l) => l.doneQty !== undefined && l.doneQty !== null)
  if (!rows.length) return null
  const verb = docType === 'PR' ? 'Dipesan (PO)' : 'Diterima (GR)'
  return (
    <Card title="Progres Pemenuhan" desc={docType === 'PR' ? 'Kuantitas PR yang sudah dituangkan ke Purchase Order.' : 'Kuantitas PO yang sudah diterima melalui Goods Receipt.'}>
      {/* phones: one compact block per line instead of a 5-column table */}
      <ul className="divide-y divide-gray-100 sm:hidden">
        {rows.map((l, i) => {
          const q = Number(l.quantity) || 0
          const d = Number(l.doneQty) || 0
          const pct = q > 0 ? Math.min(100, Math.round((d / q) * 100)) : 0
          const n = (v: number) => v.toLocaleString('id-ID', { maximumFractionDigits: 4 })
          return (
            <li key={i} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 break-words text-sm font-medium text-gray-900">{l.description || '—'}</span>
                <span className="shrink-0 text-xs font-semibold text-gray-500">{pct}%</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
                <div className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : 'bg-brand-500'}`} style={{ width: `${pct}%` }} />
              </div>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                <div><dt className="text-gray-500">Qty</dt><dd className="font-medium text-gray-900">{n(q)} {l.uomLabel ?? ''}</dd></div>
                <div><dt className="text-gray-500">{verb}</dt><dd className="font-medium text-gray-900">{n(d)}</dd></div>
                <div><dt className="text-gray-500">Sisa</dt><dd className="font-semibold text-gray-900">{n(Number(l.openQty ?? q - d))}</dd></div>
              </dl>
            </li>
          )
        })}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left text-[11px] uppercase tracking-wider text-gray-500">
              <th className="py-2 pr-3">Item</th>
              <th className="py-2 pr-3 text-right">Qty</th>
              <th className="py-2 pr-3 text-right">{verb}</th>
              <th className="py-2 pr-3 text-right">Sisa</th>
              <th className="w-40 py-2">Progres</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((l, i) => {
              const q = Number(l.quantity) || 0
              const d = Number(l.doneQty) || 0
              const pct = q > 0 ? Math.min(100, Math.round((d / q) * 100)) : 0
              const n = (v: number) => v.toLocaleString('id-ID', { maximumFractionDigits: 4 })
              return (
                <tr key={i}>
                  <td className="max-w-[18rem] truncate py-2 pr-3 font-medium text-gray-900" title={l.description}>{l.description || '—'}</td>
                  <td className="whitespace-nowrap py-2 pr-3 text-right">{n(q)} {l.uomLabel ?? ''}</td>
                  <td className="py-2 pr-3 text-right">{n(d)}</td>
                  <td className="py-2 pr-3 text-right font-semibold">{n(Number(l.openQty ?? q - d))}</td>
                  <td className="py-2">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                        <div className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : 'bg-brand-500'}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-9 text-right text-xs text-gray-500">{pct}%</span>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

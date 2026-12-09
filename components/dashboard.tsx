'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowRight, ArrowUpRight, BookOpen, Building2, Check, ChefHat, ChevronRight, ClipboardList,
  Download, Ellipsis, History, LogOut, Pencil, Plus, QrCode, Settings, Store, Users
} from 'lucide-react';
import { dateLabel, idr, paymentLabels, statuses, statusLabels, timeLabel, type Business, type Category,
  type Option, type Order, type Product, type Promotion, type Status } from '@/lib/shared';
import type { Mutation } from '@/lib/manage';
import { api, Brand, Empty, scrollScreen, Sheet } from './ui';
import { Field, ImagePicker, menuIcons, OptionEditor, Select, TemplateField, templateNames, Textarea, Toggle } from './manage-forms';

type Account = { id: string; businessId: string; name: string; email: string; role: string; active: boolean };
type Table = { id: string; label: string; active: boolean; token: string };
type Audit = { id: string; action: string; createdAt: string; actor: { name: string } | null; business: { name: string } | null };
export type DashboardData = {
  operator: { name: string; role: 'ADMIN' | 'OWNER' | 'STAFF' };
  business?: Business; businesses?: Business[]; products?: Product[]; categories?: Category[];
  accounts?: Account[]; audits?: Audit[]; tables?: Table[]; promotions?: Promotion[];
};
type Editor =
  | { kind: 'product'; item?: Product } | { kind: 'category'; item?: Category }
  | { kind: 'promotion'; item?: Promotion } | { kind: 'table'; item?: Table }
  | { kind: 'staff'; item?: Account } | { kind: 'business'; item?: Business } | { kind: 'branding' };
type Report = { day: string; orders: Order[]; sales: { count: number; total: number } | null };
const tabIcons = { orders: ChefHat, menu: BookOpen, tables: QrCode, more: Ellipsis,
  businesses: Building2, accounts: Users, audits: History, stock: Store };
const tabLabels: Record<keyof typeof tabIcons, string> = {
  orders: 'Pesanan', menu: 'Menu', tables: 'Meja & QR', more: 'Lainnya',
  businesses: 'Bisnis', accounts: 'Akun', audits: 'Aktivitas', stock: 'Stok menu'
};
type Tab = keyof typeof tabIcons;

function isFinished(status: Status) {
  return status === 'COMPLETED' || status === 'CANCELLED';
}

function QueueOrder({ order, live, mutate, busy }: {
  order: Order; live?: boolean; mutate: (payload: Mutation) => void; busy: boolean;
}) {
  const next = statuses[statuses.indexOf(order.status) + 1];
  const actionNames: Partial<Record<Status, string>> = {
    ACCEPTED: 'Terima pesanan', PREPARING: 'Mulai siapkan', READY: 'Tandai siap',
    SERVED: 'Tandai disajikan', COMPLETED: 'Selesaikan pesanan'
  };
  return <article className="panel order-panel">
    <div className="order-heading"><div><h3>Meja {order.tableLabel}</h3><small>#{order.code} · {timeLabel(order.createdAt)}</small></div>
      <span className={'status-chip status-' + order.status.toLowerCase()}>{statusLabels[order.status]}</span></div>
    <ul className="order-items">{order.items.map((item, index) => <li key={index}>
      <div><strong>{item.quantity} × {item.name}</strong><small>{[item.variant?.label, ...item.toppings.map(value => value.label), item.note].filter(Boolean).join(' · ')}</small></div>
      <span>{idr(item.unitPrice * item.quantity)}</span>
    </li>)}</ul>
    {order.note && <p className="inline-alert">{order.note}</p>}
    <div className="total-row"><strong>Total</strong><strong>{idr(order.total)}</strong></div>
    <p className="order-payment-status">{paymentLabels[order.paymentMethod]}
      {order.paymentMethod !== 'CASH' && (order.paymentSimulatedAt ? ' · Simulasi lunas' : order.status === 'CANCELLED' ? ' · Dibatalkan' : ' · Menunggu simulasi')}</p>
    {live && !isFinished(order.status) && <div className="order-actions">
      {['PENDING', 'ACCEPTED', 'PREPARING'].includes(order.status) && <button className="secondary" disabled={busy} onClick={() => {
        if (window.confirm('Batalkan pesanan ini?')) mutate({ action: 'order.status', id: order.id, status: 'CANCELLED' });
      }}>Batalkan</button>}
      {next && actionNames[next] && <button className="primary fill" disabled={busy} onClick={() => mutate({ action: 'order.status', id: order.id, status: next })}>{actionNames[next]}<ArrowRight size={15} /></button>}
    </div>}
  </article>;
}

function EditForm({ editor, data, saving, error, close, save }: {
  editor: Editor; data: DashboardData; saving: boolean; error: string; close: () => void;
  save: (payload: Mutation) => void;
}) {
  const [variants, setVariants] = useState<Option[]>(editor.kind === 'product' ? editor.item?.variants ?? [] : []);
  const [toppings, setToppings] = useState<Option[]>(editor.kind === 'product' ? editor.item?.toppings ?? [] : []);
  const [uploads, setUploads] = useState(0);
  const onUpload = (count: number) => setUploads(value => value + count);
  const current = 'item' in editor ? editor.item : undefined;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploads || saving) return;
    const form = new FormData(event.currentTarget);
    const field = (key: string) => String(form.get(key) ?? '');
    const checked = (key: string) => form.has(key);
    const id = current?.id;
    switch (editor.kind) {
      case 'product':
        save({ action: 'product.save', id, name: field('name'), description: field('description'), image: field('image'),
          categoryId: field('categoryId'), price: Number(field('price')), available: checked('available'), featured: checked('featured'), variants, toppings });
        break;
      case 'category':
        save({ action: 'category.save', id, name: field('name'), icon: field('icon') as keyof typeof menuIcons, position: Number(field('position')) });
        break;
      case 'promotion':
        save({ action: 'promotion.save', id, title: field('title'), description: field('description'), image: field('image'), active: checked('active') });
        break;
      case 'table':
        save({ action: 'table.save', id, label: field('label'), active: checked('active') });
        break;
      case 'staff':
        save({ action: 'staff.save', id, name: field('name'), email: field('email'), active: checked('active'), password: field('password') || undefined });
        break;
      case 'branding':
        save({ action: 'branding.save', name: field('name'), tagline: field('tagline'), location: field('location'),
          hours: field('hours'), logo: field('logo'), cover: field('cover'), accent: field('accent'),
          template: field('template') as Business['template'], phone: field('phone') });
        break;
      case 'business': {
        const owner = id ? {} : { ownerName: field('ownerName'), ownerEmail: field('ownerEmail'), ownerPassword: field('ownerPassword') };
        save({ action: 'business.save', id, name: field('name'), slug: field('slug'), active: checked('active'),
          template: field('template') as Business['template'], plan: field('plan') as Business['plan'],
          ordering: checked('ordering'), whatsapp: checked('whatsapp'), reports: checked('reports'), ...owner });
        break;
      }
    }
  }

  const kindNames = { product: 'produk', category: 'kategori', promotion: 'promo', table: 'meja', staff: 'staf', business: 'bisnis' };
  const title = editor.kind === 'branding' ? 'Tampilan kedai' : (current ? 'Edit ' : 'Tambah ') + kindNames[editor.kind];
  const b = data.business;
  return <Sheet title={title} onClose={saving ? () => {} : close}>
    <form className="edit-form" onSubmit={submit}>
      {editor.kind === 'product' && <>
        <Field name="name" label="Nama produk" value={editor.item?.name} required maxLength={80} />
        <Textarea name="description" label="Deskripsi" value={editor.item?.description} />
        <Select name="categoryId" label="Kategori" value={editor.item?.categoryId}>{data.categories?.map(category => <option value={category.id} key={category.id}>{category.name}</option>)}</Select>
        <Field name="price" label="Harga (Rp)" type="number" min={0} max={50_000_000} value={editor.item?.price} required />
        <ImagePicker name="image" label="Foto produk" value={editor.item?.image} onBusy={onUpload} />
        <OptionEditor group="varian" title="Varian" options={variants} onChange={setVariants} />
        <OptionEditor group="topping" title="Topping" options={toppings} onChange={setToppings} />
        <Toggle name="featured" label="Tampilkan sebagai favorit" checked={editor.item?.featured} />
        <Toggle name="available" label="Tersedia" checked={editor.item?.available ?? true} />
      </>}
      {editor.kind === 'category' && <>
        <Field name="name" label="Nama kategori" value={editor.item?.name} required maxLength={80} />
        <Select name="icon" label="Ikon" value={editor.item?.icon}>{Object.entries(menuIcons).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select>
        <Field name="position" label="Urutan tampil" type="number" min={0} max={1000} value={editor.item?.position ?? data.categories?.length ?? 0} required />
      </>}
      {editor.kind === 'promotion' && <>
        <Field name="title" label="Judul promo" value={editor.item?.title} required maxLength={80} />
        <Textarea name="description" label="Deskripsi promo" value={editor.item?.description} />
        <ImagePicker name="image" label="Gambar promo" value={editor.item?.image ?? '/assets/food/promo.webp'} onBusy={onUpload} />
        <Toggle name="active" label="Tampilkan di katalog" checked={editor.item?.active ?? true} />
      </>}
      {editor.kind === 'table' && <>
        <Field name="label" label="Nomor atau nama meja" value={editor.item?.label} required maxLength={25} />
        <Toggle name="active" label="QR meja aktif" checked={editor.item?.active ?? true} />
      </>}
      {editor.kind === 'staff' && <>
        <Field name="name" label="Nama staf" value={editor.item?.name} required maxLength={80} />
        <Field name="email" label="Email staf" type="email" value={editor.item?.email} required maxLength={150} />
        <Field name="password" label={editor.item ? 'Kata sandi baru (opsional)' : 'Kata sandi staf'} type="password" required={!editor.item} minLength={12} maxLength={128} />
        <Toggle name="active" label="Akun aktif" checked={editor.item?.active ?? true} />
      </>}
      {editor.kind === 'branding' && b && <>
        <Field name="name" label="Nama kedai" value={b.name} required maxLength={80} />
        <Textarea name="tagline" label="Deskripsi singkat" value={b.tagline} />
        <Field name="location" label="Lokasi" value={b.location} maxLength={240} />
        <Field name="hours" label="Jam buka" value={b.hours} maxLength={240} />
        <TemplateField value={b.template} />
        <Field name="accent" label="Warna utama" type="color" value={b.accent} required />
        {b.plan === 'PRO' && b.whatsapp ? <Field name="phone" label="Nomor WhatsApp (format 62…)" type="tel" value={b.phone} maxLength={16} placeholder="6281234567890" />
          : <input name="phone" type="hidden" value={b.phone} />}
        <ImagePicker name="logo" label="Logo kedai" value={b.logo} logo onBusy={onUpload} />
        <ImagePicker name="cover" label="Foto sampul" value={b.cover} onBusy={onUpload} />
      </>}
      {editor.kind === 'business' && <>
        <Field name="name" label="Nama bisnis" value={editor.item?.name} required maxLength={80} />
        <Field name="slug" label="Slug tautan menu" value={editor.item?.slug} required minLength={3} maxLength={64} placeholder="nama-kedai" />
        <TemplateField value={editor.item?.template} />
        <Select name="plan" label="Paket langganan" value={editor.item?.plan}><option value="BASIC">Basic</option><option value="PRO">Pro</option></Select>
        <Toggle name="active" label="Bisnis aktif" checked={editor.item?.active ?? true} />
        <Toggle name="ordering" label="Pemesanan meja (Pro)" checked={editor.item?.ordering} />
        <Toggle name="whatsapp" label="Pemesanan WhatsApp (Pro)" checked={editor.item?.whatsapp} />
        <Toggle name="reports" label="Laporan penjualan (Pro)" checked={editor.item?.reports} />
        {!editor.item && <fieldset className="editor-options"><legend>Akun pemilik</legend>
          <Field name="ownerName" label="Nama pemilik" required maxLength={80} />
          <Field name="ownerEmail" label="Email pemilik" type="email" required maxLength={150} />
          <Field name="ownerPassword" label="Kata sandi pemilik" type="password" required minLength={12} maxLength={128} />
        </fieldset>}
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="primary" disabled={saving || uploads > 0}><Check size={17} />{saving ? 'Menyimpan…' : 'Simpan perubahan'}</button>
      {editor.kind === 'product' && editor.item && <button className="secondary" type="button" disabled={saving || uploads > 0} onClick={() => {
        if (editor.item && window.confirm('Arsipkan ' + editor.item.name + '?')) save({ action: 'product.archive', id: editor.item.id });
      }}>Arsipkan produk</button>}
    </form>
  </Sheet>;
}

const auditNames: Record<string, string> = {
  'category.save': 'Kategori disimpan', 'category.delete': 'Kategori dihapus',
  'product.save': 'Produk disimpan', 'product.archive': 'Produk diarsipkan', 'product.availability': 'Ketersediaan menu diubah',
  'promotion.save': 'Promo disimpan', 'promotion.delete': 'Promo dihapus', 'table.save': 'Meja disimpan',
  'table.rotate': 'QR meja diperbarui', 'staff.save': 'Akun staf disimpan', 'branding.save': 'Tampilan kedai diubah',
  'order.created': 'Pesanan tercatat', 'order.payment.simulated': 'Simulasi pembayaran dikonfirmasi',
  'business.save': 'Bisnis dan langganan disimpan',
  'account.active': 'Aktivasi akun diubah', 'media.upload': 'Gambar diunggah'
};
function auditTitle(action: string) {
  if (action.startsWith('order.status.')) return 'Pesanan · ' + (statusLabels[action.split('.').at(-1) as Status] || action);
  return auditNames[action] || action;
}

export function Dashboard({ initial, initialQueue, origin }: { initial: DashboardData; initialQueue: Order[]; origin: string }) {
  const [data, setData] = useState(initial);
  const [queue, setQueue] = useState(initialQueue);
  const [tab, setTab] = useState<Tab>(initial.operator.role === 'ADMIN' ? 'businesses' : 'orders');
  const [sub, setSub] = useState('main');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [qr, setQr] = useState<Table | null>(null);
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');
  const { business, operator } = data;
  const owner = operator.role === 'OWNER';
  const staff = operator.role === 'STAFF';
  const admin = operator.role === 'ADMIN';
  const orderEnabled = Boolean(business?.plan === 'PRO' && business.ordering);
  const reportEnabled = Boolean(owner && business?.plan === 'PRO' && business.reports);
  const tabs: Tab[] = admin ? ['businesses', 'accounts', 'audits', 'more'] : owner ? ['orders', 'menu', 'tables', 'more'] : ['orders', 'stock', 'more'];
  const historyView = tab === 'orders' && sub === 'history';

  useEffect(() => {
    if (!orderEnabled) return;
    const live = new EventSource('/api/manage/live');
    live.onopen = () => setConnected(true);
    live.onerror = () => setConnected(false);
    live.onmessage = event => setQueue(JSON.parse(event.data));
    return () => live.close();
  }, [orderEnabled]);

  useEffect(() => {
    if (!historyView || (!orderEnabled && !reportEnabled)) return;
    let alive = true;
    setReportLoading(true);
    setReportError('');
    api<Report>('/api/manage/history').then(result => {
      if (alive) setReport(result);
    }).catch(reason => {
      if (alive) setReportError(reason.message);
    }).finally(() => {
      if (alive) setReportLoading(false);
    });
    return () => { alive = false; };
  }, [historyView, orderEnabled, reportEnabled]);

  async function changeDate(date: string) {
    if (!date) return;
    setReportError('');
    setReportLoading(true);
    try { setReport(await api<Report>('/api/manage/history?date=' + encodeURIComponent(date))); }
    catch (reason) { setReportError(reason instanceof Error ? reason.message : 'Gagal membuka laporan.'); }
    finally { setReportLoading(false); }
  }

  async function mutate(payload: Mutation, closeEditor = false) {
    if (busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await api('/api/manage', 'POST', payload);
      if (payload.action === 'order.status') setQueue(values => values
        .map(order => order.id === payload.id ? { ...order, status: payload.status } : order)
        .filter(order => !isFinished(order.status)));
      else setData(await api<DashboardData>('/api/manage'));
      if (closeEditor) setEditor(null);
      setSuccess('Perubahan tersimpan.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal menyimpan.');
    } finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true);
    setError('');
    try { await api('/api/session', 'DELETE'); location.assign('/masuk'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Gagal keluar.'); setBusy(false); }
  }

  function open(next: Editor) { setError(''); setSuccess(''); setEditor(next); }
  function go(next: Tab) {
    setTab(next); setSub('main'); setError(''); setSuccess('');
    scrollScreen();
  }

  function action(label: string, handle: () => void) {
    return <button className="secondary compact-action" disabled={busy} onClick={handle}>{label}</button>;
  }

  const headings: Record<Tab, string> = {
    orders: staff ? 'Antrean dapur' : 'Pesanan masuk', menu: 'Kelola menu', tables: 'Meja & QR', more: 'Pengaturan',
    businesses: 'Kelola bisnis', accounts: 'Akun bisnis', audits: 'Log aktivitas', stock: 'Ketersediaan menu'
  };

  return <>
    <header className="masthead manage-masthead"><Brand />
      {business ? <Link className="small-link" href={'/menu/' + business.slug} target="_blank">Lihat menu <ArrowUpRight size={15} /></Link>
        : <span className="table-tag">Admin platform</span>}
    </header>
    <main className="workspace">
      <div className="workspace-heading">
        <p className="workspace-kicker">{business?.name || 'MENURA Platform'}</p>
        <h1>{headings[tab]}</h1>
        {tab === 'orders' && orderEnabled && !historyView && <p className="live-label"><span className={connected ? 'online' : ''} />{connected ? 'Pembaruan langsung' : 'Menyambungkan…'}</p>}
      </div>
      {error && !editor && <p className="form-error" role="alert">{error}</p>}
      {success && <p className="form-success" role="status">{success}</p>}

      {tab === 'orders' && <>
        {owner && (orderEnabled || reportEnabled) && <div className="segment">
          <button aria-pressed={!historyView} onClick={() => setSub('main')}>Antrean aktif</button>
          <button aria-pressed={historyView} onClick={() => setSub('history')}>Riwayat & laporan</button>
        </div>}
        {historyView ? <>
          {reportError && <p className="form-error" role="alert">{reportError}</p>}
          {report && <div className="panel report-panel">
            <label className="field">Tanggal (WIB)<input type="date" value={report.day} disabled={reportLoading} onChange={event => void changeDate(event.target.value)} /></label>
            {report.sales && <div className="report-totals"><div><small>Penjualan selesai</small><strong>{idr(report.sales.total)}</strong></div>
              <div><small>Pesanan selesai</small><strong>{report.sales.count}</strong></div></div>}
            {reportEnabled && <a className="secondary" href={'/api/manage/history?format=csv&date=' + report.day}><Download size={16} /> Unduh CSV</a>}
          </div>}
          {reportLoading ? <p className="muted" role="status">Memuat riwayat…</p> :
            report?.orders.length ? report.orders.map(order => <QueueOrder key={order.id} order={order} mutate={mutate} busy={busy} />)
              : !reportError && <Empty title="Belum ada riwayat" description="Pesanan pada tanggal ini akan muncul di sini." />}
        </> : !orderEnabled ? <Empty title="Pemesanan meja belum aktif" description="Fitur pesanan masuk tersedia saat admin mengaktifkannya untuk paket Pro." />
          : queue.length ? queue.map(order => <QueueOrder key={order.id} order={order} live mutate={mutate} busy={busy} />)
            : <Empty title="Belum ada pesanan masuk" description="Pesanan meja baru akan muncul di sini secara otomatis." />}
      </>}

      {(tab === 'menu' || tab === 'stock') && <>
        {owner && <div className="segment">
          {[['main','Produk'], ['category','Kategori'], ['promotion','Promo']].map(([key, label]) =>
            <button key={key} aria-pressed={sub === key} onClick={() => setSub(key)}>{label}</button>)}
        </div>}
        {sub === 'main' && <>
          {owner && <button className="primary" disabled={!data.categories?.length} onClick={() => open({ kind: 'product' })}><Plus size={17} /> Tambah produk</button>}
          {!data.products?.length && <Empty title="Belum ada produk" description={owner ? 'Buat kategori untuk mulai menambahkan menu.' : 'Produk yang dibuat pemilik akan muncul di sini.'} />}
          {data.products?.map(item => <article key={item.id} className="manage-row">
            <img src={item.image} alt="" width="48" height="48" /><div className="manage-row-title"><strong>{item.name}</strong><small>{idr(item.price)} · {item.available ? 'Tersedia' : 'Habis'}</small></div>
            {action(item.available ? 'Tandai habis' : 'Sediakan', () => void mutate({ action: 'product.availability', id: item.id, available: !item.available }))}
            {owner && <button className="icon-button compact" aria-label={'Edit ' + item.name} onClick={() => open({ kind: 'product', item })}><Pencil size={14} /></button>}
          </article>)}
        </>}
        {sub === 'category' && owner && <>
          <button className="primary" onClick={() => open({ kind: 'category' })}><Plus size={17} /> Tambah kategori</button>
          {data.categories?.map(item => <article className="manage-row" key={item.id}><div className="manage-row-title"><strong>{item.name}</strong><small>Urutan {item.position + 1}</small></div>
            {action('Edit', () => open({ kind: 'category', item }))}
            {action('Hapus', () => { if (window.confirm('Hapus kategori ' + item.name + '?')) void mutate({ action: 'category.delete', id: item.id }); })}
          </article>)}
          {!data.categories?.length && <Empty title="Belum ada kategori" description="Tambahkan kategori untuk mengelompokkan produk." />}
        </>}
        {sub === 'promotion' && owner && <>
          <button className="primary" onClick={() => open({ kind: 'promotion' })}><Plus size={17} /> Tambah promo</button>
          {data.promotions?.map(item => <article className="manage-row" key={item.id}><img src={item.image} alt="" width="48" height="48" /><div className="manage-row-title"><strong>{item.title}</strong><small>{item.active ? 'Ditampilkan' : 'Disembunyikan'}</small></div>
            {action('Edit', () => open({ kind: 'promotion', item }))}
            {action('Hapus', () => { if (window.confirm('Hapus promo ' + item.title + '?')) void mutate({ action: 'promotion.delete', id: item.id }); })}
          </article>)}
          {!data.promotions?.length && <Empty title="Belum ada promo" description="Tambahkan penawaran yang ingin ditampilkan di katalog." />}
        </>}
      </>}

      {tab === 'tables' && owner && <>
        <button className="primary" onClick={() => open({ kind: 'table' })}><Plus size={17} /> Tambah meja</button>
        {data.tables?.map(item => <article className="manage-row" key={item.id}>
          <span className="manage-icon"><QrCode size={21} /></span><div className="manage-row-title"><strong>Meja {item.label}</strong><small>{item.active ? 'QR aktif' : 'QR nonaktif'}</small></div>
          {action('Lihat QR', () => setQr(item))}{action('Edit', () => open({ kind: 'table', item }))}
        </article>)}
        {!data.tables?.length && <Empty title="Belum ada meja" description="Tambahkan meja untuk membuat QR pemesanan." />}
      </>}

      {tab === 'businesses' && admin && <>
        <button className="primary" onClick={() => open({ kind: 'business' })}><Plus size={17} /> Tambah bisnis</button>
        {data.businesses?.map(item => <article className="manage-row" key={item.id}>
          <img src={item.logo} alt="" width="43" height="43" /><div className="manage-row-title"><strong>{item.name}</strong>
            <small>{item.plan === 'PRO' ? 'Pro' : 'Basic'} · {item.active ? 'Aktif' : 'Nonaktif'} · {templateNames[item.template]}</small></div>
          {action('Edit', () => open({ kind: 'business', item }))}
        </article>)}
        {!data.businesses?.length && <Empty title="Belum ada bisnis" description="Buat bisnis dan akun pemiliknya untuk memulai." />}
      </>}

      {(tab === 'accounts' && admin || tab === 'more' && sub === 'staff' && owner) && <>
        {owner && <button className="primary" onClick={() => open({ kind: 'staff' })}><Plus size={17} /> Tambah staf</button>}
        {data.accounts?.map(item => <article className="manage-row" key={item.id}>
          <span className="manage-icon"><Users size={19} /></span><div className="manage-row-title"><strong>{item.name}</strong><small>{item.email}</small>
            <small>{item.role === 'OWNER' ? 'Pemilik' : 'Staf'} · {item.active ? 'Aktif' : 'Nonaktif'}</small></div>
          {owner ? action('Edit', () => open({ kind: 'staff', item })) : action(item.active ? 'Nonaktifkan' : 'Aktifkan', () => {
            if (!item.active || window.confirm('Nonaktifkan akun ' + item.name + '?')) void mutate({ action: 'account.active', id: item.id, active: !item.active });
          })}
        </article>)}
        {!data.accounts?.length && <Empty title="Belum ada akun" description="Akun pengelola yang dibuat akan muncul di sini." />}
      </>}

      {(tab === 'audits' && admin || tab === 'more' && sub === 'audit' && owner) && <>
        {data.audits?.map(item => <article className="manage-row" key={item.id}>
          <span className="manage-icon"><ClipboardList size={19} /></span><div className="manage-row-title"><strong>{auditTitle(item.action)}</strong>
            <small>{item.actor?.name || 'Pelanggan'}{admin && item.business ? ' · ' + item.business.name : ''}</small>
            <small>{dateLabel(item.createdAt)} · {timeLabel(item.createdAt)}</small></div>
        </article>)}
        {!data.audits?.length && <Empty title="Belum ada aktivitas" description="Perubahan data dan pesanan akan tercatat di sini." />}
      </>}

      {tab === 'more' && <>
        {sub === 'main' ? <div className="panel settings-links">
          <div className="profile"><strong>{operator.name}</strong><small>{admin ? 'Super Admin' : owner ? 'Pemilik bisnis' : 'Staf / Dapur'}</small></div>
          {owner && <>
            <button onClick={() => open({ kind: 'branding' })}><Settings size={19} /> Tampilan kedai <ChevronRight size={17} /></button>
            <button onClick={() => setSub('staff')}><Users size={19} /> Kelola staf <ChevronRight size={17} /></button>
            <button onClick={() => setSub('audit')}><History size={19} /> Aktivitas bisnis <ChevronRight size={17} /></button>
          </>}
          <button disabled={busy} onClick={signOut}><LogOut size={19} /> Keluar <ChevronRight size={17} /></button>
        </div> : <button className="secondary" onClick={() => setSub('main')}>Kembali ke pengaturan</button>}
        {owner && business && sub === 'main' && <section className="panel"><h2>Langganan {business.plan === 'PRO' ? 'Pro' : 'Basic'}</h2>
          <p className="muted">Template {templateNames[business.template]} · {orderEnabled ? 'Pemesanan meja aktif' : 'Mode katalog'}</p></section>}
      </>}
    </main>

    <nav className="bottom-nav" aria-label="Navigasi pengelola">{tabs.map(key => {
      const Icon = tabIcons[key];
      return <button className={tab === key ? 'selected' : ''} key={key} onClick={() => go(key)} aria-current={tab === key ? 'page' : undefined}><Icon size={20} /><span>{tabLabels[key]}</span></button>;
    })}</nav>

    {editor && <EditForm editor={editor} data={data} saving={busy} error={error}
      close={() => { setEditor(null); setError(''); }} save={payload => void mutate(payload, true)} />}

    {qr && business && <Sheet title={'QR meja ' + qr.label} onClose={() => setQr(null)}>
      <img className="qr-stand" src={'/api/manage/qr/' + qr.id + '?v=' + qr.token.slice(0,8)} alt={'Kode QR meja ' + qr.label} />
      <a className="primary" href={'/api/manage/qr/' + qr.id + '?download=1'} download><Download size={17} /> Unduh desain cetak</a>
      {qr.active && <a className="secondary" target="_blank" rel="noreferrer" href={origin + '/q/' + qr.token}>Buka tautan meja <ArrowUpRight size={16} /></a>}
      <button className="secondary" disabled={busy} onClick={() => {
        if (window.confirm('Buat kode baru? QR yang sudah dicetak akan berhenti berfungsi.')) { setQr(null); void mutate({ action: 'table.rotate', id: qr.id }); }
      }}>Perbarui kode QR</button>
    </Sheet>}
  </>;
}


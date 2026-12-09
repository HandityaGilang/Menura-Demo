'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, ChefHat, ChevronDown, Play, ReceiptText, ScanLine, ShieldCheck, Store } from 'lucide-react';
import { useEffect, useState } from 'react';
import { demoBusinesses, findDemoBusiness } from '@/lib/demo';
import { Brand, scrollScreen, Sheet } from './ui';

export function DemoControls({ compact = false, browserDemo = false }: { compact?: boolean; browserDemo?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<'guest' | 'team'>('guest');
  const direct = pathname === '/' ? demoBusinesses[0] : findDemoBusiness(pathname.split('/').at(-1));
  const [selected, setSelected] = useState<string>(direct?.slug ?? demoBusinesses[0].slug);
  const business = findDemoBusiness(selected) ?? demoBusinesses[0];

  useEffect(() => {
    try {
      const saved = findDemoBusiness(sessionStorage.getItem('menura-demo-business') || undefined);
      const current = direct || saved;
      if (current) setSelected(current.slug);
    } catch {
      if (direct) setSelected(direct.slug);
    }
  }, [direct]);

  useEffect(() => {
    if (!compact) return;
    const wide = window.matchMedia('(min-width: 850px) and (min-height: 690px)');
    const close = () => { if (wide.matches) setOpen(false); };
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, [compact]);

  function choose(slug: string) {
    setSelected(slug);
    try { sessionStorage.setItem('menura-demo-business', slug); } catch {}
  }

  function previewBusiness(slug: string) {
    choose(slug);
    setOpen(false);
    scrollScreen('instant');
    const menuPath = pathname.startsWith('/menu/') ? '/menu/' : '/demo/menu/';
    router.push(menuPath + slug);
  }

  const roleQuery = '&kedai=' + business.slug;
  const trackingPath = '/demo/pesanan/' + business.slug;
  const scenarios = group === 'guest' ? [
    { title: 'Pesan dari meja', text: 'Pilih menu dan coba simulasi pembayaran.', href: '/demo/menu/' + business.slug, Icon: ScanLine },
    { title: 'Jelajahi katalog', text: 'Lihat menu seperti pengunjung tanpa QR meja.', href: '/menu/' + business.slug, Icon: BookOpen },
    { title: 'Lacak pesanan', text: 'Buka pesanan terakhir atau contoh pelacakan.', href: trackingPath, Icon: ReceiptText }
  ] : [
    { title: 'Pemilik kedai', text: 'Kelola menu, QR, dan laporan penjualan.', href: '/masuk?demo=owner' + roleQuery, Icon: Store },
    { title: 'Staf dapur', text: 'Terima dan proses pesanan dari meja.', href: '/masuk?demo=staff' + roleQuery, Icon: ChefHat },
    { title: 'Super Admin', text: 'Kelola bisnis, akun, dan langganan.', href: '/masuk?demo=admin' + roleQuery, Icon: ShieldCheck }
  ];

  const contents = <>
    <label className="demo-business-field">
      <span>Kedai & tema</span>
      <span className="demo-select-wrap">
        <span className="demo-theme-dot" style={{ background: business.accent }} />
        <select value={business.slug} onChange={event => previewBusiness(event.target.value)}>
          {demoBusinesses.map(entry => <option key={entry.slug} value={entry.slug}>{entry.name} · {entry.template}</option>)}
        </select>
        <ChevronDown size={16} />
      </span>
    </label>
    {!browserDemo && <div className="demo-groups" role="group" aria-label="Jenis skenario">
      <button type="button" aria-pressed={group === 'guest'} onClick={() => setGroup('guest')}>Pelanggan</button>
      <button type="button" aria-pressed={group === 'team'} onClick={() => setGroup('team')}>Pengelola</button>
    </div>}
    <div className="demo-scenarios">
      {scenarios.map(({ title, text, href, Icon }) => <Link className="demo-scenario" key={title} href={href}
        aria-current={pathname === href || (pathname === '/' && href === '/demo/menu/kedai-senja') ? 'page' : undefined}
        onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          choose(business.slug);
          setOpen(false);
          scrollScreen('instant');
          if (browserDemo || href !== trackingPath) return;
          try {
            const latest = JSON.parse(localStorage.getItem('menura-orders:' + business.slug) || '[]')[0]?.tracking;
            if (typeof latest === 'string' && /^[\w-]{32}$/.test(latest)) {
              event.preventDefault();
              router.push('/pesanan/' + latest);
            }
          } catch {}
        }}>
        <span className="demo-scenario-icon"><Icon size={19} /></span>
        <span className="demo-scenario-copy"><strong>{title}</strong><small>{text}</small></span><ArrowUpRight size={15} />
      </Link>)}
    </div>
  </>;

  if (compact) return <div className="demo-compact">
    <button type="button" className="demo-compact-toggle" aria-expanded={open} onClick={() => setOpen(true)}><Play size={13} fill="currentColor" /> Skenario demo <ChevronDown size={14} /></button>
    {open && <Sheet title="Pilih skenario demo" onClose={() => setOpen(false)} className="demo-drawer">{contents}</Sheet>}
  </div>;

  return <aside className="demo-rail" aria-label="Skenario demo MENURA">
    <Link href="/" className="demo-rail-brand"><Brand /></Link>
    <div className="demo-intro">
      <p>RUANG DEMO <ArrowDown size={13} /></p>
      <h2>Coba MENURA</h2>
      <p>Pilih kedai untuk langsung melihat temanya. Gunakan skenario untuk mencoba alurnya.</p>
    </div>
    {contents}
    <p className="demo-tip"><ArrowRight size={16} />{browserDemo ? <span>Pesanan dan status simulasi tersimpan di browser ini.</span>
      : <span><Link href={'/masuk?demo=staff' + roleQuery} target="_blank" rel="noopener">Buka Dapur di tab lain</Link> untuk melihat pesanan masuk saat menguji pemesanan.</span>}</p>
  </aside>;
}


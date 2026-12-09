import Link from 'next/link';
import { ArrowUpRight, ScanLine } from 'lucide-react';
import { db } from '@/lib/db';
import { getMenu } from '@/lib/menu';
import { Brand } from '@/components/ui';
import { PublicMenu } from '@/components/public-menu';
import { browserDemoEnabled } from '@/lib/demo-mode';
import { browserMenu } from '@/lib/browser-demo';

export const dynamic = 'force-dynamic';

export default async function Home() {
  if (browserDemoEnabled()) return <PublicMenu data={browserMenu('kedai-senja', true)!} demo browserDemo />;
  const demo = process.env.DEMO_MODE === 'true' ? await getMenu('kedai-senja', undefined, true) : null;
  if (demo) return <PublicMenu data={demo} demo />;
  const businesses = await db.business.findMany({
    where: { active: true }, select: { slug: true, name: true, location: true, logo: true }, orderBy: { name: 'asc' }
  });
  return <>
    <header className="masthead"><Brand /><Link href="/masuk" className="small-link">Masuk <ArrowUpRight size={15} /></Link></header>
    <main className="landing">
      <img src="/assets/illustrations/onboarding.svg" alt="" width="170" height="126" />
      <h1>Menu di genggaman.</h1>
      <p><ScanLine size={19} /> Pindai QR di meja untuk langsung memesan.</p>
      {businesses.length > 0 && <div className="directory"><h2>Jelajahi menu</h2>{businesses.map(business =>
        <Link className="directory-link" key={business.slug} href={'/menu/' + business.slug}>
          <img src={business.logo} alt="" width="42" height="42" />
          <span><strong>{business.name}</strong><small>{business.location}</small></span><ArrowUpRight size={18} />
        </Link>)}</div>}
    </main>
  </>;
}


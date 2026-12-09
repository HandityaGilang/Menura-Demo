import { notFound } from 'next/navigation';
import { getMenu } from '@/lib/menu';
import { PublicMenu } from '@/components/public-menu';
import { browserDemoEnabled } from '@/lib/demo-mode';
import { browserMenu } from '@/lib/browser-demo';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ meja?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props) {
  return (await searchParams).meja === undefined ? {} : { robots: { index: false, follow: false } };
}

export default async function MenuPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { meja } = await searchParams;
  const token = typeof meja === 'string' && /^[\w-]{32}$/.test(meja) ? meja : undefined;
  const browserDemo = browserDemoEnabled();
  const data = browserDemo ? browserMenu(slug, false) : await getMenu(slug, token);
  if (!data) notFound();
  return <PublicMenu data={data} invalidTable={Boolean(meja) && !data.table} browserDemo={browserDemo} />;
}


'use client';
import { Empty } from '@/components/ui';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="centered-page"><Empty title="Ada kendala" description="Muat ulang halaman untuk mencoba lagi." /><button className="primary" onClick={reset}>Muat ulang</button></main>;
}


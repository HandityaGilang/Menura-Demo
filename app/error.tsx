'use client';
import { startTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Empty } from '@/components/ui';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  return <main className="centered-page">
    <Empty title="Ada kendala" description="Muat ulang halaman untuk mencoba lagi." />
    {error.digest && <p className="muted">Kode referensi {error.digest}</p>}
    <button className="primary" onClick={() => startTransition(() => {
      router.refresh();
      reset();
    })}>Muat ulang</button>
  </main>;
}


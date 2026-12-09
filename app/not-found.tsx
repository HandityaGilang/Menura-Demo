import Link from 'next/link';
import { Brand, Empty } from '@/components/ui';

export default function NotFound() {
  return <><header className="masthead"><Brand /></header><main className="centered-page">
    <Empty title="Halaman tidak ditemukan" description="Periksa tautan atau pindai kembali QR meja." />
    <Link href="/" className="primary">Kembali ke MENURA</Link>
  </main></>;
}


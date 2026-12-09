'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { api, Brand } from './ui';
import { demoEmail, demoPassword, type DemoRole } from '@/lib/demo';

export function Login({ demo, business, initialRole }: {
  demo: boolean; business: { name: string; slug: string }; initialRole?: DemoRole;
}) {
  const [email, setEmail] = useState(initialRole ? demoEmail(initialRole, business.slug) : '');
  const [password, setPassword] = useState(initialRole ? demoPassword : '');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/session', 'POST', { email, password });
      location.assign('/kelola');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal masuk.');
      setBusy(false);
    }
  }
  return <>
    <header className="masthead"><Brand /><Link className="small-link" href="/"><ArrowLeft size={15} /> Menu</Link></header>
    <main className="login-page workspace">
      <img src="/assets/illustrations/onboarding.svg" alt="" width="110" height="85" />
      <h1>Masuk pengelola</h1><p className="muted">Kelola menu dan pemesanan bisnis Anda.</p>
      <form className="panel auth-form" onSubmit={signIn}>
        <label className="field">Email<input type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} placeholder="nama@bisnis.id" /></label>
        <label className="field">Kata sandi
          <span className="password-field"><input type={visible ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} />
            <button type="button" aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Sedang masuk…' : 'Masuk'}<ArrowRight size={18} /></button>
      </form>
      {demo && <section className="panel demo-panel"><h2>Coba akun demo</h2>
        {initialRole && initialRole !== 'admin' && <p className="muted">{business.name}</p>}
        <div className="demo-role-buttons">
        {([['Pemilik', 'owner'], ['Dapur', 'staff'], ['Admin', 'admin']] as const).map(([label, role]) =>
          <button className="secondary" key={role} onClick={() => {
            setEmail(demoEmail(role, business.slug)); setPassword(demoPassword); setError('');
          }}>{label}</button>
        )}
      </div></section>}
    </main>
  </>;
}


'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

export function Brand() {
  return <span className="brand"><img src="/assets/brand/wordmark.svg" alt="MENURA" width="130" height="30" /></span>;
}

export function scrollScreen(behavior: ScrollBehavior = 'auto') {
  if (window.matchMedia('(min-width: 540px)').matches) {
    document.getElementById('menura-screen')?.scrollTo({ top: 0, behavior });
  } else {
    window.scrollTo({ top: 0, behavior });
  }
}

export function Sheet({ title, onClose, children, className = '' }: {
  title: string; onClose: () => void; children: ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { dialog?.close(); document.body.style.overflow = old; };
  }, []);
  return <dialog ref={ref} aria-labelledby={id} className={'sheet ' + className}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === ref.current) onClose(); }}>
    <div className="sheet-body">
      <div className="sheet-handle" />
      <header className="sheet-heading"><h2 id={id}>{title}</h2><button type="button" className="icon-button" aria-label="Tutup" onClick={onClose}><X size={20} /></button></header>
      {children}
    </div>
  </dialog>;
}

export function Empty({ title, description }: { title: string; description: string }) {
  return <div className="empty"><img src="/assets/illustrations/empty.svg" alt="" width="134" height="96" /><h3>{title}</h3><p>{description}</p></div>;
}

export async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const request: RequestInit = { method };
  if (data instanceof FormData) request.body = data;
  else if (data !== undefined) {
    request.body = JSON.stringify(data);
    request.headers = { 'Content-Type': 'application/json' };
  }
  const response = await fetch(path, request);
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error || 'Terjadi kendala. Silakan coba lagi.');
  return payload as T;
}


'use client';

import { useState, type ReactNode } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { newRequestKey, type Option } from '@/lib/shared';
import { api } from './ui';

export const templateNames = { EDITORIAL: 'Modern Editorial', JAPANESE: 'Japanese Minimal', PLAYFUL: 'Bold & Playful' } as const;
export const menuIcons = { coffee: 'Kopi', meal: 'Makanan', drink: 'Minuman', snack: 'Camilan', grid: 'Umum' };
export const photoOptions = [
  ['cover', 'Suasana kedai'], ['kopi', 'Kopi susu'], ['ayam', 'Nasi ayam'], ['matcha', 'Matcha'],
  ['toast', 'Roti srikaya'], ['lychee', 'Soda leci'], ['promo', 'Foto promo']
];
const logoOptions = [['senja', 'Kedai Senja'], ['komorebi', 'Komorebi'], ['ceria', 'Kantin Ceria']];

export function Field({ name, label, value, type = 'text', required = false, maxLength, minLength, min, max, placeholder }: {
  name: string; label: string; value?: string | number; type?: string; required?: boolean;
  maxLength?: number; minLength?: number; min?: number; max?: number; placeholder?: string;
}) {
  return <label className="field">{label}<input name={name} type={type} defaultValue={value} required={required}
    maxLength={maxLength} minLength={minLength} min={min} max={max} placeholder={placeholder} /></label>;
}

export function Textarea({ name, label, value }: { name: string; label: string; value?: string }) {
  return <label className="field">{label}<textarea name={name} defaultValue={value} maxLength={240} /></label>;
}

export function Select({ name, label, value, children }: {
  name: string; label: string; value?: string; children: ReactNode;
}) {
  return <label className="field">{label}<select name={name} defaultValue={value} required>{children}</select></label>;
}

export function Toggle({ name, label, checked }: { name: string; label: string; checked?: boolean }) {
  return <label className="toggle"><input type="checkbox" name={name} defaultChecked={checked} /><span>{label}</span></label>;
}

export function TemplateField({ value }: { value?: string }) {
  return <Select name="template" label="Template menu" value={value}>{Object.entries(templateNames).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select>;
}

export function ImagePicker({ name, label, value, logo = false, onBusy }: {
  name: string; label: string; value?: string; logo?: boolean; onBusy: (count: number) => void;
}) {
  const items = logo ? logoOptions : photoOptions;
  const images = Object.fromEntries(items.map(([id, title]) => [
    logo ? '/assets/brand/' + id + '.svg' : '/assets/food/' + id + '.webp', title
  ]));
  const [url, setUrl] = useState(value || Object.keys(images)[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function upload(file: File | undefined) {
    if (!file) return;
    setLoading(true);
    onBusy(1);
    setError('');
    try {
      const data = new FormData();
      data.set('image', file);
      setUrl((await api<{ url: string }>('/api/manage/upload', 'POST', data)).url);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal mengunggah gambar.');
    } finally {
      onBusy(-1);
      setLoading(false);
    }
  }

  return <div className="image-picker">
    <label className="field">{label}<select name={name} value={url} onChange={event => setUrl(event.target.value)}>
      {!images[url] && <option value={url}>Gambar yang diunggah</option>}
      {Object.entries(images).map(([path, title]) => <option key={path} value={path}>{title}</option>)}
    </select></label>
    <div className="image-controls"><img src={url} width="62" height="49" alt="" />
      <label className="secondary upload-button"><Upload size={16} />{loading ? 'Mengunggah…' : 'Unggah gambar'}
        <input aria-label={'Unggah ' + label.toLowerCase()} type="file" accept="image/png,image/jpeg,image/webp,image/avif" disabled={loading}
          onChange={event => { void upload(event.target.files?.[0]); event.target.value = ''; }} />
      </label>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>;
}

export function OptionEditor({ group, title, options, onChange }: {
  group: string; title: string; options: Option[]; onChange: (options: Option[]) => void;
}) {
  function update(id: string, value: Partial<Option>) {
    onChange(options.map(option => option.id === id ? { ...option, ...value } : option));
  }
  return <fieldset className="editor-options"><legend>{title}</legend>
    {options.map((option, index) => <div className="option-fields" key={option.id}>
      <label className="field"><span className="sr-only">Nama {group} {index + 1}</span>
        <input placeholder="Nama" required maxLength={80} value={option.label} onChange={event => update(option.id, { label: event.target.value })} /></label>
      <label className="field"><span className="sr-only">Harga {group} {index + 1}</span>
        <input aria-label={'Harga tambahan ' + group + ' ' + (index + 1)} type="number" required min="0" max="250000" value={Number.isNaN(option.price) ? '' : option.price}
          onChange={event => update(option.id, { price: event.target.valueAsNumber })} /></label>
      <button className="icon-button compact" type="button" aria-label={'Hapus ' + group + ' ' + (index + 1)} onClick={() => onChange(options.filter(entry => entry.id !== option.id))}><Trash2 size={15} /></button>
    </div>)}
    <button type="button" className="secondary" disabled={options.length >= 12} onClick={() => onChange([...options, { id: newRequestKey(), label: '', price: 0 }])}><Plus size={16} /> Tambah {group}</button>
  </fieldset>;
}


'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, BookOpen, Clock3, Info, MapPin, Minus, Plus,
  ReceiptText, ScanLine, Search, ShoppingBag, Sparkles, X
} from 'lucide-react';
import { idr, newRequestKey, type MenuData, type OrderLine, type PaymentMethod, type Product } from '@/lib/shared';
import { api, Brand, Empty, scrollScreen, Sheet } from './ui';
import { PaymentPicker } from './payment';
import { browserOrders, browserTrackingUrl, saveBrowserOrder } from '@/lib/browser-demo';

const categoryIcons = new Set(['coffee', 'drink', 'snack', 'meal', 'grid']);
type CartItem = OrderLine & { key: string };
type Receipt = { code: string; tracking: string };
type Cart = { lines: CartItem[]; requestKey: string; note: string; paymentMethod?: PaymentMethod };

function ProductDialog({ product, onClose, onAdd }: {
  product: Product; onClose: () => void; onAdd: (item: CartItem) => void;
}) {
  const [variant, setVariant] = useState(product.variants[0] ?? null);
  const [toppingIds, setToppingIds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [quantity, setQuantity] = useState(1);
  const toppings = product.toppings.filter(option => toppingIds.includes(option.id));
  const unitPrice = product.price + (variant?.price ?? 0) + toppings.reduce((sum, topping) => sum + topping.price, 0);
  return <Sheet title={product.name} onClose={onClose}>
    <img className="sheet-photo" src={product.image} alt={product.name} />
    <p className="muted">{product.description}</p>
    {product.variants.length > 0 && <fieldset className="option-set"><legend>Pilih varian</legend>
      {product.variants.map(option => <label key={option.id} className="option-row">
        <input type="radio" name="variant" checked={variant?.id === option.id} onChange={() => setVariant(option)} />
        <span>{option.label}</span><small>{option.price ? '+' + idr(option.price) : 'Termasuk'}</small>
      </label>)}
    </fieldset>}
    {product.toppings.length > 0 && <fieldset className="option-set"><legend>Tambahan</legend>
      {product.toppings.map(option => <label key={option.id} className="option-row">
        <input type="checkbox" checked={toppingIds.includes(option.id)}
          onChange={event => setToppingIds(values => event.target.checked ? [...values, option.id] : values.filter(id => id !== option.id))} />
        <span>{option.label}</span><small>+{idr(option.price)}</small>
      </label>)}
    </fieldset>}
    <label className="field">Catatan untuk menu ini<textarea value={note} maxLength={180} onChange={event => setNote(event.target.value)} placeholder="Misalnya, es sedikit" /></label>
    <div className="sheet-actions">
      <div className="stepper">
        <button type="button" aria-label="Kurangi jumlah" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}><Minus size={17} /></button>
        <span>{quantity}</span>
        <button type="button" aria-label="Tambah jumlah" disabled={quantity >= 20} onClick={() => setQuantity(quantity + 1)}><Plus size={17} /></button>
      </div>
      <button className="primary fill" onClick={() => onAdd({ key: newRequestKey(), productId: product.id, name: product.name, quantity, variant, toppings, note: note.trim(), unitPrice })}>
        Tambah · {idr(unitPrice * quantity)}
      </button>
    </div>
  </Sheet>;
}

export function PublicMenu({ data, invalidTable, demo, browserDemo }: {
  data: MenuData; invalidTable?: boolean; demo?: boolean; browserDemo?: boolean;
}) {
  const { business, products, categories, promotions, table } = data;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [sheet, setSheet] = useState<'cart' | 'orders' | 'info' | 'promo' | 'confirm' | null>(null);
  const [selected, setSelected] = useState<Product | null>(null);
  const [cart, setCart] = useState<Cart>({ lines: [], requestKey: '', note: '' });
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const inFlight = useRef(false);
  const promo = promotions[0];
  const cartKey = 'menura-cart:' + business.slug + ':' + (table?.token || 'catalog');
  const receiptKey = (browserDemo ? 'menura-browser-receipts:' : 'menura-orders:') + business.slug;
  const canOrder = business.ordering && Boolean(table);
  const paymentMethod = data.demoPayments ? cart.paymentMethod ?? 'CASH' : 'CASH';
  const waEnabled = business.plan === 'PRO' && business.whatsapp && Boolean(business.phone);
  const canAdd = canOrder || waEnabled;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(cartKey);
      if (saved) setCart(JSON.parse(saved));
      setReceipts(JSON.parse(localStorage.getItem(receiptKey) || '[]'));
    } catch { localStorage.removeItem(cartKey); }
    setReady(true);
  }, [cartKey, receiptKey]);
  useEffect(() => {
    if (ready) localStorage.setItem(cartKey, JSON.stringify(cart));
  }, [cart, ready, cartKey]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2300);
    return () => clearTimeout(timer);
  }, [toast]);

  const count = cart.lines.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.lines.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const visible = products.filter(product => (category === 'all' || product.categoryId === category) &&
    (product.name + ' ' + product.description).toLocaleLowerCase('id-ID').includes(query.trim().toLocaleLowerCase('id-ID')));
  const featured = visible.filter(item => item.featured);
  const showFeatured = category === 'all' && !query.trim() && featured.length > 0;
  const otherProducts = showFeatured ? visible.filter(item => !item.featured) : visible;

  function changeCart(lines: CartItem[], note = cart.note) {
    setError('');
    setCart({ ...cart, lines, note, requestKey: newRequestKey() });
  }

  function updateQuantity(key: string, quantity: number) {
    changeCart(cart.lines.map(item => item.key === key ? { ...item, quantity } : item).filter(item => item.quantity > 0));
  }

  function dismiss() {
    if (!inFlight.current) { setSheet(null); setError(''); }
  }

  async function placeOrder() {
    if (inFlight.current || !table || !cart.lines.length) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const timestamp = new Date().toISOString();
      const localOrder = browserDemo ? browserOrders(business.slug).find(entry => entry.id === cart.requestKey) ??
        saveBrowserOrder(business.slug, {
          id: cart.requestKey, code: 'DEMO-' + cart.requestKey.slice(0, 8).toUpperCase(),
          tableLabel: table.label, note: cart.note, status: 'PENDING', paymentMethod, paymentSimulatedAt: null,
          total, createdAt: timestamp, items: cart.lines.map(({ key: _, ...line }) => line),
          events: [{ status: 'PENDING', createdAt: timestamp }]
        }) : null;
      const result = localOrder ? { code: localOrder.code, tracking: localOrder.id } : await api<Receipt>('/api/order', 'POST', {
        slug: business.slug, tableToken: table.token, requestKey: cart.requestKey, note: cart.note, paymentMethod,
        items: cart.lines.map(item => ({
          productId: item.productId, quantity: item.quantity, variantId: item.variant?.id ?? null,
          toppingIds: item.toppings.map(option => option.id), note: item.note
        }))
      });
      const updated = [result, ...receipts.filter(entry => entry.tracking !== result.tracking)].slice(0, 20);
      localStorage.setItem(receiptKey, JSON.stringify(updated));
      localStorage.removeItem(cartKey);
      sessionStorage.setItem('menura-return:' + business.slug, location.pathname + location.search);
      setReceipts(updated);
      setCart({ lines: [], note: '', requestKey: '' });
      setSheet(null);
      router.push(browserDemo ? browserTrackingUrl(business.slug, result.tracking) : '/pesanan/' + result.tracking + '?baru=1');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Pesanan gagal dikirim.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const waMessage = ['Halo ' + business.name + ', saya ingin memesan' + (table ? ' dari meja ' + table.label : '') + '.',
    ...cart.lines.map(item => item.quantity + ' × ' + item.name + ' ' + [item.variant?.label, ...item.toppings.map(option => option.label), item.note].filter(Boolean).join(', ')),
    'Perkiraan total: ' + idr(total), cart.note].filter(Boolean).join('\n');

  function productCard(product: Product) {
    return <article className="product-card" key={product.id}>
      <button aria-label={'Lihat ' + product.name} className="product-photo" onClick={() => setSelected(product)}>
        <img src={product.image} alt="" loading="lazy" width="240" height="180" />
        {!product.available && <span className="soldout">Habis</span>}
      </button>
      <div className="product-copy">
        <button className="product-name" onClick={() => setSelected(product)}>{product.name}</button>
        <p>{product.description}</p>
        <div className="product-price"><strong>{idr(product.price)}</strong>
          {canAdd && <button className="product-add" disabled={!product.available}
            aria-label={'Tambah ' + product.name} onClick={() => setSelected(product)}><Plus size={18} /></button>}
        </div>
      </div>
    </article>;
  }

  return <div className={'public-menu template-' + business.template.toLowerCase()} style={{ '--accent': business.accent } as CSSProperties}>
    <header className="masthead">
      <Brand />
      {table ? <button className="table-tag" onClick={() => setSheet('info')}><ScanLine size={15} /> Meja {table.label}</button>
        : <button className="table-tag" onClick={() => setSheet('info')}><Info size={15} /> Info kedai</button>}
    </header>

    <main id="menu-top">
      <div className="hero-wrap">
        <section className="menu-hero" aria-label={business.name}>
          <img className="hero-image" src={business.cover} alt="" fetchPriority="high" />
          <div className="hero-content">
            <img className="shop-logo" src={business.logo} alt="" width="43" height="43" />
            <h1>{business.name}</h1>
            <p>{business.tagline}</p>
            {business.location && <div className="hero-location"><MapPin size={13} />{business.location}</div>}
          </div>
        </section>
      </div>
      {invalidTable && <p className="inline-alert menu-alert">QR meja sudah tidak aktif. Minta QR baru kepada staf.</p>}

      <div className="menu-controls">
        <form className="search-bar" role="search" onSubmit={event => event.preventDefault()}>
          <Search size={19} /><input aria-label="Cari di menu" placeholder="Cari di menu…" value={query} onChange={event => setQuery(event.target.value)} />
          {query && <button type="button" aria-label="Hapus pencarian" onClick={() => setQuery('')}><X size={17} /></button>}
        </form>
        <nav className="category-list" aria-label="Kategori menu">
          {[{ id: 'all', name: 'Semua', icon: 'grid' }, ...categories].map(entry => {
            const icon = categoryIcons.has(entry.icon) ? entry.icon : 'grid';
            return <button className="category-pill" type="button" key={entry.id} aria-pressed={category === entry.id} onClick={() => setCategory(entry.id)}>
              <img src={'/assets/icons/categories/' + business.template.toLowerCase() + '/' + icon + '.svg'} alt="" width="32" height="32" />
              <span>{entry.name}</span>
            </button>;
          })}
        </nav>
      </div>

      <div className="menu-content">
        {promo && !query.trim() && category === 'all' && <button className="promo-banner" onClick={() => setSheet('promo')}>
          <span className="promo-text"><span className="promo-kicker"><Sparkles size={12} /> PROMO KEDAI</span><strong>{promo.title}</strong><span className="promo-link">Lihat promo <ArrowRight size={13} /></span></span>
          <img src={promo.image} alt="" loading="lazy" />
        </button>}
        {showFeatured && <section className="catalog-section">
          <div className="section-heading"><div><h2>Pilihan favorit</h2><p>Rekomendasi dari dapur kami.</p></div><Sparkles className="section-sparkle" size={21} /></div>
          <div className="products-grid">{featured.map(productCard)}</div>
        </section>}
        {otherProducts.length > 0 && <section className="catalog-section">
          <div className="section-heading"><div><h2>{query.trim() ? 'Hasil pencarian' : category === 'all' ? 'Menu lainnya' : categories.find(entry => entry.id === category)?.name}</h2></div></div>
          <div className="products-grid">{otherProducts.map(productCard)}</div>
        </section>}
        {!visible.length && <Empty title="Menu tidak ditemukan" description="Coba kata kunci lain atau pilih kategori berbeda." />}
      </div>
      <footer className="public-footer"><Brand />{!browserDemo && <Link href="/masuk">Masuk pengelola <ArrowUpRight size={13} /></Link>}</footer>
    </main>

    {count > 0 && canAdd && <div className="floating-cart"><button className="primary cart-fab" onClick={() => { setError(''); setSheet('cart'); }}>
      <ShoppingBag size={19} /><span className="cart-count">{count}</span><span>Keranjang</span><strong>{idr(total)}</strong><ArrowRight size={18} />
    </button></div>}
    <nav className="bottom-nav" aria-label="Navigasi pelanggan">
      <button className={!sheet ? 'selected' : ''} onClick={() => { dismiss(); scrollScreen('smooth'); }}><BookOpen size={20} /><span>Menu</span></button>
      <button className={sheet === 'orders' ? 'selected' : ''} onClick={() => setSheet('orders')}><ReceiptText size={20} /><span>Pesanan</span></button>
      <button className={sheet === 'info' ? 'selected' : ''} onClick={() => setSheet('info')}><Info size={20} /><span>Info Kedai</span></button>
    </nav>

    {selected && canAdd && selected.available
      ? <ProductDialog key={selected.id} product={selected} onClose={() => setSelected(null)} onAdd={item => {
        if (cart.lines.length >= 25) { setToast('Keranjang sudah berisi 25 pilihan.'); setSelected(null); return; }
        changeCart([...cart.lines, item]); setToast(item.name + ' ditambahkan'); setSelected(null);
      }} />
      : selected && <Sheet title={selected.name} onClose={() => setSelected(null)}>
        <img className="sheet-photo" src={selected.image} alt={selected.name} />
        <p>{selected.description}</p><p><strong>{idr(selected.price)}</strong></p>
        {!selected.available ? <p className="inline-alert">Menu sedang habis.</p> : business.ordering ? <p className="inline-alert">Pindai QR yang tersedia di meja untuk memesan.</p> : null}
      </Sheet>}

    {sheet === 'promo' && promo && <Sheet title={promotions.length === 1 ? promo.title : 'Promo kedai'} onClose={dismiss}>
      {promotions.map(entry => <article className="promotion-detail" key={entry.id}>
        <img className="sheet-photo" src={entry.image} alt="" />
        {promotions.length > 1 && <h3>{entry.title}</h3>}
        <p>{entry.description}</p>
      </article>)}
      <button className="primary" onClick={dismiss}>Kembali ke menu</button>
    </Sheet>}
    {sheet === 'info' && <Sheet title={'Tentang ' + business.name} onClose={dismiss}>
      <img className="about-logo" src={business.logo} alt="" width="62" height="62" />
      <p>{business.tagline}</p>
      {business.location && <p className="inline-icon"><MapPin size={17} />{business.location}</p>}
      {business.hours && <p className="inline-icon"><Clock3 size={17} />{business.hours}</p>}
      <p className="inline-icon"><ScanLine size={17} />{table ? 'Anda memesan dari meja ' + table.label : 'Pindai QR di meja untuk memesan.'}</p>
      {demo && <div className="demo-links"><h3>Jelajahi kedai demo lain</h3><Link href="/menu/komorebi">Komorebi <ArrowUpRight size={15} /></Link><Link href="/menu/kantin-ceria">Kantin Ceria <ArrowUpRight size={15} /></Link></div>}
      {!browserDemo && <Link className="secondary" href="/masuk">Masuk pengelola <ArrowUpRight size={15} /></Link>}
    </Sheet>}
    {sheet === 'orders' && <Sheet title="Pesanan saya" onClose={dismiss}>
      {receipts.length ? receipts.map(receipt => <Link className="receipt-link" key={receipt.tracking}
        href={browserDemo ? browserTrackingUrl(business.slug, receipt.tracking) : '/pesanan/' + receipt.tracking}>
        <ReceiptText size={20} /><span>#{receipt.code}</span><ArrowUpRight size={17} />
      </Link>) : <Empty title="Belum ada pesanan" description="Pesanan yang dibuat dari perangkat ini akan muncul di sini." />}
    </Sheet>}
    {(sheet === 'cart' || sheet === 'confirm') && <Sheet title={sheet === 'confirm' ? 'Konfirmasi pesanan' : 'Keranjang Anda'} onClose={dismiss}>
      {!cart.lines.length ? <Empty title="Keranjang kosong" description="Pilih menu yang Anda suka untuk mulai memesan." /> : <>
        <div className="cart-lines">{cart.lines.map(item => <div className="cart-line" key={item.key}>
          <div><strong>{item.quantity} × {item.name}</strong>
            <small>{[item.variant?.label, ...item.toppings.map(option => option.label), item.note].filter(Boolean).join(' · ')}</small>
            <small>{idr(item.unitPrice * item.quantity)}</small></div>
          {sheet === 'cart' && <div className="stepper">
            <button aria-label={'Kurangi ' + item.name} onClick={() => updateQuantity(item.key, item.quantity - 1)}><Minus size={16} /></button>
            <span>{item.quantity}</span><button disabled={item.quantity >= 20} aria-label={'Tambah jumlah ' + item.name} onClick={() => updateQuantity(item.key, item.quantity + 1)}><Plus size={16} /></button>
          </div>}
        </div>)}</div>
        {sheet === 'cart' ? <label className="field">Catatan pesanan<textarea maxLength={240} placeholder="Misalnya, sajikan minuman lebih dulu" value={cart.note} onChange={event => changeCart(cart.lines, event.target.value)} /></label>
          : data.demoPayments ? <PaymentPicker value={paymentMethod} disabled={busy} onChange={method => {
            setError('');
            setCart(current => ({ ...current, paymentMethod: method, requestKey: newRequestKey() }));
          }} /> : <p className="inline-alert">Pesanan dikirim ke meja {table?.label}. Pembayaran dilakukan di kasir.</p>}
        <div className="total-row"><strong>Total</strong><strong>{idr(total)}</strong></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {sheet === 'confirm' ? <div className="button-stack">
          <button className="primary" disabled={busy} onClick={placeOrder}>
            {busy ? 'Memproses…' : paymentMethod === 'CASH' ? 'Kirim pesanan' : 'Lanjut ke pembayaran'}<ArrowRight size={17} />
          </button>
          <button className="secondary" disabled={busy} onClick={() => { setError(''); setSheet('cart'); }}><ArrowDownLeft size={16} /> Ubah pesanan</button>
        </div> : <div className="button-stack">
          {canOrder && <button className="primary" onClick={() => setSheet('confirm')}>Tinjau pesanan <ArrowRight size={17} /></button>}
          {waEnabled && <a className="secondary" href={'https://wa.me/' + business.phone + '?text=' + encodeURIComponent(waMessage)} target="_blank" rel="noreferrer">Pesan lewat WhatsApp <ArrowUpRight size={17} /></a>}
        </div>}
      </>}
    </Sheet>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>;
}


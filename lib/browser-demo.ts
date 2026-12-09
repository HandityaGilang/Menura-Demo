import fixtures from '@/prisma/demo-data.json';
import { statuses, type Business, type MenuData, type Option, type Order, type Product } from './shared';

type Fixture = Pick<Business, 'slug' | 'name' | 'tagline' | 'location' | 'hours' | 'logo' | 'accent' | 'template'> & {
  cover?: string;
  menu: [string, string, string, string, string, number, Option[]?, Option[]?][];
  promo: [string, string];
};
const stores = fixtures as Fixture[];
const photo = (key: string) => '/assets/food/' + key + '.webp';

export function browserMenu(slug: string, atTable: boolean): MenuData | null {
  const fixture = stores.find(store => store.slug === slug);
  if (!fixture) return null;
  const { menu, promo, ...store } = fixture;
  const categories = [...new Map(menu.map(([name, icon]) => [name, icon])).entries()]
    .map(([name, icon], position) => ({ id: String(position), name, icon, position }));
  const products: Product[] = menu.map(([category, , name, description, image, price, variants = [], toppings = []], index) => ({
    id: slug + '-' + index, categoryId: categories.find(entry => entry.name === category)!.id,
    name, description, image: photo(image), price, variants, toppings, featured: index < 2, available: true
  }));
  return {
    business: { ...store, id: slug, cover: store.cover ?? photo('cover'), plan: 'PRO', ordering: true, active: true,
      whatsapp: false, phone: '', reports: false },
    categories, products, table: atTable ? { token: 'browser-demo', label: '07' } : null, demoPayments: true,
    promotions: [{ id: slug, title: promo[0], description: promo[1], image: photo(slug === 'kedai-senja' ? 'promo' : menu[0][4]), active: true }]
  };
}

export function browserOrders(slug: string): Order[] {
  return JSON.parse(localStorage.getItem('menura-browser-orders:' + slug) || '[]');
}

export function saveBrowserOrder(slug: string, order: Order) {
  localStorage.setItem('menura-browser-orders:' + slug, JSON.stringify([order,
    ...browserOrders(slug).filter(entry => entry.id !== order.id)].slice(0, 20)));
  return order;
}

export function browserTrackingUrl(slug: string, id?: string) {
  return '/demo/pesanan/' + slug + (id ? '?pesanan=' + encodeURIComponent(id) : '');
}

export function sampleBrowserOrder(menu: MenuData): Order {
  const item = menu.products[0];
  const createdAt = new Date(0).toISOString();
  return {
    id: 'sample', code: 'CONTOH-07', tableLabel: '07', note: '', status: 'COMPLETED',
    paymentMethod: 'CASH', paymentSimulatedAt: null, total: item.price, createdAt,
    items: [{ productId: item.id, name: item.name, quantity: 1, unitPrice: item.price, variant: item.variants[0] ?? null, toppings: [], note: '' }],
    events: statuses.filter(status => status !== 'CANCELLED').map(status => ({ status, createdAt }))
  };
}

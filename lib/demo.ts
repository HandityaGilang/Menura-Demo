export const demoBusinesses = [
  { slug: 'kedai-senja', name: 'Kedai Senja', template: 'Modern Editorial', accent: '#a94a31' },
  { slug: 'komorebi', name: 'Komorebi', template: 'Japanese Minimal', accent: '#557654' },
  { slug: 'kantin-ceria', name: 'Kantin Ceria', template: 'Bold & Playful', accent: '#a34686' }
] as const;

export const demoRoles = ['owner', 'staff', 'admin'] as const;
export type DemoRole = typeof demoRoles[number];
export const demoPassword = 'MenuraDemo!27';

export function findDemoBusiness(slug?: string) {
  return demoBusinesses.find(business => business.slug === slug);
}

export function isDemoRole(role?: string): role is DemoRole {
  return demoRoles.some(value => value === role);
}

export function demoEmail(role: DemoRole, slug: string) {
  if (role === 'admin') return 'admin@menura.test';
  if (role === 'owner') return (slug === 'kedai-senja' ? 'owner' : slug) + '@menura.test';
  return (slug === 'kedai-senja' ? 'dapur' : 'dapur-' + slug) + '@menura.test';
}


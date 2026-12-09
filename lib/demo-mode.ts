export function browserDemoEnabled() {
  return process.env.MENURA_BROWSER_DEMO === 'true' ||
    (process.env.VERCEL === '1' && !process.env.DATABASE_URL?.trim() && !process.env.DATABASE_URL_POOLED?.trim());
}

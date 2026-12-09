import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces';
import './globals.css';
import './preview.css';
import { InstallWorker } from '@/components/install-worker';
import { DemoControls } from '@/components/demo-controls';
import { PreviewScroll } from '@/components/preview-scroll';
import { browserDemoEnabled } from '@/lib/demo-mode';

export const metadata: Metadata = {
  title: { default: 'MENURA — Menu Digital', template: '%s | MENURA' },
  description: 'Lihat menu, pesan dari meja, dan ikuti pesanan Anda.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/favicon.svg', apple: '/assets/pwa/icon-192.png' },
  appleWebApp: { capable: true, title: 'MENURA', statusBarStyle: 'default',
    startupImage: ['/assets/pwa/splash.png'] }
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#faf7ef' };

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  const browserDemo = browserDemoEnabled();
  const demo = browserDemo || process.env.DEMO_MODE === 'true';
  return <html lang="id"><body>
    <div className={'preview-stage' + (demo ? ' demo-stage' : '')}>
      {demo && <DemoControls browserDemo={browserDemo} />}
      <div className="phone-device">
        <div className="device-top" aria-hidden="true"><span /></div>
        <div className="phone-shell" id="menura-screen">
          {demo && <DemoControls compact browserDemo={browserDemo} />}
          {children}
        </div>
        <div className="device-bottom" aria-hidden="true"><span /></div>
      </div>
    </div>
    <PreviewScroll /><InstallWorker />
  </body></html>;
}


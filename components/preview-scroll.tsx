'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { scrollScreen } from './ui';

export function PreviewScroll() {
  const pathname = usePathname();
  useEffect(() => { scrollScreen('instant'); }, [pathname]);
  return null;
}


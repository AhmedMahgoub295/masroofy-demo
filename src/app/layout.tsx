import type { Metadata, Viewport } from 'next';
import './globals.css';
import { I18nProvider } from '@/lib/i18n';
import { AuthProvider } from '@/lib/auth/provider';
import { ToastProvider } from '@/components/ui/toast';
import type { Lang, Theme } from '@/lib/types';

export const metadata: Metadata = {
  title: { default: 'مصروفي | Masroofy', template: '%s · Masroofy' },
  description: 'Masroofy | مصروفي — Your Money. Your Control. Personal finance in Arabic and English.',
  icons: { icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' rx='11' fill='%2316A085'/%3E%3Cpath d='M9 28V15.5c0-1 .8-1.700 1.700-1.500 1 .2 1.500.8 2.300 1.900l3.600 5.300c.5.7 1.400.7 1.900 0l3.600-5.300c.8-1.100 1.300-1.700 2.300-1.900.9-.2 1.700.5 1.700 1.500V28' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E" },
};
export const viewport: Viewport = { themeColor: '#14243A', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const lang: Lang = 'ar'; const theme: Theme = 'system';
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-theme="light" suppressHydrationWarning>
      <head>
        {/* resolve "system" theme before first paint to avoid a flash */}
        <script dangerouslySetInnerHTML={{ __html: `try{var l=document.cookie.match(/masroofy-lang=(\\w+)/);if(l&&l[1]==='en'){document.documentElement.lang='en';document.documentElement.dir='ltr'}var c=document.cookie.match(/masroofy-theme=(\\w+)/);if(c&&c[1]==='dark')document.documentElement.dataset.theme='dark';var v=c?c[1]:'system';if(v==='system'){document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}}catch(e){}` }} />
      </head>
      <body>
        <I18nProvider initialLang={lang} initialTheme={theme}>
          <ToastProvider><AuthProvider>{children}</AuthProvider></ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}

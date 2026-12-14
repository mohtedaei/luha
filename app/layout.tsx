import type { Metadata } from 'next';
import { Cairo, IBM_Plex_Sans_Arabic, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';
import { FirebaseProvider } from '@/components/FirebaseProvider';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['600', '700'],
  variable: '--font-display',
});

const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'لوحة الإدارة الذكية | إدارة المحتوى والربط البرمجي',
  description:
    'لوحة تحكم إدارية منفصلة لإدارة الأقسام والكتّاب والكتب والدروس والقوائم وسجل النشاطات والربط البرمجي (API) مع الواجهة الأمامية للموقع.',
  openGraph: {
    title: 'لوحة الإدارة الذكية | إدارة المحتوى والربط البرمجي',
    description:
      'لوحة تحكم إدارية منفصلة لإدارة الأقسام والكتّاب والكتب والدروس والقوائم وسجل النشاطات والربط البرمجي (API) مع الواجهة الأمامية للموقع.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'لوحة الإدارة الذكية | إدارة المحتوى والربط البرمجي',
    description:
      'لوحة تحكم إدارية منفصلة لإدارة الأقسام والكتّاب والكتب والدروس والقوائم وسجل النشاطات والربط البرمجي (API) مع الواجهة الأمامية للموقع.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${cairo.variable} ${ibmPlexSansArabic.variable} ${ibmPlexMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-slate-50 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100"
      >
        <ThemeProvider>
          <FirebaseProvider>{children}</FirebaseProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

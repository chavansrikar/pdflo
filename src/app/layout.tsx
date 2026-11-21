import type { Metadata, Viewport } from 'next';
import { Fraunces, Inter } from 'next/font/google';
import { Analytics } from '@/components/Analytics';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { LicenseProvider } from '@/components/LicenseProvider';
import { UpgradeDialog } from '@/components/UpgradeDialog';
import { site } from '@/lib/site';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-display',
  axes: ['SOFT', 'WONK'],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: 'PDFNest — Free PDF Converter, Compressor & Editor',
    template: `%s · ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  authors: [{ name: site.name }],
  creator: site.name,
  keywords: [
    'free PDF converter',
    'PDF compressor',
    'merge PDF',
    'split PDF',
    'compress PDF',
    'PDF to Word',
    'JPG to PDF',
    'PDF to JPG',
    'PDF editor online',
    'PDF tools without upload',
    'private PDF tools',
    'browser PDF editor',
  ],
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: site.name,
    title: 'PDFNest — Free PDF Converter, Compressor & Editor',
    description: site.description,
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PDFNest — Free PDF Converter, Compressor & Editor',
    description: site.description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  category: 'productivity',
};

export const viewport: Viewport = {
  themeColor: '#F6F4ED',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-cream"
        >
          Skip to content
        </a>
        <LicenseProvider>
          <Header />
          <main id="main" className="flex-1">
            {children}
          </main>
          <Footer />
          <UpgradeDialog />
        </LicenseProvider>
        <Analytics />
      </body>
    </html>
  );
}

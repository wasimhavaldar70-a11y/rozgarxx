import type { Metadata, Viewport } from 'next';
import { Poppins } from 'next/font/google';
import './globals.css';

// Poppins: clean geometric sans with Devanagari (Marathi) support, used for headings and body
const poppins = Poppins({
  subsets: ['latin', 'devanagari'],
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-poppins'
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff'
};

export const metadata: Metadata = {
  title: 'RozgarX - Maharashtra Job Portal',
  description:
    'RozgarX connects job seekers with verified employers across all 36 districts of Maharashtra. Complete with job search, employer subscriptions, resume builder, and recruiter tools.',
  openGraph: {
    title: 'RozgarX - Maharashtra Job Portal',
    description:
      'RozgarX connects job seekers with verified employers across all 36 districts of Maharashtra. Complete with job search, employer subscriptions, resume builder, and recruiter tools.',
    type: 'website'
  },
  twitter: {
    card: 'summary_large_image'
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={poppins.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}

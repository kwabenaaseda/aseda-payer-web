import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import Script from 'next/script';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
});

export const metadata: Metadata = {
  title: 'Aseda Payer Portal',
  description: 'Authorised financial visibility for parents, guardians, and beneficiaries.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={plusJakarta.variable} suppressHydrationWarning>
      <head>
        <Script id="aseda-theme-bootstrap" strategy="beforeInteractive">
          {`(function(){try{var saved=localStorage.getItem('aseda-theme');if(saved==='light'||saved==='dark'){document.documentElement.dataset.theme=saved;return}}catch(e){}document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'})();`}
        </Script>
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

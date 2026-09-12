import type { Metadata } from 'next';
import { Inconsolata } from 'next/font/google';
import './globals.css';

const inconsolata = Inconsolata({
  subsets: ['latin'],
  weight: ['200', '300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-inconsolata',
});

export const metadata: Metadata = {
  title: 'Friday — Project-Centric Collaborative Workspace',
  description:
    'Connect project planning, visual design, architecture, code discussions, and GitHub workflows in one persistent environment.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark h-full ${inconsolata.variable}`}>
      <body className="h-full w-full bg-[#030509] text-slate-100 antialiased font-inconsolata select-none overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}

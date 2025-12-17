import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'YouTube Analytics SaaS',
  description: 'Comprehensive YouTube channel analytics and competitive research platform',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
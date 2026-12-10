import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Phòng luyện thi C-Test Aufnahmetest — Deutschland.Nicht.Weit',
  description:
    'Phòng luyện thi C-Test nội bộ dành riêng cho thành viên Deutschland.Nicht.Weit.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noarchive: true,
      nosnippet: true,
      noimageindex: true,
    },
  },
};

export default function CtestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

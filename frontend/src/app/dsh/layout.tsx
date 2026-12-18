import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Luyện thi DSH / TestDaF | Deutschland.Nicht.Weit',
  description:
    'Hệ thống học lý thuyết, từ vựng văn viết học thuật và bài tập luyện thi DSH / TestDaF trình độ A2–C1.',
};

export default function DshLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

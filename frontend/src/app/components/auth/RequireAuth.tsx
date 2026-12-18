'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowRight, Loader2, Lock } from 'lucide-react';
import { useCurrentUser } from '../../hooks/useAuth';
import { buildAuthUrl } from '../../lib/authRedirect';

interface Props {
  title: string;
  children: React.ReactNode;
}

function RequireAuthInner({ title, children }: Props) {
  const { data: user, isLoading } = useCurrentUser();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F6F5F0] text-[#111111] flex items-center justify-center p-8">
        <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
      </div>
    );
  }

  if (!user) {
    const qs = searchParams.toString();
    const currentPath = qs ? `${pathname}?${qs}` : pathname;
    const loginHref = buildAuthUrl('/auth/login', currentPath);
    const registerHref = buildAuthUrl('/auth/register', currentPath);

    return (
      <div className="min-h-screen bg-[#F6F5F0] text-[#111111] flex flex-col justify-between">
        <header className="border-b border-[#111111] px-4 sm:px-8 h-14 flex items-center justify-between text-xs">
          <Link
            href="/"
            className="font-semibold tracking-[0.14em] uppercase hover:opacity-60"
          >
            Deutschland.Nicht.Weit
          </Link>
          <Link
            href="/"
            className="text-[#6E6D68] hover:text-[#111111] uppercase tracking-wider"
          >
            ← Trang chủ
          </Link>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md border border-[#111111] bg-[#EFECE6] p-7 sm:p-9 space-y-6">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#6E6D68]">
              <Lock className="w-3.5 h-3.5 text-[#111111]" />
              <span>Yêu cầu đăng nhập</span>
            </div>

            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#111111]">
              {title}
            </h1>

            <div className="flex items-center gap-3 pt-1">
              <Link
                href={loginHref}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#111111] text-[#F6F5F0] text-xs font-mono uppercase tracking-wider hover:bg-[#2B2B2B] transition-colors"
              >
                <span>Đăng nhập</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href={registerHref}
                className="px-4 py-2.5 border border-[#111111] bg-[#F6F5F0] text-[#111111] text-xs font-mono uppercase tracking-wider hover:bg-[#111111] hover:text-[#F6F5F0] transition-colors"
              >
                Đăng ký
              </Link>
            </div>
          </div>
        </main>

        <footer className="border-t border-[#111111] py-3.5 text-center text-[10px] font-mono uppercase tracking-[0.16em] text-[#6E6D68]">
          © 2026 DEUTSCHLAND.NICHT.WEIT
        </footer>
      </div>
    );
  }

  return <>{children}</>;
}

export default function RequireAuth({ title, children }: Props) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F6F5F0] text-[#111111] flex items-center justify-center p-8">
          <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
        </div>
      }
    >
      <RequireAuthInner title={title}>{children}</RequireAuthInner>
    </Suspense>
  );
}

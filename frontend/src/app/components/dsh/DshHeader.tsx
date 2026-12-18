'use client';

import Link from 'next/link';
import { useCurrentUser } from '../../hooks/useAuth';

export default function DshHeader() {
  const { data: user } = useCurrentUser();

  return (
    <header className="sticky top-0 z-40 bg-[#F6F5F0]/95 backdrop-blur-xs border-b border-[#111111]">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between text-xs">
        <Link
          href="/"
          className="font-semibold tracking-[0.14em] uppercase hover:opacity-60 transition-opacity"
        >
          Deutschland.Nicht.Weit
        </Link>

        <nav className="flex items-center gap-4">
          <Link
            href="/dsh"
            className="text-[#111111] font-semibold uppercase tracking-wider border-b border-[#111111] pb-0.5"
          >
            DSH / TestDaF
          </Link>
          <Link
            href="/ctest"
            className="text-[#6E6D68] hover:text-[#111111] uppercase tracking-wider hidden sm:inline transition-colors"
          >
            C-Test
          </Link>
          <Link
            href="/studienkollegs"
            className="text-[#6E6D68] hover:text-[#111111] uppercase tracking-wider hidden md:inline transition-colors"
          >
            Tra cứu trường
          </Link>
          <Link
            href="/community"
            className="text-[#6E6D68] hover:text-[#111111] uppercase tracking-wider hidden md:inline transition-colors"
          >
            Hỏi đáp
          </Link>
          {user ? (
            <Link
              href="/account"
              className="text-[#111111] font-medium hover:opacity-60 uppercase tracking-wider"
            >
              {user.email.split('@')[0]}
            </Link>
          ) : (
            <Link
              href="/auth/login"
              className="px-2.5 py-1 border border-[#111111] bg-[#EFECE6] text-[#111111] hover:bg-[#111111] hover:text-[#F6F5F0] font-mono uppercase tracking-wider transition-colors"
            >
              Đăng nhập
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

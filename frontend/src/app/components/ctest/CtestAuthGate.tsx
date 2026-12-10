'use client';

import Link from 'next/link';
import { ArrowRight, Lock } from 'lucide-react';
import SiteFooter from '../SiteFooter';

export default function CtestAuthGate() {
  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#111111] flex flex-col justify-between">
      <div>
        <header className="border-b border-[#111111] px-4 sm:px-8 lg:px-12 py-4 flex items-center justify-between text-xs">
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

        <main className="max-w-xl mx-auto px-4 sm:px-8 py-20 sm:py-28">
          <div className="border border-[#111111] bg-[#EFECE6] p-8 sm:p-10 space-y-6">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[#6E6D68]">
              <Lock className="w-3.5 h-3.5 text-[#111111]" />
              <span>Dành cho thành viên</span>
            </div>

            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#111111]">
              Luyện thi C-Test
            </h1>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/auth/login"
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] text-[#F6F5F0] text-xs font-mono uppercase tracking-wider hover:bg-[#333333] transition-colors"
              >
                <span>Đăng nhập</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              <Link
                href="/auth/register"
                className="inline-flex items-center gap-2 px-5 py-3 border border-[#111111] bg-[#F6F5F0] text-[#111111] text-xs font-mono uppercase tracking-wider hover:bg-[#111111] hover:text-[#F6F5F0] transition-colors"
              >
                <span>Đăng ký</span>
              </Link>
            </div>
          </div>
        </main>
      </div>

      <SiteFooter />
    </div>
  );
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  Lock,
  MessageSquare,
  Search,
} from 'lucide-react';
import { useCurrentUser } from '../hooks/useAuth';
import { useAuthStore } from '../stores/useAuthStore';
import { buildAuthUrl } from '../lib/authRedirect';

interface FeatureItem {
  id: string;
  num: string;
  title: string;
  meta: string;
  summary: string;
  cta: string;
  href: string;
  image: string;
  alt: string;
  icon: typeof Search;
}

const FEATURES: FeatureItem[] = [
  {
    id: 'studienkollegs',
    num: '01',
    title: 'Tra cứu Studienkolleg',
    meta: 'Lịch thi · Hạn nộp · Khối T/M/W/G/S',
    summary: 'Tra cứu nhanh các trường dự bị đại học công lập tại Đức.',
    cta: 'Mở bảng tra cứu',
    href: '/studienkollegs',
    image:
      'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1400&q=85',
    alt: 'Khuôn viên đại học tại Đức',
    icon: Search,
  },
  {
    id: 'ctest',
    num: '02',
    title: 'Luyện C-Test',
    meta: 'Aufnahmetest · Chấm điểm tự động',
    summary: 'Làm đề mô phỏng theo trường và luyện tập theo chủ đề.',
    cta: 'Vào phòng C-Test',
    href: '/ctest',
    image:
      'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1400&q=85',
    alt: 'Luyện viết và làm bài thi tiếng Đức',
    icon: BookOpen,
  },
  {
    id: 'dsh',
    num: '03',
    title: 'Luyện DSH / TestDaF',
    meta: '18 chương · Lý thuyết · 67 bộ bài tập',
    summary: 'Học lý thuyết văn viết học thuật A2–C1 và thực hành ngay.',
    cta: 'Mở lộ trình DSH',
    href: '/dsh',
    image:
      'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=1400&q=85',
    alt: 'Thư viện học thuật tại Đức',
    icon: GraduationCap,
  },
  {
    id: 'community',
    num: '04',
    title: 'Hỏi đáp Cộng đồng',
    meta: 'APS · Hồ sơ · Kinh nghiệm thi',
    summary: 'Trao đổi trực tiếp cùng cộng đồng du học sinh Đức.',
    cta: 'Vào mục Hỏi đáp',
    href: '/community',
    image:
      'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1400&q=85',
    alt: 'Sinh viên trao đổi học tập',
    icon: MessageSquare,
  },
];

export default function LandingPageClient() {
  const [activeIndex, setActiveIndex] = useState(0);
  const { data: user } = useCurrentUser();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const loggedIn = Boolean(user || isAuthenticated);
  const activeFeature = FEATURES[activeIndex];
  const targetHref = loggedIn
    ? activeFeature.href
    : buildAuthUrl('/auth/login', activeFeature.href);

  return (
    <div className="min-h-screen lg:h-screen bg-[#F6F5F0] text-[#111111] flex flex-col justify-between lg:overflow-hidden">
      {/* Minimal Masthead */}
      <header className="border-b border-[#111111] bg-[#F6F5F0] shrink-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between text-xs">
          <Link
            href="/"
            className="font-semibold tracking-[0.14em] uppercase hover:opacity-60 transition-opacity"
          >
            Deutschland.Nicht.Weit
          </Link>

          <div className="flex items-center gap-3">
            {loggedIn ? (
              <Link
                href="/account"
                className="px-3 py-1.5 border border-[#111111] bg-[#EFECE6] text-[#111111] hover:bg-[#111111] hover:text-[#F6F5F0] font-mono uppercase tracking-wider transition-colors"
              >
                {user?.email?.split('@')[0] ?? 'Tài khoản'}
              </Link>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="text-[#111111] hover:opacity-60 font-mono uppercase tracking-wider px-2 py-1"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/auth/register"
                  className="px-3 py-1.5 bg-[#111111] text-[#F6F5F0] hover:bg-[#2B2B2B] font-mono uppercase tracking-wider transition-colors"
                >
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Single-Viewport Interactive App Shell */}
      <main className="flex-1 min-h-0 max-w-6xl w-full mx-auto px-4 sm:px-8 py-5 sm:py-8 flex items-center">
        <div className="w-full border border-[#111111] bg-[#F6F5F0] grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Minimal Brand + Interactive Feature Selector */}
          <div className="lg:col-span-5 lg:border-r border-[#111111] flex flex-col justify-between">
            <div className="p-5 sm:p-6 border-b border-[#111111]">
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#6E6D68] mb-2">
                Studienkolleg · C-Test · DSH / TestDaF
              </p>
              <h1 className="font-editorial text-3xl sm:text-4xl leading-[1.08] tracking-tight text-[#111111]">
                Nước Đức{' '}
                <span className="italic font-normal text-[#4A4944]">
                  không còn xa.
                </span>
              </h1>
            </div>

            <div className="divide-y divide-[#111111]" role="tablist" aria-label="Chức năng chính">
              {FEATURES.map((item, idx) => {
                const Icon = item.icon;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveIndex(idx)}
                    className={`w-full text-left px-5 sm:px-6 py-4 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#111111] text-[#F6F5F0]'
                        : 'bg-[#F6F5F0] text-[#111111] hover:bg-[#EFECE6]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`font-mono text-xs shrink-0 ${
                          isActive ? 'text-[#C8C5BC]' : 'text-[#6E6D68]'
                        }`}
                      >
                        {item.num}
                      </span>
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="font-medium text-sm sm:text-[15px] truncate">
                        {item.title}
                      </span>
                    </div>
                    <ArrowRight
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        isActive ? 'translate-x-0.5' : 'opacity-35'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Active Feature Illustration + Direct Action */}
          <div className="lg:col-span-7 flex flex-col justify-between bg-[#EFECE6] border-t lg:border-t-0 border-[#111111]">
            <div className="relative h-52 sm:h-64 lg:h-76 w-full border-b border-[#111111] overflow-hidden bg-[#111111]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={activeFeature.id}
                src={activeFeature.image}
                alt={activeFeature.alt}
                className="w-full h-full object-cover opacity-90 transition-opacity duration-300"
              />
              <div className="absolute top-3 left-3 px-2.5 py-1 bg-[#111111] text-[#F6F5F0] font-mono text-[10px] uppercase tracking-widest">
                {activeFeature.num} / 04
              </div>
              {!loggedIn && (
                <div className="absolute top-3 right-3 px-2.5 py-1 bg-[#F6F5F0]/95 border border-[#111111] text-[#111111] font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5">
                  <Lock className="w-3 h-3" />
                  <span>Cần đăng nhập</span>
                </div>
              )}
            </div>

            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#5A5955]">
                  {activeFeature.meta}
                </p>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#111111] leading-tight">
                  {activeFeature.title}
                </h2>
              </div>

              <Link
                href={targetHref}
                className="px-5 py-3 bg-[#111111] text-[#F6F5F0] hover:bg-[#2B2B2B] text-xs font-mono uppercase tracking-wider inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
              >
                {!loggedIn && <Lock className="w-3.5 h-3.5" />}
                <span>{activeFeature.cta}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#111111] bg-[#F6F5F0] shrink-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-11 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.16em] text-[#6E6D68]">
          <span>© 2026 DEUTSCHLAND.NICHT.WEIT</span>
          <span>Hà Nội · Berlin</span>
        </div>
      </footer>
    </div>
  );
}

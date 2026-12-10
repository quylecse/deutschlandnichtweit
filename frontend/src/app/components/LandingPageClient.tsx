'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  FileCheck2,
  GraduationCap,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { Studienkolleg } from '../types/studienkolleg';
import { formatValue } from '../lib/studienkollegs';
import { useTableFilterStore } from '../stores/useTableFilterStore';
import { useCurrentUser } from '../hooks/useAuth';
import { useAuthStore } from '../stores/useAuthStore';
import StudienkollegTable from './StudienkollegTable';
import CommunityTeaser from './community/CommunityTeaser';
import SiteFooter from './SiteFooter';

interface Props {
  schools: Studienkolleg[];
}

const KURSE_COMPASS = [
  {
    code: 'T-Kurs',
    short: 'T',
    name: 'Kỹ thuật & Tự nhiên',
    subjects: 'Tiếng Đức · Toán · Vật lý / Hóa học',
    majors: 'Công nghệ thông tin, Cơ khí, Điện tử, Xây dựng, Toán, Vật lý',
    city: 'TU München & KIT Karlsruhe',
    image:
      'https://images.unsplash.com/photo-1630959299280-874fe62c7d83?q=80&w=2767&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
  },
  {
    code: 'M-Kurs',
    short: 'M',
    name: 'Y khoa, Dược & Sinh học',
    subjects: 'Tiếng Đức · Sinh học · Hóa học / Vật lý / Toán',
    majors: 'Y đa khoa, Nha khoa, Dược học, Công nghệ sinh học, Tâm lý học',
    city: 'Charité Berlin & Uni Heidelberg',
    image:
      'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=1400&q=85',
  },
  {
    code: 'W-Kurs',
    short: 'W',
    name: 'Kinh tế & Quản trị',
    subjects: 'Tiếng Đức · Toán · Kinh tế / Tiếng Anh',
    majors: 'Quản trị kinh doanh (BWL), Kinh tế học (VWL), Tài chính, Logistics',
    city: 'Goethe-Universität Frankfurt',
    image:
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1400&q=85',
  },
  {
    code: 'G-Kurs',
    short: 'G',
    name: 'Nhân văn, Luật & Xã hội',
    subjects: 'Tiếng Đức · Lịch sử · Văn học / Xã hội',
    majors: 'Luật học, Báo chí, Truyền thông, Triết học, Lịch sử, Chính trị học',
    city: 'Humboldt-Universität zu Berlin',
    image:
      'https://images.unsplash.com/photo-1777583187888-af3ba93b3926?q=80&w=2670&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
  },
  {
    code: 'S-Kurs',
    short: 'S',
    name: 'Ngôn ngữ & Dịch thuật',
    subjects: 'Tiếng Đức · Ngoại ngữ hai · Ngữ văn',
    majors: 'Ngôn ngữ Anh/Pháp/Tây Ban Nha, Biên phiên dịch, Sư phạm ngoại ngữ',
    city: 'Universität Leipzig & Heidelberg',
    image:
      'https://images.unsplash.com/photo-1543269865-cbf427effbad?q=80&w=2670&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
  },
];

const ROADMAP_STEPS = [
  {
    step: '01',
    icon: FileCheck2,
    title: 'APS & Tiếng Đức B1/B2',
    detail: 'Thẩm định học thuật APS tại Việt Nam và hoàn thành chứng chỉ Goethe, Telc hoặc TestDaF.',
  },
  {
    step: '02',
    icon: BookOpen,
    title: 'Xin Zulassung dự thi',
    detail: 'Nộp hồ sơ qua Uni-Assist hoặc cổng riêng của trường trước hạn kỳ Hè (15.01) / kỳ Đông (15.07).',
  },
  {
    step: '03',
    icon: CalendarCheck,
    title: 'Thi Aufnahmetest tại Đức',
    detail: 'Làm bài thi trực tiếp gồm tiếng Đức (C-Test) và môn chuyên ngành tương ứng với khối đã chọn.',
  },
  {
    step: '04',
    icon: GraduationCap,
    title: '2 học kỳ & Kỳ thi FSP',
    detail: 'Hoàn thành chương trình dự bị 1 năm và thi Feststellungsprüfung (FSP) để vào đại học.',
  },
];

export default function LandingPageClient({ schools }: Props) {
  const [activeKursIdx, setActiveKursIdx] = useState(0);
  const setSelectedCourse = useTableFilterStore((state) => state.setSelectedCourse);
  const { data: user } = useCurrentUser();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [times, setTimes] = useState<{ vn: string; de: string }>({
    vn: '--:--',
    de: '--:--',
  });

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const vn = now.toLocaleTimeString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
      });
      const de = now.toLocaleTimeString('vi-VN', {
        timeZone: 'Europe/Berlin',
        hour: '2-digit',
        minute: '2-digit',
      });
      setTimes({ vn, de });
    };
    updateClock();
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, []);

  const currentKurs = KURSE_COMPASS[activeKursIdx];

  const handleFilterByKurs = (kursCode: string) => {
    setSelectedCourse(kursCode);
    const el = document.getElementById('bangtracuu');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#111111]">
      {/* Minimalist Masthead */}
      <header className="sticky top-0 z-40 bg-[#F6F5F0]/95 backdrop-blur-xs border-b border-[#111111]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 h-13 sm:h-14 flex items-center justify-between text-xs">
          <a href="#" className="font-semibold tracking-[0.12em] uppercase truncate max-w-[200px] sm:max-w-none">
            Deutschland.Nicht.Weit
          </a>

          <span className="hidden md:inline-block text-[#6E6D68]">
            Hà Nội {times.vn} · Berlin {times.de}
          </span>

          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/ctest"
              rel="nofollow"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] sm:text-[11px] font-mono uppercase tracking-wider border border-[#111111] bg-[#EFECE6] text-[#111111] hover:bg-[#111111] hover:text-[#F6F5F0] transition-all"
            >
              <BookOpen className="w-3 h-3" />
              <span>Luyện C-Test</span>
            </Link>

            <Link
              href="/community"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] sm:text-[11px] font-mono uppercase tracking-wider border border-[#111111] bg-[#111111] text-[#F6F5F0] hover:bg-transparent hover:text-[#111111] transition-all group"
            >
              <MessageSquare className="w-3 h-3 text-[#F6F5F0] group-hover:text-[#111111]" />
              <span>Hỏi đáp</span>
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
              </span>
            </Link>

            {isAuthenticated || user ? (
              <Link
                href="/account"
                className="text-[#111111] font-medium hover:opacity-60 transition-opacity uppercase tracking-wider text-[11px] sm:text-xs"
              >
                Tài khoản ({user?.email?.split('@')[0]})
              </Link>
            ) : (
              <Link
                href="/auth/login"
                className="text-[#111111] hover:opacity-60 transition-opacity uppercase tracking-wider text-[11px] sm:text-xs"
              >
                Đăng nhập
              </Link>
            )}

            <Link
              href="/studienkollegs"
              className="inline-flex items-center gap-1.5 text-[#111111] hover:opacity-60 transition-opacity uppercase tracking-wider text-[11px] sm:text-xs border-l border-[#D6D4CC] pl-4"
              title="Mở bảng tra cứu toàn màn hình"
            >
              <span className="hidden sm:inline">Bảng toàn màn</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* HERO + INTERACTIVE COURSE COMPASS */}
      <section className="max-w-[1440px] mx-auto border-b border-[#111111]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Statement + Interactive Compass */}
          <div className="lg:col-span-7 px-4 sm:px-8 lg:px-12 py-8 sm:py-12 lg:py-16 flex flex-col justify-between lg:border-r border-[#111111]">
            <div>
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-[#6E6D68] pb-4 sm:pb-5 border-b border-[#D6D4CC] mb-6 sm:mb-8 animate-reveal">
                <span>Studienkolleg · 2026/2027</span>
                <span>{schools.length} TRƯỜNG</span>
              </div>

              <h1 className="font-editorial text-3xl sm:text-5xl lg:text-7xl xl:text-[5.5rem] leading-[1.05] sm:leading-[1.02] tracking-tight text-[#111111] animate-reveal-delay-1">
                <span className="block">Nước Đức</span>
                <span className="block italic font-normal text-[#4A4944] mt-0.5 sm:mt-1">
                  không còn xa.
                </span>
              </h1>

              <p className="mt-4 sm:mt-6 text-sm sm:text-base lg:text-[17px] text-[#3D3C38] max-w-xl leading-relaxed animate-reveal-delay-2">
                Tra cứu lịch thi Aufnahmetest, cổng nộp hồ sơ, lệ phí và đề mẫu từ các trường Dự bị Đại học công lập trên toàn nước Đức.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3 animate-reveal-delay-2">
                <Link
                  href="/ctest"
                  rel="nofollow"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] text-[#F6F5F0] text-xs font-mono uppercase tracking-wider hover:bg-[#2B2B2B] transition-colors"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Luyện thi C-Test</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>

                {!isAuthenticated && !user && (
                  <Link
                    href="/auth/register"
                    className="inline-flex items-center gap-2 px-5 py-3 border border-[#111111] bg-[#F6F5F0] text-[#111111] text-xs font-mono uppercase tracking-wider hover:bg-[#EFECE6] transition-colors"
                  >
                    <span>Đăng ký thành viên</span>
                  </Link>
                )}
              </div>
            </div>

            {/* Interactive Course Compass inside Hero */}
            <div className="mt-8 sm:mt-12 pt-6 sm:pt-8 border-t border-[#111111] animate-reveal-delay-3">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] uppercase tracking-[0.15em] text-[#6E6D68] mb-2 sm:mb-3">
                <span>La bàn chọn khối dự bị</span>
                <span>0{activeKursIdx + 1} / 05</span>
              </div>

              {/* 5 Tactile Kurs Buttons */}
              <div className="grid grid-cols-5 border border-[#111111] divide-x divide-[#111111] bg-[#F6F5F0]">
                {KURSE_COMPASS.map((item, idx) => {
                  const active = idx === activeKursIdx;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onMouseEnter={() => setActiveKursIdx(idx)}
                      onClick={() => setActiveKursIdx(idx)}
                      className={`py-2.5 sm:py-3 px-1 sm:px-2 text-center sm:text-left transition-colors cursor-pointer ${active
                        ? 'bg-[#111111] text-[#F6F5F0]'
                        : 'hover:bg-[#EAE7DF] text-[#111111]'
                        }`}
                    >
                      <span className="font-editorial text-xl sm:text-3xl block leading-none">
                        {item.short}
                      </span>
                      <span
                        className={`text-[9px] sm:text-[10px] uppercase tracking-wider mt-1 block truncate ${active ? 'text-[#C8C5BC]' : 'text-[#6E6D68]'
                          }`}
                      >
                        {item.code}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Kurs Blueprint Details */}
              <div className="border-x border-b border-[#111111] bg-[#EFECE6] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
                <div className="space-y-1.5 sm:space-y-2">
                  <h2 className="font-editorial text-xl sm:text-2xl text-[#111111]">
                    {currentKurs.code} — {currentKurs.name}
                  </h2>
                  <p className="text-xs text-[#5A5955] leading-relaxed">
                    <strong className="text-[#111111] font-medium">Môn thi:</strong>{' '}
                    {currentKurs.subjects}
                  </p>
                  <p className="text-xs text-[#5A5955] leading-relaxed">
                    <strong className="text-[#111111] font-medium">Ngành đại học:</strong>{' '}
                    {currentKurs.majors}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleFilterByKurs(currentKurs.code)}
                  className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 bg-[#111111] text-[#F6F5F0] px-4 py-2 sm:py-2.5 text-xs uppercase tracking-wider hover:opacity-85 transition-opacity cursor-pointer"
                >
                  <span>Lọc {currentKurs.code}</span>
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Dynamic Visual Frame (Collapsible/compact on mobile) */}
          <div className="hidden sm:flex lg:col-span-5 flex-col justify-between bg-[#EFECE6] p-4 sm:p-8 border-t lg:border-t-0 border-[#111111]">
            <div className="flex items-center justify-between text-xs text-[#5A5955] mb-3">
              <span className="uppercase tracking-wider">{currentKurs.code}</span>
              <span>{currentKurs.city}</span>
            </div>

            <div className="relative aspect-[4/5] w-full overflow-hidden border border-[#111111] bg-[#111111]">
              {KURSE_COMPASS.map((item, index) => (
                <img
                  key={item.code}
                  src={item.image}
                  alt={item.name}
                  className={`absolute inset-0 w-full h-full object-cover grayscale contrast-110 transition-all duration-700 ease-out ${index === activeKursIdx
                    ? 'opacity-95 scale-100'
                    : 'opacity-0 scale-105 pointer-events-none'
                    }`}
                />
              ))}
              <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/80 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-[#F6F5F0] flex items-end justify-between gap-4">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.18em] text-[#C8C5BC] block mb-1">
                    Định hướng chuyên ngành
                  </span>
                  <p className="font-editorial text-2xl leading-snug">{currentKurs.name}</p>
                </div>
                <span className="font-editorial text-4xl italic opacity-80">
                  {currentKurs.short}
                </span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#D6D4CC] flex items-center justify-between text-xs text-[#5A5955]">
              <span>2 kỳ tuyển sinh mỗi năm (Kỳ Hè & Kỳ Đông)</span>
              <a
                href="#bangtracuu"
                className="text-[#111111] underline underline-offset-4 hover:opacity-60"
              >
                Xem toàn bộ trường ↓
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* LIVE TICKER */}
      <div className="border-b border-[#111111] bg-[#EFECE6] overflow-hidden py-2 sm:py-3">
        <div className="animate-marquee text-[11px] sm:text-xs uppercase tracking-[0.1em] text-[#111111]">
          {[...schools, ...schools].slice(0, 24).map((s, idx) => {
            const dateStr = formatValue(s.entrance_exam_info?.exam_date_raw, 'Đang cập nhật');
            return (
              <Link
                key={`${s.id}-${idx}`}
                href={`/studienkollegs/${s.slug || s.id}`}
                className="inline-flex items-center gap-2.5 px-6 sm:px-8 border-r border-[#C8C5BC] hover:opacity-60 transition-opacity whitespace-nowrap"
              >
                <span className="text-[#6E6D68]">{s.city}</span>
                <span className="font-semibold">{s.name}</span>
                <span className="text-[#5A5955]">[{dateStr.slice(0, 25)}]</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* CONCISE 4-STEP ROADMAP STRIP */}
      <section className="max-w-[1440px] mx-auto border-b border-[#111111]">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#111111]">
          {ROADMAP_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="p-5 sm:p-6 lg:p-8 bg-[#F6F5F0] hover:bg-[#EFECE6] transition-colors flex flex-col justify-between group"
              >
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <span className="font-editorial text-2xl sm:text-3xl text-[#111111]">{item.step}.</span>
                  <div className="w-8 h-8 rounded-full border border-[#111111]/30 flex items-center justify-center bg-[#F6F5F0] group-hover:bg-[#111111] group-hover:text-[#F6F5F0] transition-colors">
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div>
                  <h3 className="font-editorial text-lg sm:text-xl lg:text-2xl text-[#111111] mb-1.5 sm:mb-2">{item.title}</h3>
                  <p className="text-xs text-[#5A5955] leading-relaxed">{item.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* COMMUNITY TEASER SECTION */}
      <CommunityTeaser />

      {/* DIRECTORY TABLE */}
      <section
        id="bangtracuu"
        className="max-w-[1440px] mx-auto px-3 sm:px-8 lg:px-12 py-8 sm:py-14 lg:py-20"
      >
        <StudienkollegTable
          schools={schools}
          showHeader={true}
        />
      </section>

      {/* Floating Community Pill (Accessible while browsing schools) */}
      <aside className="fixed bottom-5 right-5 z-40">
        <Link
          href="/community"
          className="flex items-center gap-2 px-3.5 py-2.5 bg-[#111111] text-[#F6F5F0] border border-[#F6F5F0]/30 shadow-xl hover:bg-[#2A2926] hover:scale-105 transition-all text-xs font-mono uppercase tracking-wider group cursor-pointer"
          title="Mở diễn đàn Hỏi đáp & Thảo luận du học"
        >
          <div className="relative flex items-center justify-center">
            <MessageSquare className="w-4 h-4 text-[#F6F5F0]" />
            <span className="absolute -top-1 -right-1 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
          </div>
          <span className="font-medium hidden sm:inline">Hỏi đáp cộng đồng</span>
        </Link>
      </aside>

      {/* FOOTER */}
      <SiteFooter />
    </div>
  );
}

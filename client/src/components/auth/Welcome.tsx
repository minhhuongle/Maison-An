import { useLocale } from '../../config/language';
import { ArrowRight, Crown } from 'lucide-react';
import { hospitalityMedia } from '../../data/hospitalityMedia';
import { HospitalityPhoto } from '../media/HospitalityPhoto';

export function Welcome({ navigate }: { navigate: (path: string) => void }) {
  const { t } = useLocale();
  const [beforeBrand, afterBrand] = t("Xin chào bạn, chào mừng đến với Aurelia Grand Saigon", "Welcome to Aurelia Grand Saigon").split("Aurelia Grand Saigon");
  return <main className="min-h-dvh bg-maisonan-canvas text-[#111B33]">
    <div className="mx-auto flex min-h-dvh max-w-[1440px] flex-col px-5 py-6 sm:px-10 lg:px-14">
      <header className="flex items-center gap-3 text-[#805d15]">
        <span className="grid size-10 place-items-center rounded-xl border border-maisonan-line bg-white"><Crown size={20} /></span>
        <span className="text-lg font-extrabold tracking-[0.24em]">Aurelia Grand Saigon</span>
      </header>
      <section className="grid flex-1 items-center gap-8 py-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-12">
        <div>
          <h1 className="max-w-[19ch] text-[clamp(2.25rem,5vw,4.5rem)] font-extrabold leading-[1.12] tracking-tight">
            {beforeBrand}<span className="text-[#97701E]">Aurelia Grand Saigon</span>{afterBrand}
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-600 sm:text-base">{t('Nền tảng điều hành khách sạn và resort giúp đội ngũ theo dõi hiệu suất, phối hợp tác nghiệp và quản lý nhiều cơ sở trong cùng một không gian.', 'A hotel and resort operations platform for tracking performance, coordinating teams and managing multiple properties in one workspace.')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="/register" onClick={(event) => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { event.preventDefault(); navigate('/register'); } }}
              className="flex min-h-12 items-center gap-2 rounded-lg bg-[#B8860B] px-4 py-2 text-xl font-bold text-white shadow-[0_8px_30px_rgba(184,134,11,0.22)] hover:bg-[#986D0C]">
              {t('Đăng ký / Bắt đầu mới', 'Register / Get started')} <ArrowRight size={18} />
            </a>
            <a href="/login" onClick={(event) => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { event.preventDefault(); navigate('/login'); } }}
              className="flex min-h-12 items-center rounded-lg border border-[#C9AE76] bg-white/50 px-4 py-2 text-sm font-bold hover:bg-white">
              {t('Bạn đã có tài khoản? Đăng nhập', 'Already have an account? Sign in')}
            </a>
          </div>
        </div>
        <div className="relative">
          <div aria-hidden="true" className="pointer-events-none absolute -inset-3 rounded-[2rem] border border-[#DFC896] sm:-inset-4" />
          <div className="relative isolate overflow-hidden rounded-[1.5rem] border border-maisonan-line bg-[#111B33] shadow-[0_20px_55px_rgba(85,57,15,0.16)]">
            <HospitalityPhoto image={hospitalityMedia.roomTypes.executiveKing.image} eager className="h-[clamp(15rem,55vw,35rem)] w-full" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#2B1E10]/35 via-transparent to-[#FFDE9A]/20" />
          </div>
        </div>
      </section>
    </div>
  </main>;
}


import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Language, translate } from '../../config/language';
import { UserPersona } from '../../types/maisonan';

interface Placement {
  highlight?: { top: number; left: number; width: number; height: number };
  card: { top: number; left: number; width: number };
}
const inset = 12;
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(min, value), Math.max(min, max));

export function ProductTour({ onFinish, language, identity, canUseOperations }: {
  onFinish: () => Promise<void>; language: Language; identity: UserPersona['scopeLevel']; canUseOperations: boolean;
}) {
  const t = translate(language);
  const steps = useMemo(() => {
    const t = translate(language);
    const context = {
      GROUP: t('Đổi thương hiệu hoặc cơ sở để xem dữ liệu trong phạm vi đã chọn.', 'Switch brands or properties to see data in that scope.'),
      BRAND: t('Chọn một cơ sở trực thuộc thương hiệu của bạn.', 'Choose a property within your brand.'),
      PROPERTY: t('Hai bộ lọc hiển thị thương hiệu và cơ sở được giao cho bạn.', 'The filters show your assigned brand and property.'),
    };
    return [
      { title: t('Bộ lọc ngữ cảnh', 'Context filters'), description: context[identity], selector: '.topbar-filters' },
      { title: t('Chỉ số điều hành', 'Operating metrics'), description: t('Theo dõi tỷ lệ lấp đầy, doanh thu, ADR và RevPAR của phạm vi đang chọn.', 'Track occupancy, revenue, ADR and RevPAR for the selected scope.'), selector: '[data-tour="kpi"]' },
      { title: t('Thanh nghiệp vụ', 'Operations sidebar'), description: canUseOperations
          ? t('Mở Đặt phòng, Lễ tân, Buồng phòng và Khách hàng theo quyền được cấp.', 'Open Reservations, Front Desk, Housekeeping and Guests based on your role.')
          : t('Mở các trang Tài chính, Báo cáo và Kiểm toán theo quyền được cấp.', 'Open Finance, Reports and Audit based on your role.'), selector: '.maisonan-sidebar' },
      { title: t('Trợ lý Lumi', 'Lumi Assistant'), description: t('Bấm Hỏi Lumi để tra cứu số liệu hoặc nhận hỗ trợ theo trang đang xem.', 'Choose Ask Lumi for metrics or assistance with the current page.'), selector: '.maisonan-lumi-button' },
    ];
  }, [language, identity, canUseOperations]);
  const [index, setIndex] = useState(0);
  const [placement, setPlacement] = useState<Placement>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const step = steps[index];

  useLayoutEffect(() => {
    const target = document.querySelector<HTMLElement>(step.selector);
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    const measure = () => {
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const width = Math.min(350, viewportWidth - inset * 2);
      const height = panel.current?.offsetHeight ?? 200;
      const rect = target?.getBoundingClientRect();
      if (!rect?.width || !rect.height) {
        setPlacement({ card: { top: Math.round((viewportHeight - height) / 2), left: Math.round((viewportWidth - width) / 2), width } });
        return;
      }
      const left = clamp(rect.left - 4, 0, viewportWidth);
      const top = clamp(rect.top - 4, 0, viewportHeight);
      const right = clamp(rect.right + 4, 0, viewportWidth);
      const bottom = clamp(rect.bottom + 4, 0, viewportHeight);
      let cardLeft = clamp(left, inset, viewportWidth - width - inset);
      let cardTop = bottom + inset;
      if (cardTop + height > viewportHeight - inset) {
        if (top >= height + inset * 2) cardTop = top - height - inset;
        else if (right + width + inset * 2 <= viewportWidth) { cardLeft = right + inset; cardTop = top + inset; }
        else if (left >= width + inset * 2) { cardLeft = left - width - inset; cardTop = top + inset; }
        else cardTop = viewportHeight - height - inset;
      }
      setPlacement({
        highlight: { left, top, width: right - left, height: bottom - top },
        card: { top: clamp(cardTop, inset, viewportHeight - height - inset), left: cardLeft, width },
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (target) observer.observe(target);
    if (panel.current) observer.observe(panel.current);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    window.visualViewport?.addEventListener('resize', measure);
    nextButton.current?.focus({ preventScroll: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      window.visualViewport?.removeEventListener('resize', measure);
    };
  }, [step]);

  async function finish() {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await onFinish(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return <div className="fixed inset-0 z-[80] overflow-hidden">
    {placement?.highlight ? <div aria-hidden="true" className="pointer-events-none absolute rounded-xl border-2 border-[#E6C27A]"
      style={{ ...placement.highlight, boxShadow: '0 0 0 150vmax rgb(17 27 51 / 0.57), 0 0 24px rgb(230 194 122 / 0.65)' }} />
      : <div aria-hidden="true" className="absolute inset-0 bg-[#111B33]/55" />}
    <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="tour-title" className="maisonan-surface absolute max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-4 text-[#111B33]"
      style={{ ...(placement?.card ?? { top: inset, left: inset, width: 'min(350px, calc(100vw - 24px))' }), backgroundColor: '#FFFFFF' }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') { event.preventDefault(); void finish(); }
        if (event.key === 'Tab') {
          const buttons = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
          const first = buttons[0], last = buttons.at(-1);
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
          if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }
      }}>
      <div className="mb-1 text-xs font-bold text-[#805d15]">{t('Bước', 'Step')} {index + 1} / {steps.length}</div>
      <h2 id="tour-title" className="font-extrabold">{step.title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{step.description}</p>
      {error && <p role="alert" className="mt-2 text-xs text-rose-800">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button type="button" disabled={busy} className="px-2 py-1.5 text-xs font-semibold text-slate-600 underline" onClick={() => void finish()}>{t('Bỏ qua', 'Skip')}</button>
        <div className="flex gap-2">
          {index > 0 && <button type="button" disabled={busy} className="rounded-lg border border-maisonan-line px-2 py-1.5 text-xs" onClick={() => setIndex(index - 1)}>{t('Quay lại', 'Back')}</button>}
          <button type="button" ref={nextButton} disabled={busy} className="rounded-lg bg-[#111B33] px-3 py-1.5 text-xs font-bold text-white"
            onClick={() => index === steps.length - 1 ? void finish() : setIndex(index + 1)}>{index === steps.length - 1 ? t('Hoàn tất', 'Finish') : t('Tiếp theo', 'Next')}</button>
        </div>
      </div>
    </div>
  </div>;
}


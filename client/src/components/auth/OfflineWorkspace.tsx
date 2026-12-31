import { useState } from 'react';
import { createOperations, fmt, metrics } from '../../pages/hotel-tour/management/simulation/operations';
import { identity } from '../../config/identity';

// An isolated what-if calculator. Never construct an AuthenticatedUser or call the PMS.
export default function OfflineWorkspace({ exit }: { exit: () => void }) {
  const [model, change] = useState(createOperations);
  const stats = metrics(model, 1);
  const price = (n: number | null) => n === null ? '—' : fmt(Math.round(n * 1_000_000)) + ' ₫';
  return <main className="min-h-dvh bg-[#FAF6F0] text-[#0F172A]">
    <header className="flex items-center justify-between gap-4 bg-[#111B33] p-6 text-white">
      <strong className="text-xl text-[#E6C27A]">{identity.product}</strong>
      <button onClick={exit}>Thoát Demo</button>
    </header>
    <section className="mx-auto max-w-5xl space-y-6 p-6 sm:py-14">
      <div className="text-sm font-bold text-[#87610d]">DEMO NGOẠI TUYẾN</div>
      <h1 className="text-3xl font-bold">Hiệu suất phòng trong ngày</h1>
      <p>Thử thay đổi số phòng có khách để xem doanh thu dự kiến. Dữ liệu minh họa chỉ tồn tại trong phiên này.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries({'Công suất':fmt(stats.occupancy)+'%','Doanh thu phòng':price(stats.revenue),
          'Giá bình quân':price(stats.adr),'RevPAR':price(stats.revpar)}).map(([key,value]) =>
          <article className="maisonan-surface p-5" key={key}>{key}<strong className="mt-3 block text-xl">{value}</strong></article>)}
      </div>
      <label className="maisonan-surface block p-6">Phòng có khách · {model.sold} / {model.rooms}
        <input className="mt-4 w-full accent-[#B8860B]" type="range" min={0} max={model.rooms} value={model.sold}
          onChange={e=>change({...model,sold:e.target.valueAsNumber})} />
      </label>
      <a className="inline-block font-bold underline" href="/#trai-nghiem-3d">Tham quan sa bàn 3D</a>
    </section>
  </main>;
}

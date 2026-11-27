"use client";

import { useEffect } from "react";
import Link from "next/link";
import { nutNho } from "@/lib/ui";

// Thông báo sau khi một hồ sơ được chuyển sang mục khác (kèm nút Hoàn tác nếu có). Tự tắt sau 15 giây.
export type ThongBao = {
  noiDung: string;
  // Liên kết sang mục chứa hồ sơ (khiBam chạy ngay khi bấm, trước khi chuyển trang)
  lienKet?: { href: string; chu: string; khiBam?: () => void };
  // Nút làm một việc ngay trên trang này (ví dụ "Xem ngày đó")
  hanhDong?: { chu: string; chay: () => void };
  hoanTac?: () => Promise<void>;
};

export default function ThongBaoChuyen({
  tb,
  dat,
}: {
  tb: ThongBao | null;
  dat: (t: ThongBao | null) => void;
}) {
  useEffect(() => {
    if (!tb) return;
    const t = setTimeout(() => dat(null), 15000);
    return () => clearTimeout(t);
  }, [tb, dat]);

  if (!tb) return null;
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900">
      <span className="font-medium">{tb.noiDung}</span>
      {tb.hoanTac && (
        <button className={nutNho} onClick={() => tb.hoanTac?.()}>
          Hoàn tác
        </button>
      )}
      {tb.hanhDong && (
        <button className="text-green-800 underline" onClick={tb.hanhDong.chay}>
          {tb.hanhDong.chu}
        </button>
      )}
      {tb.lienKet && (
        <Link
          className="text-green-800 underline"
          href={tb.lienKet.href}
          onClick={() => tb.lienKet?.khiBam?.()}
        >
          {tb.lienKet.chu} →
        </Link>
      )}
      <button
        className="ml-auto text-lg leading-none text-green-800"
        aria-label="Đóng thông báo"
        onClick={() => dat(null)}
      >
        ×
      </button>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// Chiều cao tối đa mặc định của một dòng ứng viên (px) trên màn hình dạng bảng (từ 1280px trở lên).
// Bằng 1/2 so với bản trước (176px). Nội dung dài hơn sẽ bị ẩn bớt và hiện nút "Xem thêm".
// Nếu đổi số này thì cũng phải đổi "xl:max-h-[88px]" ở dưới cho khớp.
const CAO_TOI_DA = 88;

export default function HangCoGian({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [mo, setMo] = useState(false);
  const [tran, setTran] = useState(false);

  const do_ = () => {
    const el = ref.current;
    if (!el) return;
    const t = el.scrollHeight > CAO_TOI_DA + 1;
    setTran((p) => (p === t ? p : t));
    if (!t) setMo(false);
  };

  // đo lại sau mỗi lần vẽ (khi dữ liệu thay đổi)
  useEffect(() => {
    do_();
  });

  // đo lại khi đổi kích thước cửa sổ (chữ xuống dòng khác đi)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => do_());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="relative rounded-xl bg-white shadow xl:rounded-lg">
      <div
        ref={ref}
        className={className + (mo ? "" : " xl:max-h-[88px] xl:overflow-hidden")}
      >
        {children}
      </div>

      {tran && !mo && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-7 items-end justify-center rounded-b-lg pb-0.5 xl:flex"
          style={{ background: "linear-gradient(to top, #ffffff 45%, rgba(255,255,255,0))" }}
        >
          <button
            type="button"
            onClick={() => setMo(true)}
            className="pointer-events-auto rounded-full border border-gray-300 bg-white px-2.5 text-[11px] leading-4 font-medium text-green-800 shadow-sm hover:bg-green-50"
          >
            Xem thêm ▾
          </button>
        </div>
      )}

      {tran && mo && (
        <div className="hidden justify-center pb-1.5 xl:flex">
          <button
            type="button"
            onClick={() => setMo(false)}
            className="rounded-full border border-gray-300 bg-white px-2.5 text-[11px] leading-4 font-medium text-green-800 shadow-sm hover:bg-green-50"
          >
            Thu gọn ▴
          </button>
        </div>
      )}
    </div>
  );
}

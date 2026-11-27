"use client";

import { useEffect, useRef, useState } from "react";
import { o, oLoi } from "@/lib/ui";

// Ô chọn ngày luôn hiện dạng ngày/tháng/năm (dd/mm/yyyy), không phụ thuộc ngôn ngữ của trình duyệt.
// Có thể gõ số (tự thêm dấu "/") hoặc bấm biểu tượng lịch để chọn.
// Giá trị vào/ra của ô là chuỗi yyyy-mm-dd (hoặc "" nếu để trống) nên các nơi dùng không phải đổi gì khác.

const p2 = (n: number) => String(n).padStart(2, "0");

// "2026-03-15" -> "15/03/2026" (rỗng nếu không đúng dạng)
export function isoRaChu(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

// "15/03/2026" -> "2026-03-15"; rỗng nếu chưa gõ đủ hoặc ngày không có thật trong lịch (ví dụ 31/02)
export function chuRaIso(chu: string): string {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(chu.trim());
  if (!m) return "";
  const ngay = parseInt(m[1], 10);
  const thang = parseInt(m[2], 10);
  const nam = parseInt(m[3], 10);
  if (nam < 1900 || nam > 2200 || thang < 1 || thang > 12 || ngay < 1) return "";
  if (ngay > new Date(nam, thang, 0).getDate()) return "";
  return `${nam}-${p2(thang)}-${p2(ngay)}`;
}

const DANG_DUNG = /^\d{0,2}(\/\d{0,2}(\/\d{0,4})?)?$/;

const THONG_BAO_SAI = "Ngày chưa đúng. Hãy nhập theo dạng ngày/tháng/năm, ví dụ 15/03/2026.";

// Tự thêm dấu "/" khi người dùng gõ: 15032026 -> 15/03/2026, gõ "1/" -> "01/"
export function dinhDangKhiGo(raw: string, dangXoa: boolean): string {
  // dán dạng năm trước (2026-03-15 hoặc 2026/03/15)
  const iso = /^\s*(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\s*$/.exec(raw);
  if (iso) return `${p2(parseInt(iso[3], 10))}/${p2(parseInt(iso[2], 10))}/${iso[1]}`;

  const phan: string[] = [""]; // [ngày, tháng, năm]
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const vt = phan.length - 1;
    const toiDa = vt < 2 ? 2 : 4;
    if (ch >= "0" && ch <= "9") {
      if (phan[vt].length < toiDa) phan[vt] += ch;
      else if (vt < 2) phan.push(ch); // đủ 2 số thì tự sang phần kế tiếp
      // phần năm đã đủ 4 số: bỏ số thừa
    } else if (ch === "/" || ch === "-" || ch === "." || ch === " ") {
      if (phan[vt] !== "" && vt < 2) {
        if (i === raw.length - 1 && phan[vt].length === 1) phan[vt] = "0" + phan[vt];
        phan.push("");
      }
    }
    // ký tự khác: bỏ
  }
  const vt = phan.length - 1;
  if (!dangXoa && vt < 2 && phan[vt].length === 2) phan.push(""); // gõ đủ 2 số thì hiện luôn dấu "/"
  return phan.join("/");
}

export default function OChonNgay({
  value,
  onChange,
  className,
  ariaLabel,
  required,
}: {
  value: string; // yyyy-mm-dd hoặc ""
  onChange: (iso: string) => void; // yyyy-mm-dd, hoặc "" nếu để trống / chưa gõ đủ
  className?: string;
  ariaLabel?: string;
  required?: boolean;
}) {
  const [chu, setChu] = useState(isoRaChu(value));
  const [truoc, setTruoc] = useState(value);
  const [daRoi, setDaRoi] = useState(false);
  const oRef = useRef<HTMLInputElement>(null);
  const lichRef = useRef<HTMLInputElement>(null);

  // Giá trị bị đổi từ bên ngoài (ví dụ bấm "Xóa bộ lọc") thì cập nhật lại chữ đang hiện
  if (value !== truoc) {
    setTruoc(value);
    if (chuRaIso(chu) !== value) setChu(isoRaChu(value));
  }

  const hopLe = chu === "" || chuRaIso(chu) !== "";

  // Báo cho trình duyệt biết ô đang sai để form không cho lưu khi ngày chưa đúng
  useEffect(() => {
    oRef.current?.setCustomValidity(hopLe ? "" : THONG_BAO_SAI);
  }, [hopLe]);

  function khiGo(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    const oCuoi = (e.target.selectionStart ?? raw.length) >= raw.length;
    let kq: string;
    if (!oCuoi) {
      // sửa ở giữa chuỗi: chỉ nhận nếu vẫn đúng dạng, tránh làm hỏng ngày đang gõ
      if (!DANG_DUNG.test(raw)) return;
      kq = raw;
    } else {
      kq = dinhDangKhiGo(raw, raw.length < chu.length);
    }
    setChu(kq);
    const iso = chuRaIso(kq);
    if (iso !== value) onChange(iso);
  }

  function khiChonLich(e: React.ChangeEvent<HTMLInputElement>) {
    const iso = e.target.value;
    setChu(isoRaChu(iso));
    if (iso !== value) onChange(iso);
  }

  function moLich() {
    const el = lichRef.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus(); // trình duyệt cũ không có showPicker
    }
  }

  const baoSai = !hopLe && daRoi;
  const kieu = baoSai ? oLoi : className ?? o;

  return (
    <div>
      <div className="relative">
        <input
          ref={oRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={10}
          placeholder="dd/mm/yyyy"
          aria-label={ariaLabel}
          aria-invalid={baoSai || undefined}
          required={required}
          value={chu}
          onChange={khiGo}
          onFocus={() => setDaRoi(false)}
          onBlur={() => setDaRoi(true)}
          className={kieu + " pr-10"}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={moLich}
          aria-label="Chọn ngày từ lịch"
          title="Chọn từ lịch"
          className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-lg text-gray-500 hover:text-green-700"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        </button>
        {/* Ô lịch của trình duyệt, ẩn đi, chỉ dùng để hiện bảng chọn ngày */}
        <input
          ref={lichRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          value={chuRaIso(chu)}
          onChange={khiChonLich}
          className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0"
        />
      </div>
      {baoSai && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          Ngày chưa đúng, ví dụ: 15/03/2026
        </p>
      )}
    </div>
  );
}

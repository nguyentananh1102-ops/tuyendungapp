"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { thongBaoLoi, type UngVien } from "@/lib/kieu";
import { nutChinh, nutPhu } from "@/lib/ui";
import { ghepKetQua, type KetQuaCV, type TruongCV } from "@/lib/phanTichCV";
import Modal from "./Modal";
import DocCV from "./DocCV";
import TruongUV, { formTuUV, payloadTuForm, type FormUV } from "./TruongUV";

// Cửa sổ thêm / sửa ứng viên.
// Không có ô "Kết quả phỏng vấn": kết quả nhập ở mục "Lịch phỏng vấn ứng viên" (hồ sơ tự chuyển mục theo kết quả),
// còn khi sửa hồ sơ ở đây thì kết quả đang có của hồ sơ được giữ nguyên.
export default function FormUngVien({
  uv,
  dong,
  xong,
}: {
  uv: UngVien | null;
  dong: () => void;
  xong: () => void;
}) {
  const [f, setF] = useState<FormUV>(formTuUV(uv));
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);
  // Các ô vừa được "Đọc CV" tự điền (tô vàng). Người dùng sửa ô nào thì ô đó hết tô vàng.
  const [daDien, setDaDien] = useState<ReadonlySet<string>>(new Set());

  // Luôn giữ bản mới nhất của form để kết quả đọc CV (đến sau vài giây) ghép đúng vào những gì đang có
  const moi = useRef<{ f: FormUV; daDien: ReadonlySet<string> }>({ f, daDien });
  useEffect(() => {
    moi.current = { f, daDien };
  }, [f, daDien]);

  function doiForm(fm: FormUV) {
    const cu = moi.current.f;
    const bo = (Object.keys(fm) as (keyof FormUV)[]).filter((k) => fm[k] !== cu[k] && moi.current.daDien.has(k));
    moi.current = { f: fm, daDien: moi.current.daDien };
    setF(fm);
    if (bo.length > 0) {
      const sau = new Set(moi.current.daDien);
      bo.forEach((k) => sau.delete(k));
      moi.current = { f: fm, daDien: sau };
      setDaDien(sau);
    }
  }

  // Điền kết quả đọc CV vào form: chỉ điền ô đang trống (hoặc ô tự điền lần trước), không đè lên chữ người dùng đã gõ
  function apDung(kq: KetQuaCV): { dien: TruongCV[]; giu: TruongCV[]; chuaThay: TruongCV[] } {
    const g = ghepKetQua<FormUV>(moi.current.f, moi.current.daDien, kq);
    moi.current = { f: g.form, daDien: g.daDien };
    setF(g.form);
    setDaDien(g.daDien);
    return { dien: g.dien, giu: g.giu, chuaThay: g.chuaThay };
  }

  async function gui(e: React.FormEvent) {
    e.preventDefault();
    setDang(true);
    setLoi("");
    const du = payloadTuForm(f, true);
    const { error } = uv
      ? await supabase.from("ung_vien").update(du).eq("id", uv.id)
      : await supabase.from("ung_vien").insert(du);
    setDang(false);
    if (error) {
      setLoi(thongBaoLoi(error.message));
      return;
    }
    xong();
  }

  return (
    <Modal tieuDe={uv ? "Sửa ứng viên " + (uv.ma_uv ?? "") : "Thêm ứng viên"} dong={dong}>
      <form onSubmit={gui} className="space-y-4">
        {!uv && <DocCV apDung={apDung} />}
        <TruongUV f={f} set={doiForm} kqPV={[]} hienKQPV={false} daDien={daDien} />
        {loi && <p className="text-sm text-red-600">{loi}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={dong} className={nutPhu}>
            Hủy
          </button>
          <button disabled={dang} className={nutChinh}>
            {dang ? "Đang lưu..." : "Lưu"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

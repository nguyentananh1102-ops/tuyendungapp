"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { thongBaoLoi, type UngVien } from "@/lib/kieu";
import { nhan, nutChinh, nutPhu, o } from "@/lib/ui";
import Modal from "./Modal";

// Cửa sổ sửa lý do bị loại của một hồ sơ trong "Danh sách ứng viên bị Loại" (lý do bắt buộc).
// Chỉ đổi lý do: kết quả ("Không đạt phỏng vấn" hay "Loại hồ sơ") và ngày bị loại giữ nguyên.
// Hồ sơ được đưa vào danh sách này khi nhập kết quả ở "Lịch phỏng vấn ứng viên" (xem FormKetQuaPV).
export default function FormLoaiHS({
  uv,
  dong,
  xong,
}: {
  uv: UngVien;
  dong: () => void;
  xong: () => void;
}) {
  const [lyDo, setLyDo] = useState(uv.ly_do_loai ?? "");
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);

  async function gui(e: React.FormEvent) {
    e.preventDefault();
    const t = lyDo.trim();
    if (!t) {
      setLoi("Hãy nhập lý do loại hồ sơ.");
      return;
    }
    setDang(true);
    setLoi("");
    const { error } = await supabase.from("ung_vien").update({ ly_do_loai: t }).eq("id", uv.id);
    setDang(false);
    if (error) {
      setLoi(thongBaoLoi(error.message));
      return;
    }
    xong();
  }

  return (
    <Modal tieuDe={"Sửa lý do bị loại — " + uv.ho_ten} dong={dong}>
      <form onSubmit={gui} className="space-y-3">
        <div>
          <label className={nhan}>
            Lý do loại hồ sơ <span className="text-red-600">*</span>
          </label>
          <textarea
            className={o}
            rows={4}
            autoFocus
            value={lyDo}
            onChange={(e) => setLyDo(e.target.value)}
            placeholder="Ví dụ: Chưa đáp ứng yêu cầu kinh nghiệm của vị trí"
          />
        </div>
        {loi && <p className="text-sm text-red-600">{loi}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={dong} className={nutPhu}>
            Hủy
          </button>
          <button disabled={dang} className={nutChinh}>
            {dang ? "Đang lưu..." : "Lưu lý do"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

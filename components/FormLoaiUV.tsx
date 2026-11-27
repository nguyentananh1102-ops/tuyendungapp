"use client";

import { useState } from "react";
import { type UngVien } from "@/lib/kieu";
import { loaiHoSo } from "@/lib/phongVan";
import { nhan, nutNho, nutPhu, o } from "@/lib/ui";
import Modal from "./Modal";

// Lý do hay gặp khi sàng lọc hồ sơ: bấm để điền nhanh (vẫn sửa lại được)
const LY_DO_NHANH = [
  "Ứng viên đổi nguyện vọng, không còn nhu cầu ứng tuyển",
  "Hồ sơ không phù hợp yêu cầu vị trí",
  "Không liên hệ được với ứng viên",
];

// Cửa sổ "Loại hồ sơ" ở Quản lý ứng viên (cột Sàng lọc hồ sơ): loại hồ sơ ngay khi chưa cần phỏng vấn.
// Bắt buộc nhập lý do; lưu xong hồ sơ chuyển sang Danh sách ứng viên bị Loại (ở đó có thể bấm "Khôi phục").
export default function FormLoaiUV({
  uv,
  dong,
  xong,
}: {
  uv: UngVien;
  dong: () => void;
  xong: (hoanTac: () => Promise<string>) => void;
}) {
  const [lyDo, setLyDo] = useState("");
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);

  async function gui(e: React.FormEvent) {
    e.preventDefault();
    if (!lyDo.trim()) {
      setLoi("Hãy nhập lý do loại hồ sơ.");
      return;
    }
    setDang(true);
    setLoi("");
    const r = await loaiHoSo(uv, lyDo);
    setDang(false);
    if (r.loi) {
      setLoi(r.loi);
      return;
    }
    xong(r.hoanTac);
  }

  return (
    <Modal tieuDe={"Loại hồ sơ — " + uv.ho_ten} dong={dong}>
      <form onSubmit={gui} className="space-y-3">
        <p className="text-sm text-gray-600">
          Hồ sơ sẽ chuyển sang <b>Danh sách ứng viên bị Loại</b> (không cần phỏng vấn). Nếu loại nhầm, vào mục đó bấm
          “Khôi phục” để đưa hồ sơ trở lại.
        </p>
        <div>
          <label className={nhan}>
            Lý do loại hồ sơ <span className="text-red-600">*</span>
          </label>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {LY_DO_NHANH.map((x) => (
              <button key={x} type="button" className={nutNho} onClick={() => setLyDo(x)}>
                {x}
              </button>
            ))}
          </div>
          <textarea
            className={o}
            rows={3}
            autoFocus
            value={lyDo}
            onChange={(e) => setLyDo(e.target.value)}
            placeholder="Bấm một lý do có sẵn ở trên hoặc tự gõ lý do"
          />
        </div>
        {loi && <p className="text-sm text-red-600">{loi}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={dong} className={nutPhu}>
            Hủy
          </button>
          <button
            disabled={dang}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            {dang ? "Đang lưu..." : "Loại hồ sơ"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

"use client";

import { useState } from "react";
import { HINH_THUC_PV, type UngVien, fromInputDT, toInputDT } from "@/lib/kieu";
import { chuyenSangLich } from "@/lib/phongVan";
import { nhan, nutChinh, nutPhu, o } from "@/lib/ui";
import Modal from "./Modal";

// Cửa sổ "Chuyển phỏng vấn": chọn ngày giờ, hình thức, vị trí, người phỏng vấn rồi chuyển một hoặc nhiều hồ sơ
// từ "Quản lý ứng viên" sang "Lịch phỏng vấn ứng viên". Mỗi hồ sơ được tạo một lần phỏng vấn (chưa có kết quả).
export default function FormChuyenPV({
  ds,
  goiY,
  goiYNguoi,
  dong,
  xong,
}: {
  ds: UngVien[];
  goiY: string[];
  goiYNguoi: string[];
  dong: () => void;
  xong: (kq: { ngay: string; hoanTac: () => Promise<string> }) => void;
}) {
  // Vị trí gợi ý sẵn: vị trí ứng tuyển của hồ sơ (nếu các hồ sơ được chọn cùng một vị trí)
  const viTriUT = Array.from(new Set(ds.map((u) => (u.vi_tri_ung_tuyen ?? "").trim())));
  const [ngay, setNgay] = useState(toInputDT(null));
  const [hinhThuc, setHinhThuc] = useState("Trực tiếp");
  const [viTri, setViTri] = useState(viTriUT.length === 1 ? viTriUT[0] : "");
  const [nguoi, setNguoi] = useState("");
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);

  async function gui(e: React.FormEvent) {
    e.preventDefault();
    setDang(true);
    setLoi("");
    const iso = fromInputDT(ngay);
    const r = await chuyenSangLich(ds, { ngay: iso, hinhThuc, viTri, nguoi });
    setDang(false);
    if (r.loi) {
      setLoi(r.loi);
      return;
    }
    xong({ ngay: iso, hoanTac: r.hoanTac });
  }

  return (
    <Modal
      tieuDe={
        ds.length === 1
          ? "Chuyển phỏng vấn — " + ds[0].ho_ten
          : "Chuyển phỏng vấn — " + ds.length + " hồ sơ"
      }
      dong={dong}
    >
      <form onSubmit={gui} className="space-y-3">
        {ds.length > 1 && (
          <ul className="max-h-32 space-y-0.5 overflow-auto rounded-lg border border-gray-200 bg-gray-50 p-2 text-sm">
            {ds.map((u) => (
              <li key={u.id}>
                {u.ho_ten} <span className="font-mono text-xs text-gray-500">{u.ma_uv}</span>
              </li>
            ))}
          </ul>
        )}
        <div>
          <label className={nhan}>Ngày giờ phỏng vấn</label>
          <input
            className={o}
            type="datetime-local"
            value={ngay}
            onChange={(e) => setNgay(e.target.value)}
            required
          />
          {ds.length > 1 && (
            <p className="mt-1 text-xs text-gray-500">
              Cả {ds.length} hồ sơ dùng chung giờ này; muốn đổi giờ riêng từng người thì bấm “Sửa” ở Lịch phỏng vấn.
            </p>
          )}
        </div>
        <div>
          <label className={nhan}>Hình thức phỏng vấn</label>
          <select className={o} value={hinhThuc} onChange={(e) => setHinhThuc(e.target.value)}>
            {HINH_THUC_PV.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={nhan}>Vị trí phỏng vấn</label>
          <input
            className={o}
            list="gy-vi-tri-chuyen"
            value={viTri}
            onChange={(e) => setViTri(e.target.value)}
            placeholder="Ví dụ: Công nhân vận hành"
          />
          <datalist id="gy-vi-tri-chuyen">
            {goiY.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </div>
        <div>
          <label className={nhan}>Người phỏng vấn (không bắt buộc)</label>
          <input
            className={o}
            list="gy-nguoi-chuyen"
            value={nguoi}
            onChange={(e) => setNguoi(e.target.value)}
            placeholder="Ví dụ: Anh Nguyễn Văn A, Chị Trần Thị B"
          />
          <datalist id="gy-nguoi-chuyen">
            {goiYNguoi.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </div>
        <p className="text-xs text-gray-500">
          Sau khi lưu, hồ sơ chuyển sang mục “Lịch phỏng vấn ứng viên” (không còn ở Quản lý ứng viên). Phỏng vấn xong,
          nhập kết quả ở đó.
        </p>
        {loi && <p className="text-sm text-red-600">{loi}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={dong} className={nutPhu}>
            Hủy
          </button>
          <button disabled={dang} className={nutChinh}>
            {dang ? "Đang chuyển..." : "Chuyển sang Lịch phỏng vấn"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { HINH_THUC_PV, type PhongVan, type UngVien, fromInputDT, thongBaoLoi, toInputDT } from "@/lib/kieu";
import { nhan, nutChinh, nutPhu, o } from "@/lib/ui";
import Modal from "./Modal";

// Cửa sổ sửa thông tin một lần phỏng vấn (lưu ở bảng phong_van): ngày giờ, hình thức, vị trí, người phỏng vấn, ghi chú.
// KHÔNG sửa kết quả ở đây: kết quả phỏng vấn nhập bằng nút "Nhập kết quả" (xem FormKetQuaPV) vì nó đưa hồ sơ sang mục khác.
// Lần phỏng vấn mới được tạo bằng nút "Chuyển phỏng vấn" ở Quản lý ứng viên (xem FormChuyenPV).
export default function FormPhongVan({
  uv,
  pv,
  goiY,
  goiYNguoi,
  dong,
  xong,
}: {
  uv: UngVien;
  pv: PhongVan;
  goiY: string[];
  goiYNguoi: string[];
  dong: () => void;
  xong: (ngayMoi: string) => void;
}) {
  const [ngay, setNgay] = useState(toInputDT(pv.ngay ?? null));
  const [hinhThuc, setHinhThuc] = useState(pv.hinh_thuc ?? "Trực tiếp");
  const [viTri, setViTri] = useState(pv.vi_tri ?? "");
  const [nguoiPV, setNguoiPV] = useState(pv.nguoi_phong_van ?? "");
  const [ghiChu, setGhiChu] = useState(pv.nhan_xet ?? "");
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);

  async function gui(e: React.FormEvent) {
    e.preventDefault();
    setDang(true);
    setLoi("");
    const du = {
      ngay: fromInputDT(ngay),
      hinh_thuc: hinhThuc,
      vi_tri: viTri.trim() || null,
      nhan_xet: ghiChu.trim() || null,
      // Chỉ gửi cột "người phỏng vấn" khi có dùng đến, để app vẫn lưu được nếu chưa chạy SQL bổ sung cột này
      ...(nguoiPV.trim() !== "" || pv.nguoi_phong_van
        ? { nguoi_phong_van: nguoiPV.trim() || null }
        : {}),
    };
    const { error } = await supabase.from("phong_van").update(du).eq("id", pv.id);
    setDang(false);
    if (error) {
      setLoi(thongBaoLoi(error.message));
      return;
    }
    xong(du.ngay);
  }

  return (
    <Modal tieuDe={"Sửa lần phỏng vấn — " + uv.ho_ten} dong={dong}>
      <form onSubmit={gui} className="space-y-3">
        <div>
          <label className={nhan}>Ngày giờ phỏng vấn</label>
          <input
            className={o}
            type="datetime-local"
            value={ngay}
            onChange={(e) => setNgay(e.target.value)}
            required
          />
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
            list="gy-vi-tri-pv"
            value={viTri}
            onChange={(e) => setViTri(e.target.value)}
            placeholder="Ví dụ: Công nhân vận hành"
          />
          <datalist id="gy-vi-tri-pv">
            {goiY.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </div>
        <div>
          <label className={nhan}>Người phỏng vấn (không bắt buộc)</label>
          <input
            className={o}
            list="gy-nguoi-pv"
            value={nguoiPV}
            onChange={(e) => setNguoiPV(e.target.value)}
            placeholder="Ví dụ: Anh Nguyễn Văn A, Chị Trần Thị B"
          />
          <datalist id="gy-nguoi-pv">
            {goiYNguoi.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </div>
        <div>
          <label className={nhan}>Ghi chú (không bắt buộc)</label>
          <textarea
            className={o}
            rows={2}
            value={ghiChu}
            onChange={(e) => setGhiChu(e.target.value)}
            placeholder="Ví dụ: Mang theo bản gốc CCCD"
          />
        </div>
        <p className="text-xs text-gray-500">
          Muốn ghi kết quả phỏng vấn thì đóng cửa sổ này và bấm “Nhập kết quả”.
        </p>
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

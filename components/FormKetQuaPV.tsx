"use client";

import { useState } from "react";
import {
  CHO_PV,
  type MucHoSo,
  type PhongVan,
  type UngVien,
  fmtNgayGio,
  laBiLoai,
  mucCuaHoSo,
} from "@/lib/kieu";
import { luuKetQuaPV, xoaLanPhongVan } from "@/lib/phongVan";
import { nhan, nutChinh, nutPhu, o } from "@/lib/ui";
import Modal from "./Modal";

export type DaLuuKetQua = {
  ketQua: string; // "" = đã xóa kết quả
  muc: MucHoSo | null; // nơi hồ sơ nằm sau khi lưu; null = không đổi chỗ (không phải lần phỏng vấn mới nhất)
  hoanTac: () => Promise<string>;
};

// Lời giải thích hồ sơ sẽ đi đâu, hiện ngay dưới ô chọn kết quả để người dùng biết trước khi lưu
function loiGiaiThich(ketQua: string, moiNhat: boolean): string {
  if (!moiNhat) {
    return "Đây không phải lần phỏng vấn mới nhất của ứng viên nên kết quả chỉ được ghi vào lịch sử, hồ sơ không đổi chỗ.";
  }
  if (ketQua === "") return "Chưa có kết quả: hồ sơ ở lại Lịch phỏng vấn, mục “Chờ kết quả”.";
  const muc = mucCuaHoSo(ketQua);
  if (muc === "de-xuat") return "Hồ sơ sẽ chuyển sang mục Quản lý đề xuất tuyển dụng.";
  if (muc === "bi-loai") {
    return "Hồ sơ sẽ chuyển sang Danh sách ứng viên bị Loại (có thể khôi phục lại ở mục đó).";
  }
  return "Hồ sơ sẽ quay về Quản lý ứng viên để tiếp tục bố trí cho vị trí khác.";
}

// Cửa sổ "Nhập kết quả phỏng vấn": chọn kết quả của một lần phỏng vấn, hồ sơ tự chuyển sang mục tương ứng.
// Kết quả "Không đạt phỏng vấn" / "Loại hồ sơ" bắt buộc nhập lý do (hiện ở Danh sách ứng viên bị Loại).
export default function FormKetQuaPV({
  uv,
  pv,
  kq,
  moiNhat,
  dong,
  xong,
  daHuy,
}: {
  uv: UngVien;
  pv: PhongVan;
  kq: string[];
  moiNhat: boolean; // đây có phải lần phỏng vấn mới nhất của ứng viên không
  dong: () => void;
  xong: (r: DaLuuKetQua) => void;
  daHuy: (veQuanLy: boolean) => void; // đã hủy lần phỏng vấn này (veQuanLy = hồ sơ cũng đã quay về Quản lý ứng viên)
}) {
  const [ketQua, setKetQua] = useState(pv.ket_qua ?? "");
  const [ghiChu, setGhiChu] = useState(pv.nhan_xet ?? "");
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);

  const canLyDo = moiNhat && laBiLoai(ketQua);

  async function gui(e: React.FormEvent) {
    e.preventDefault();
    if (canLyDo && !ghiChu.trim()) {
      setLoi("Hãy nhập lý do.");
      return;
    }
    setDang(true);
    setLoi("");
    const r = await luuKetQuaPV({ uv, pv, ketQua, ghiChu });
    setDang(false);
    if (r.loi) {
      setLoi(r.loi);
      return;
    }
    xong({ ketQua, muc: r.muc, hoanTac: r.hoanTac });
  }

  async function huyLich() {
    if (
      !confirm(
        `Hủy lần phỏng vấn lúc ${fmtNgayGio(pv.ngay)} của ${uv.ho_ten}?\nLần phỏng vấn này bị xóa khỏi lịch` +
          (uv.ket_qua_pv === CHO_PV ? " và hồ sơ quay về Quản lý ứng viên (nếu không còn lịch nào khác)." : ".")
      )
    )
      return;
    setDang(true);
    setLoi("");
    const r = await xoaLanPhongVan(uv, pv);
    setDang(false);
    if (r.loi) {
      setLoi(r.loi);
      return;
    }
    daHuy(r.veQuanLy);
  }

  return (
    <Modal tieuDe={"Nhập kết quả phỏng vấn — " + uv.ho_ten} dong={dong}>
      <form onSubmit={gui} className="space-y-3">
        <p className="text-sm text-gray-600">
          Phỏng vấn lúc <b>{fmtNgayGio(pv.ngay)}</b>
          {pv.vi_tri ? " • Vị trí: " + pv.vi_tri : ""}
        </p>
        <div>
          <label className={nhan}>Kết quả phỏng vấn</label>
          <select className={o} value={ketQua} onChange={(e) => setKetQua(e.target.value)} autoFocus>
            <option value="">— Chưa có kết quả —</option>
            {kq.map((t) => (
              <option key={t}>{t}</option>
            ))}
            {pv.ket_qua && !kq.includes(pv.ket_qua) && <option>{pv.ket_qua}</option>}
          </select>
          <p className="mt-1 text-xs text-gray-600">{loiGiaiThich(ketQua, moiNhat)}</p>
        </div>
        <div>
          <label className={nhan}>
            {canLyDo ? (
              <>
                Lý do <span className="text-red-600">*</span>
              </>
            ) : (
              "Ghi chú (không bắt buộc)"
            )}
          </label>
          <textarea
            className={o}
            rows={3}
            value={ghiChu}
            onChange={(e) => setGhiChu(e.target.value)}
            placeholder={
              canLyDo
                ? "Ví dụ: Chưa đáp ứng yêu cầu kinh nghiệm của vị trí"
                : "Ví dụ: Cần xem xét thêm cho vị trí Kỹ thuật viên"
            }
          />
        </div>
        {loi && <p className="text-sm text-red-600">{loi}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={dang}
            onClick={huyLich}
            className="text-xs text-gray-500 underline hover:text-red-600 disabled:opacity-50"
          >
            Hủy lần phỏng vấn này
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={dong} className={nutPhu}>
              Hủy
            </button>
            <button disabled={dang} className={nutChinh}>
              {dang ? "Đang lưu..." : "Lưu kết quả"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

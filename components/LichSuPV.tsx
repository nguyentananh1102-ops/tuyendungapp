"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  MUC_HO_SO,
  type PhongVan,
  type UngVien,
  fmtNgay,
  laLanMoiNhat,
  mucCuaHoSo,
  ngayLocal,
  thongBaoLoi,
} from "@/lib/kieu";
import { gioPV, thuCuaNgay } from "@/lib/lichPV";
import { nutNho } from "@/lib/ui";
import Modal from "./Modal";
import NhanKetQua from "./NhanKetQua";

// Cửa sổ "Lịch sử phỏng vấn" của một ứng viên: mọi lần phỏng vấn (mới nhất ở trên), mỗi lần có nút
// nhập kết quả, sửa thông tin, xóa. Tự đọc lại dữ liệu mỗi khi trang cha báo đã có thay đổi (lanTai đổi).
export default function LichSuPV({
  uv,
  lanTai,
  dong,
  sua,
  nhapKQ,
  xoa,
}: {
  uv: UngVien;
  lanTai: number;
  dong: () => void;
  sua: (uv: UngVien, pv: PhongVan) => void;
  nhapKQ: (uv: UngVien, pv: PhongVan, moiNhat: boolean) => void;
  xoa: (uv: UngVien, pv: PhongVan) => void;
}) {
  const [ds, setDs] = useState<PhongVan[] | null>(null);
  const [u, setU] = useState<UngVien>(uv); // hồ sơ đọc mới nhất (vị trí của hồ sơ có thể đã đổi sau khi nhập kết quả)
  const [loi, setLoi] = useState("");

  useEffect(() => {
    let huy = false;
    (async () => {
      const [a, b] = await Promise.all([
        supabase.from("phong_van").select("*").eq("ung_vien_id", uv.id).order("ngay", { ascending: false }),
        supabase.from("ung_vien").select("*").eq("id", uv.id),
      ]);
      if (huy) return;
      const e = a.error ?? b.error;
      if (e) {
        setLoi(thongBaoLoi(e.message));
        return;
      }
      setLoi("");
      setDs((a.data ?? []) as PhongVan[]);
      const moi = ((b.data ?? []) as UngVien[])[0];
      if (moi) setU(moi);
    })();
    return () => {
      huy = true;
    };
  }, [uv.id, lanTai]);

  const noiO = MUC_HO_SO[mucCuaHoSo(u.ket_qua_pv)].ten;

  return (
    <Modal tieuDe={"Lịch sử phỏng vấn — " + uv.ho_ten} dong={dong} rong>
      <div className="space-y-3">
        <p className="text-sm text-gray-600">
          Hồ sơ đang ở mục: <b>{noiO}</b>
        </p>
        {loi && <p className="text-sm text-red-600">{loi}</p>}
        {ds === null && !loi && <p className="text-sm text-gray-500">Đang tải...</p>}
        {ds !== null && ds.length === 0 && (
          <p className="text-sm text-gray-500">Chưa có lần phỏng vấn nào.</p>
        )}
        <ul className="space-y-2">
          {(ds ?? []).map((x) => {
            const moiNhat = laLanMoiNhat(x, ds ?? []);
            return (
              <li key={x.id} className="rounded-lg border border-gray-200 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    {gioPV(x.ngay)} – {thuCuaNgay(ngayLocal(x.ngay))}, {fmtNgay(x.ngay)}
                    {moiNhat && (
                      <span className="ml-2 inline-block rounded-full bg-gray-100 px-2 text-[11px] leading-5 font-medium text-gray-700">
                        Mới nhất
                      </span>
                    )}
                  </p>
                  <NhanKetQua kq={x.ket_qua} />
                </div>
                <p>
                  {x.hinh_thuc || "Chưa ghi hình thức"} • Vị trí: {x.vi_tri || "—"}
                </p>
                <p>Người phỏng vấn: {x.nguoi_phong_van || "—"}</p>
                {x.nhan_xet && <p className="whitespace-pre-line text-gray-600">Ghi chú: {x.nhan_xet}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className={nutNho} onClick={() => nhapKQ(u, x, moiNhat)}>
                    Nhập kết quả
                  </button>
                  <button type="button" className={nutNho} onClick={() => sua(u, x)}>
                    ✎ Sửa
                  </button>
                  <button type="button" className={nutNho + " text-red-600"} onClick={() => xoa(u, x)}>
                    ✕ Xóa
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Modal>
  );
}

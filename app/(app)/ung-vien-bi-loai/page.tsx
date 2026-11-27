"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  KHONG_DAT_PV,
  LOAI_HS,
  type UngVien,
  fmtNgay,
  fmtNgayGio,
  ngayLocal,
  thongBaoLoi,
  trinhDoHienThi,
} from "@/lib/kieu";
import { taiDanhSachBiLoai } from "@/lib/xuatLoai";
import { nhan, nutNho, nutPhu, o } from "@/lib/ui";
import HangCoGian from "@/components/HangCoGian";
import FormLoaiHS from "@/components/FormLoaiHS";
import LinkCV from "@/components/LinkCV";
import NhanKetQua from "@/components/NhanKetQua";
import OChonNgay from "@/components/OChonNgay";

// Bố cục bảng trên màn hình lớn; màn hình nhỏ tự chuyển thành thẻ xếp dọc
const LUOI =
  "xl:grid xl:grid-cols-[70px_100px_1.2fr_1.1fr_1.3fr_130px_1.4fr_100px_110px] xl:gap-3";

// Một dòng ứng viên cao tối đa 88px (xem HangCoGian): nén khoảng đệm và cỡ chữ trên màn hình bảng
const HANG =
  "space-y-3 p-4 text-sm xl:space-y-0 xl:py-2 xl:text-[13px] xl:leading-[18px] ";

function Cot({ ten, children }: { ten: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <span className="mb-0.5 block text-xs font-semibold text-gray-500 xl:hidden">
        {ten}
      </span>
      {children}
    </div>
  );
}

// Ngày dùng để lọc và sắp xếp: ngày bị loại (hồ sơ cũ chưa có thì lấy ngày ứng tuyển)
const ngayMoc = (u: UngVien) => u.ngay_loai || u.ngay_ung_tuyen || "";

export default function TrangUngVienBiLoai() {
  const [ds, setDs] = useState<UngVien[]>([]);
  const [lan, setLan] = useState(0);
  const [loi, setLoi] = useState("");
  const [tu, setTu] = useState("");
  const [den, setDen] = useState("");
  const [lanXoa, setLanXoa] = useState(0); // đổi số này để ô ngày xóa luôn chữ đang gõ dở
  const [tim, setTim] = useState("");
  const [sua, setSua] = useState<UngVien | null>(null); // đang sửa lý do bị loại

  const taiLai = () => setLan((l) => l + 1);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("ung_vien")
        .select("*")
        .in("ket_qua_pv", [LOAI_HS, KHONG_DAT_PV]);
      if (error) {
        setLoi(thongBaoLoi(error.message));
        return;
      }
      setLoi("");
      const kq = ((data ?? []) as UngVien[]).slice();
      // Mới bị loại xếp trên
      kq.sort((a, b) => ngayMoc(b).localeCompare(ngayMoc(a)));
      setDs(kq);
    })();
  }, [lan]);

  const k = tim.trim().toLowerCase();
  const hienThi = ds.filter((u) => {
    const ngay = ngayLocal(ngayMoc(u));
    if (tu && ngay < tu) return false;
    if (den && ngay > den) return false;
    if (
      k &&
      ![u.ho_ten, u.sdt, u.ma_uv, u.dia_chi, u.vi_tri_ung_tuyen, u.nguon, u.ly_do_loai, u.ket_qua_pv].some(
        (x) => (x ?? "").toLowerCase().includes(k)
      )
    )
      return false;
    return true;
  });

  async function khoiPhuc(u: UngVien) {
    if (
      !confirm(
        `Khôi phục hồ sơ ${u.ho_ten}?\nHồ sơ sẽ quay lại mục Quản lý ứng viên (chưa có kết quả phỏng vấn) và lý do bị loại sẽ được xóa.`
      )
    )
      return;
    const { error } = await supabase
      .from("ung_vien")
      .update({ ket_qua_pv: null, ly_do_loai: null, ngay_loai: null })
      .eq("id", u.id);
    if (error) setLoi(thongBaoLoi(error.message));
    else taiLai();
  }

  async function taiExcel() {
    try {
      await taiDanhSachBiLoai(hienThi);
    } catch (e) {
      setLoi(e instanceof Error ? e.message : "Không tạo được file Excel");
    }
  }

  function xoaLoc() {
    setTu("");
    setDen("");
    setLanXoa((n) => n + 1);
    setTim("");
  }

  return (
    <div className="space-y-4 xl:flex xl:h-[calc(100vh-3rem)] xl:flex-col xl:gap-4 xl:space-y-0">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">DANH SÁCH ỨNG VIÊN BỊ LOẠI</h1>
        <button className={nutPhu} onClick={taiExcel} disabled={hienThi.length === 0}>
          Tải danh sách Excel ({hienThi.length})
        </button>
      </div>
      <p className="shrink-0 text-sm text-gray-600">
        Danh sách dưới đây gồm các hồ sơ có kết quả <b>{KHONG_DAT_PV}</b> hoặc <b>{LOAI_HS}</b> (nhập ở trang Lịch
        phỏng vấn ứng viên, hoặc bấm “Loại hồ sơ” ở Quản lý ứng viên; bắt buộc nhập lý do). Muốn đưa hồ sơ trở lại Quản lý ứng viên để bố trí cho vị trí khác
        thì bấm “Khôi phục”.
      </p>

      {/* Bộ lọc */}
      <div className="grid shrink-0 grid-cols-1 gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-2 xl:grid-cols-4">
        <div>
          <label className={nhan}>Bị loại từ ngày</label>
          <OChonNgay key={"tu" + lanXoa} value={tu} onChange={setTu} ariaLabel="Bị loại từ ngày" />
        </div>
        <div>
          <label className={nhan}>đến ngày</label>
          <OChonNgay key={"den" + lanXoa} value={den} onChange={setDen} ariaLabel="Bị loại đến ngày" />
        </div>
        <div className="sm:col-span-2">
          <label className={nhan}>Tìm nhanh</label>
          <input
            className={o}
            placeholder="Tên, SĐT, mã UV, vị trí, lý do..."
            value={tim}
            onChange={(e) => setTim(e.target.value)}
          />
        </div>
        <div className="sm:col-span-2 xl:col-span-4">
          <button className={nutNho} onClick={xoaLoc}>
            Xóa bộ lọc
          </button>
          <span className="ml-3 text-sm text-gray-600">
            Hiển thị {hienThi.length} / {ds.length} hồ sơ
          </span>
        </div>
      </div>

      {loi && <p className="shrink-0 text-sm text-red-600">{loi}</p>}

      {/* Vùng cuộn: tiêu đề cột dính trên cùng, bộ lọc ở trên luôn hiện */}
      <div className="xl:min-h-0 xl:flex-1 xl:overflow-auto">
        <div className="space-y-3 xl:min-w-[1100px]">
          {/* Tiêu đề cột (chỉ hiện trên màn hình lớn) */}
          <div
            className={
              "hidden rounded-lg bg-green-800 px-4 py-2 text-sm font-semibold text-white xl:sticky xl:top-0 xl:z-10 " +
              LUOI
            }
          >
            <div>Mã UV</div>
            <div>Thời gian ứng tuyển</div>
            <div>Thông tin ứng viên</div>
            <div>Trình độ chuyên môn</div>
            <div>Kinh nghiệm làm việc</div>
            <div>Kết quả</div>
            <div>Lý do bị loại</div>
            <div>Ngày loại</div>
            <div>Thao tác</div>
          </div>

          {hienThi.map((u) => (
            <HangCoGian key={u.id} className={HANG + LUOI}>
              <Cot ten="Mã UV">
                <span className="font-mono">{u.ma_uv}</span>
              </Cot>
              <Cot ten="Thời gian ứng tuyển">{fmtNgayGio(u.ngay_ung_tuyen)}</Cot>
              <Cot ten="Thông tin ứng viên">
                <p>
                  <span className="font-bold">{u.ho_ten}</span>
                  {u.gioi_tinh && <span className="text-gray-600"> ({u.gioi_tinh})</span>}
                </p>
                {u.ngay_sinh && <p>Ngày sinh: {fmtNgay(u.ngay_sinh)}</p>}
                {u.sdt && (
                  <p>
                    SĐT:{" "}
                    <a className="text-green-700 underline" href={"tel:" + u.sdt}>
                      {u.sdt}
                    </a>
                  </p>
                )}
                {u.dia_chi && <p>Địa chỉ: {u.dia_chi}</p>}
                {u.vi_tri_ung_tuyen && <p>Ứng tuyển: {u.vi_tri_ung_tuyen}</p>}
                {u.nguon && <p>Nguồn: {u.nguon}</p>}
                <LinkCV cv={u.cv_url} />
              </Cot>
              <Cot ten="Trình độ chuyên môn">{trinhDoHienThi(u)}</Cot>
              <Cot ten="Kinh nghiệm làm việc">
                <p className="whitespace-pre-line">{u.kinh_nghiem}</p>
              </Cot>
              <Cot ten="Kết quả">
                <NhanKetQua kq={u.ket_qua_pv} />
              </Cot>
              <Cot ten="Lý do bị loại">
                {u.ly_do_loai ? (
                  <p className="whitespace-pre-line text-red-800">{u.ly_do_loai}</p>
                ) : (
                  <p className="text-gray-400">(chưa có lý do)</p>
                )}
              </Cot>
              <Cot ten="Ngày loại">{u.ngay_loai ? fmtNgayGio(u.ngay_loai) : "—"}</Cot>
              <Cot ten="Thao tác">
                <div className="flex gap-2 xl:flex-col xl:gap-1">
                  <button className={nutNho} onClick={() => setSua(u)}>
                    Sửa lý do
                  </button>
                  <button className={nutNho + " text-green-800"} onClick={() => khoiPhuc(u)}>
                    Khôi phục
                  </button>
                </div>
              </Cot>
            </HangCoGian>
          ))}

          {hienThi.length === 0 && (
            <p className="py-8 text-center text-gray-500">
              {ds.length === 0 ? "Chưa có hồ sơ nào bị loại." : "Không có hồ sơ phù hợp."}
            </p>
          )}
        </div>
      </div>

      {sua && (
        <FormLoaiHS
          uv={sua}
          dong={() => setSua(null)}
          xong={() => {
            setSua(null);
            taiLai();
          }}
        />
      )}
    </div>
  );
}

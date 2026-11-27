"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  DA_DUYET,
  TT_KHI_TRA_DUYET,
  type DeXuat,
  type UngVien,
  fmtNgayGio,
  mucBoSungThieu,
  ngayDuyetCua,
  ngayLocal,
  nhanMuc3,
  thongBaoLoi,
  trinhDoHienThi,
} from "@/lib/kieu";
import { taoPhieuDeXuat, xuatPhieuDeXuat } from "@/lib/xuatWord";
import { taiDanhSachDaDuyet } from "@/lib/xuatDaDuyet";
import { capNhatDeXuat } from "@/lib/duyet";
import { nhan, nutNho, nutPhu, o } from "@/lib/ui";
import HangCoGian from "@/components/HangCoGian";
import OChonNgay from "@/components/OChonNgay";
import XemTruocWord from "@/components/XemTruocWord";
import ThongBaoChuyen, { type ThongBao } from "@/components/ThongBaoChuyen";

type Muc = { uv: UngVien; dx: DeXuat };

// Bố cục bảng trên màn hình lớn; màn hình nhỏ tự chuyển thành thẻ xếp dọc
const LUOI = "xl:grid xl:grid-cols-[80px_1.1fr_1.2fr_1.6fr_130px_170px] xl:gap-3";

// Một dòng cao tối đa 88px (xem HangCoGian): nén khoảng đệm và cỡ chữ trên màn hình bảng
const HANG =
  "space-y-3 p-4 text-sm xl:space-y-0 xl:py-2 xl:text-[13px] xl:leading-[18px] ";

function Cot({ ten, children }: { ten: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <span className="mb-0.5 block text-xs font-semibold text-gray-500 xl:hidden">{ten}</span>
      {children}
    </div>
  );
}

const thoiDiem = (d: DeXuat) => {
  const t = new Date(ngayDuyetCua(d)).getTime();
  return isNaN(t) ? 0 : t;
};

export default function TrangHoSoDaDuyet() {
  const [ds, setDs] = useState<Muc[]>([]);
  const [lan, setLan] = useState(0);
  const [loi, setLoi] = useState("");
  const [tu, setTu] = useState("");
  const [den, setDen] = useState("");
  const [lanXoa, setLanXoa] = useState(0); // đổi số này để ô ngày xóa luôn chữ đang gõ dở
  const [tim, setTim] = useState("");
  const [xem, setXem] = useState<{ bytes: Uint8Array; tenFile: string } | null>(null);
  const [tb, setTb] = useState<ThongBao | null>(null);

  const taiLai = () => setLan((l) => l + 1);

  useEffect(() => {
    (async () => {
      const a = await supabase.from("de_xuat").select("*").eq("tinh_trang", DA_DUYET);
      if (a.error) {
        setLoi(thongBaoLoi(a.error.message));
        return;
      }
      const dxs = (a.data ?? []) as DeXuat[];
      const ids = Array.from(new Set(dxs.map((x) => x.ung_vien_id)));
      const nhom: string[][] = [];
      for (let i = 0; i < ids.length; i += 80) nhom.push(ids.slice(i, i + 80));
      const kq = await Promise.all(
        nhom.map((n) => supabase.from("ung_vien").select("*").in("id", n))
      );
      const e = kq.find((x) => x.error)?.error;
      if (e) {
        setLoi(thongBaoLoi(e.message));
        return;
      }
      const theoId = new Map<string, UngVien>();
      for (const x of kq) for (const u of (x.data ?? []) as UngVien[]) theoId.set(u.id, u);
      const muc: Muc[] = [];
      for (const d of dxs) {
        const u = theoId.get(d.ung_vien_id);
        if (u) muc.push({ uv: u, dx: d });
      }
      // Mới duyệt xếp trên
      muc.sort((x, y) => thoiDiem(y.dx) - thoiDiem(x.dx));
      setLoi("");
      setDs(muc);
    })();
  }, [lan]);

  const k = tim.trim().toLowerCase();
  const hienThi = ds.filter(({ uv: u, dx: d }) => {
    const ngay = ngayLocal(ngayDuyetCua(d));
    if (tu && ngay < tu) return false;
    if (den && ngay > den) return false;
    if (
      k &&
      ![u.ho_ten, u.sdt, u.ma_uv, u.vi_tri_ung_tuyen, d.vi_tri, d.phong_ban, d.don_vi].some((x) =>
        (x ?? "").toLowerCase().includes(k)
      )
    )
      return false;
    return true;
  });

  async function xemNhanh(u: UngVien, d: DeXuat) {
    setLoi("");
    try {
      setXem(await taoPhieuDeXuat(u, d));
    } catch (e) {
      setLoi(e instanceof Error ? e.message : "Không tạo được bản xem trước");
    }
  }

  async function xuatNhanh(u: UngVien, d: DeXuat) {
    setLoi("");
    // Giống mục Quản lý đề xuất: mục 3 của phiếu phải nhập đủ mới được xuất Word
    const thieu = mucBoSungThieu(u.gioi_tinh || d.bo_sung?.gioi_tinh, d.bo_sung, d.nguoi_de_xuat);
    if (thieu.length > 0) {
      setLoi(
        `Chưa xuất được Word cho ${u.ho_ten}: mục 3 của phiếu còn thiếu ${thieu
          .map(nhanMuc3)
          .join(", ")}. Hãy bấm “Trả về Quản lý đề xuất”, bổ sung thông tin rồi duyệt lại.`
      );
      return;
    }
    try {
      await xuatPhieuDeXuat(u, d);
    } catch (e) {
      setLoi(e instanceof Error ? e.message : "Không xuất được file Word");
    }
  }

  async function taiExcel() {
    setLoi("");
    try {
      await taiDanhSachDaDuyet(hienThi);
    } catch (e) {
      setLoi(e instanceof Error ? e.message : "Không tạo được file Excel");
    }
  }

  // Đưa hồ sơ về lại Quản lý đề xuất tuyển dụng (tình trạng "Đã trình"); có nút Hoàn tác để duyệt lại ngay
  async function traVe(u: UngVien, d: DeXuat) {
    if (
      !confirm(
        `Trả hồ sơ ${u.ho_ten} về mục Quản lý đề xuất tuyển dụng?\nHồ sơ sẽ có tình trạng “${TT_KHI_TRA_DUYET}” và không còn trong danh sách đã duyệt.`
      )
    )
      return;
    setLoi("");
    const { error } = await capNhatDeXuat(
      u.id,
      { tinh_trang: TT_KHI_TRA_DUYET, ly_do_tra: null },
      null
    );
    if (error) {
      setLoi(thongBaoLoi(error.message));
      return;
    }
    setTb({
      noiDung: `Đã trả hồ sơ ${u.ho_ten} về Quản lý đề xuất tuyển dụng (tình trạng “${TT_KHI_TRA_DUYET}”).`,
      lienKet: { href: "/de-xuat", chu: "Mở Quản lý đề xuất" },
      hoanTac: async () => {
        // Duyệt lại, giữ nguyên ngày duyệt cũ
        const r = await capNhatDeXuat(
          u.id,
          { tinh_trang: DA_DUYET, ly_do_tra: null },
          d.ngay_duyet ? d.ngay_duyet : undefined
        );
        if (r.error) {
          setLoi(thongBaoLoi(r.error.message));
          return;
        }
        setTb(null);
        taiLai();
      },
    });
    taiLai();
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
        <h1 className="text-xl font-bold">HỒ SƠ ĐÃ DUYỆT</h1>
        <button className={nutPhu} onClick={taiExcel} disabled={hienThi.length === 0}>
          Tải danh sách Excel ({hienThi.length})
        </button>
      </div>
      <p className="shrink-0 text-sm text-gray-600">
        Danh sách dưới đây gồm các hồ sơ có tình trạng <b>{DA_DUYET}</b> ở mục Quản lý đề xuất tuyển dụng (hồ sơ tự
        chuyển sang đây khi được chọn “{DA_DUYET}”). Muốn sửa đề xuất hoặc đưa hồ sơ về lại Quản lý đề xuất thì bấm
        “Trả về Quản lý đề xuất” ở cột Thao tác.
      </p>

      <ThongBaoChuyen tb={tb} dat={setTb} />

      {/* Bộ lọc */}
      <div className="grid shrink-0 grid-cols-1 gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-2 xl:grid-cols-4">
        <div>
          <label className={nhan}>Duyệt từ ngày</label>
          <OChonNgay key={"tu" + lanXoa} value={tu} onChange={setTu} ariaLabel="Duyệt từ ngày" />
        </div>
        <div>
          <label className={nhan}>đến ngày</label>
          <OChonNgay key={"den" + lanXoa} value={den} onChange={setDen} ariaLabel="Duyệt đến ngày" />
        </div>
        <div className="sm:col-span-2">
          <label className={nhan}>Tìm nhanh</label>
          <input
            className={o}
            placeholder="Tên, SĐT, mã UV, vị trí, phòng ban, đơn vị..."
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
        <div className="space-y-3 xl:min-w-[1000px]">
          {/* Tiêu đề cột (chỉ hiện trên màn hình lớn) */}
          <div
            className={
              "hidden rounded-lg bg-green-800 px-4 py-2 text-sm font-semibold text-white xl:sticky xl:top-0 xl:z-10 " +
              LUOI
            }
          >
            <div>Mã UV</div>
            <div>Thông tin ứng viên</div>
            <div>Trình độ chuyên môn</div>
            <div>Nội dung đề xuất</div>
            <div>Ngày duyệt</div>
            <div>Thao tác</div>
          </div>

          {hienThi.map(({ uv: u, dx: d }) => (
            <HangCoGian key={u.id} className={HANG + LUOI}>
              <Cot ten="Mã UV">
                <span className="font-mono">{u.ma_uv}</span>
              </Cot>
              <Cot ten="Thông tin ứng viên">
                <p>
                  <span className="font-bold">{u.ho_ten}</span>
                  {u.gioi_tinh && <span className="text-gray-600"> ({u.gioi_tinh})</span>}
                </p>
                {u.sdt && <p>SĐT: {u.sdt}</p>}
              </Cot>
              <Cot ten="Trình độ chuyên môn">{trinhDoHienThi(u)}</Cot>
              <Cot ten="Nội dung đề xuất">
                <div className="space-y-0.5 xl:space-y-0">
                  <p>
                    <b>Vị trí:</b> {d.vi_tri || "—"}
                  </p>
                  <p>
                    <b>Phòng ban:</b> {d.phong_ban || "—"}
                  </p>
                  <p>
                    <b>Đơn vị/Xí nghiệp:</b> {d.don_vi || "—"}
                  </p>
                  {d.muc_luong && (
                    <p>
                      <b>Mức lương:</b> {d.muc_luong} {d.don_vi_tinh}
                    </p>
                  )}
                </div>
              </Cot>
              <Cot ten="Ngày duyệt">
                <span className="inline-block rounded-full bg-green-100 px-2 text-[11px] leading-4 font-semibold text-green-800">
                  {DA_DUYET}
                </span>
                <p>{ngayDuyetCua(d) ? fmtNgayGio(ngayDuyetCua(d)) : "—"}</p>
              </Cot>
              <Cot ten="Thao tác">
                <div className="flex flex-wrap gap-2 xl:grid xl:grid-cols-2 xl:gap-1">
                  <button
                    className={nutPhu + " xl:rounded xl:px-2 xl:py-1 xl:text-xs"}
                    onClick={() => xemNhanh(u, d)}
                  >
                    Xem trước
                  </button>
                  <button
                    className={nutPhu + " xl:rounded xl:px-2 xl:py-1 xl:text-xs"}
                    onClick={() => xuatNhanh(u, d)}
                  >
                    Xuất Word
                  </button>
                  <button
                    type="button"
                    className="text-left text-xs text-gray-500 underline hover:text-red-600 xl:col-span-2 xl:text-[11px] xl:leading-3"
                    onClick={() => traVe(u, d)}
                  >
                    ↩ Trả về Quản lý đề xuất
                  </button>
                </div>
              </Cot>
            </HangCoGian>
          ))}

          {hienThi.length === 0 && (
            <p className="py-8 text-center text-gray-500">
              {ds.length === 0
                ? "Chưa có hồ sơ nào được duyệt. Khi chọn tình trạng “Đã duyệt” ở mục Quản lý đề xuất tuyển dụng, hồ sơ sẽ tự chuyển sang đây."
                : "Không có hồ sơ phù hợp."}
            </p>
          )}
        </div>
      </div>

      {xem && (
        <XemTruocWord bytes={xem.bytes} tenFile={xem.tenFile} dong={() => setXem(null)} />
      )}
    </div>
  );
}

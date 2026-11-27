"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useCauHinh } from "@/lib/cauhinh";
import {
  DA_DUYET,
  DAT_PV,
  GIOI_TINH,
  HON_NHAN,
  LOAI_TUYEN,
  LOAI_TUYEN_MD,
  LY_DO_TUYEN,
  LY_DO_TUYEN_MD,
  MUC_3,
  TINH_TRANG_HS,
  TRA_HO_SO,
  danhGiaGop,
  mucBoSungThieu,
  nhanMuc3,
  thieuCotNgayDuyet,
  thongBaoLoi,
  type BoSung,
  type DeXuat,
  type KhoaMuc3,
  type UngVien,
  trinhDoHienThi,
} from "@/lib/kieu";
import { taoPhieuDeXuat, xuatPhieuDeXuat } from "@/lib/xuatWord";
import { TIEU_CHI_DG, dienMauDanhGia } from "@/lib/mauDanhGia";
import { taiDanhSachDeXuat } from "@/lib/xuatExcel";
import { capNhatDeXuat } from "@/lib/duyet";
import { nhan, nutChinh, nutNho, nutPhu, o, oLoi, oNho } from "@/lib/ui";
import HangCoGian from "@/components/HangCoGian";
import Modal from "@/components/Modal";
import XemTruocWord from "@/components/XemTruocWord";
import ThongBaoChuyen, { type ThongBao } from "@/components/ThongBaoChuyen";
import TruongUV, { formTuUV, payloadTuForm, type FormUV } from "@/components/TruongUV";

type FormDX = {
  vi_tri: string;
  phong_ban: string;
  don_vi: string;
  uu_diem: string; // "Nhận xét và đánh giá" (đã gộp Ưu điểm + Hạn chế cũ), lưu ở cột uu_diem
  muc_luong: string;
  don_vi_tinh: string;
  anh_the: string;
  nguoi_de_xuat: string;
  bo_sung: BoSung;
  tinh_trang: string;
  ly_do_tra: string;
};

function formTuDX(d: DeXuat | null): FormDX {
  return {
    vi_tri: d?.vi_tri ?? "",
    phong_ban: d?.phong_ban ?? "",
    don_vi: d?.don_vi ?? "",
    uu_diem: danhGiaGop({ uu_diem: d?.uu_diem ?? null, han_che: d?.han_che ?? null }),
    muc_luong: d?.muc_luong ?? "",
    don_vi_tinh: d?.don_vi_tinh ?? "VNĐ",
    anh_the: d?.anh_the ?? "",
    nguoi_de_xuat: d?.nguoi_de_xuat ?? "",
    // Ô mới của phiếu có giá trị mặc định (như mẫu Word); 9 tiêu chí đánh giá được điền sẵn văn bản mẫu
    bo_sung: {
      ly_do_tuyen: LY_DO_TUYEN_MD,
      loai_tuyen: LOAI_TUYEN_MD,
      nv_nam: String(new Date().getFullYear()),
      ...dienMauDanhGia(d?.bo_sung),
    },
    tinh_trang: d?.tinh_trang ?? "Chưa trình",
    ly_do_tra: d?.ly_do_tra ?? "",
  };
}

// Thu nhỏ ảnh thẻ (cạnh dài tối đa 480px) để lưu nhẹ trong cơ sở dữ liệu
function docAnhThe(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const ti = Math.min(1, 480 / Math.max(img.width, img.height));
      const w = Math.round(img.width * ti);
      const h = Math.round(img.height * ti);
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Không xử lý được ảnh"));
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Không đọc được file ảnh"));
    };
    img.src = url;
  });
}

// Bố cục bảng trên màn hình lớn; màn hình nhỏ tự chuyển thành thẻ xếp dọc
const LUOI = "xl:grid xl:grid-cols-[80px_1.1fr_1.2fr_1.5fr_1.3fr_170px] xl:gap-3";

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

export default function TrangDeXuat() {
  const { kqPV } = useCauHinh();
  const [ds, setDs] = useState<UngVien[]>([]);
  const [dxs, setDxs] = useState<DeXuat[]>([]);
  const [lan, setLan] = useState(0);
  const [loi, setLoi] = useState("");
  const [tim, setTim] = useState("");
  const [loc, setLoc] = useState("");
  const [locTT, setLocTT] = useState("");
  const [mo, setMo] = useState<UngVien | null>(null);
  const [epMuc3, setEpMuc3] = useState(false); // mở form ở chế độ "phải nhập đủ mục 3"
  const [moLyDo, setMoLyDo] = useState<{ uv: UngVien; dx: DeXuat } | null>(null);
  const [xem, setXem] = useState<{ bytes: Uint8Array; tenFile: string } | null>(null);
  const [tb, setTb] = useState<ThongBao | null>(null); // thông báo "đã chuyển hồ sơ sang Hồ sơ đã duyệt"

  const taiLai = () => setLan((l) => l + 1);

  useEffect(() => {
    (async () => {
      const [a, b] = await Promise.all([
        supabase
          .from("ung_vien")
          .select("*")
          .eq("ket_qua_pv", DAT_PV)
          .order("ngay_ung_tuyen", { ascending: false }),
        supabase.from("de_xuat").select("*"),
      ]);
      if (a.error) setLoi(thongBaoLoi(a.error.message));
      else if (b.error) setLoi(thongBaoLoi(b.error.message));
      else {
        setLoi("");
        setDs((a.data ?? []) as UngVien[]);
        setDxs((b.data ?? []) as DeXuat[]);
      }
    })();
  }, [lan]);

  const dxTheoUV = useMemo(() => {
    const m = new Map<string, DeXuat>();
    for (const d of dxs) m.set(d.ung_vien_id, d);
    return m;
  }, [dxs]);

  // Hồ sơ "Đã duyệt" đã chuyển sang mục "Hồ sơ đã duyệt": không hiện ở đây nữa
  const dsMuc = ds.filter((u) => dxTheoUV.get(u.id)?.tinh_trang !== DA_DUYET);
  const soDaDuyet = ds.length - dsMuc.length;

  const k = tim.trim().toLowerCase();
  const hienThi = dsMuc.filter((u) => {
    const d = dxTheoUV.get(u.id);
    if (loc === "da" && !d) return false;
    if (loc === "chua" && d) return false;
    if (locTT && (!d || (d.tinh_trang ?? "Chưa trình") !== locTT)) return false;
    if (k && ![u.ho_ten, u.ma_uv, u.sdt].some((x) => (x ?? "").toLowerCase().includes(k)))
      return false;
    return true;
  });

  async function xuatNhanh(u: UngVien, d: DeXuat) {
    // Mục 3 phải nhập đủ mới được xuất Word: thiếu thì mở form để bổ sung
    const thieu = mucBoSungThieu(u.gioi_tinh || d.bo_sung?.gioi_tinh, d.bo_sung, d.nguoi_de_xuat);
    if (thieu.length > 0) {
      setEpMuc3(true);
      setMo(u);
      return;
    }
    try {
      await xuatPhieuDeXuat(u, d);
    } catch (e) {
      setLoi(e instanceof Error ? e.message : "Không xuất được file Word");
    }
  }

  async function xemNhanh(u: UngVien, d: DeXuat) {
    try {
      setXem(await taoPhieuDeXuat(u, d));
    } catch (e) {
      setLoi(e instanceof Error ? e.message : "Không tạo được bản xem trước");
    }
  }

  async function taiExcel() {
    try {
      await taiDanhSachDeXuat(hienThi.map((u) => ({ uv: u, dx: dxTheoUV.get(u.id) ?? null })));
    } catch (e) {
      setLoi(e instanceof Error ? e.message : "Không tạo được file Excel");
    }
  }

  // Đưa hồ sơ về lại Quản lý ứng viên (bỏ kết quả "Đạt phỏng vấn"); đề xuất đã lập vẫn giữ nguyên
  async function traVe(u: UngVien) {
    if (
      !confirm(
        `Trả hồ sơ ${u.ho_ten} về mục Quản lý ứng viên?\nHồ sơ sẽ không còn ở danh sách này. Đề xuất đã lập vẫn được giữ lại và hiện lại nếu hồ sơ được đặt lại kết quả “${DAT_PV}” ở mục Lịch phỏng vấn ứng viên.`
      )
    )
      return;
    const { error } = await supabase.from("ung_vien").update({ ket_qua_pv: null }).eq("id", u.id);
    if (error) setLoi(thongBaoLoi(error.message));
    else taiLai();
  }

  // Hoàn tác việc duyệt: trả tình trạng (và lý do bị trả nếu có) về như trước khi duyệt
  function taoHoanTacDuyet(ungVienId: string, tt: string, lyDo: string | null) {
    return async () => {
      const { error } = await capNhatDeXuat(ungVienId, { tinh_trang: tt, ly_do_tra: lyDo }, null);
      if (error) {
        setLoi(thongBaoLoi(error.message));
        return;
      }
      setTb(null);
      taiLai();
    };
  }

  // Báo cho người dùng biết hồ sơ vừa "biến mất" khỏi danh sách là đã sang mục Hồ sơ đã duyệt
  function baoDuyet(ten: string, ungVienId: string, ttCu: string, lyDoCu: string | null) {
    setTb({
      noiDung: `Đã duyệt hồ sơ ${ten} — hồ sơ đã chuyển sang mục Hồ sơ đã duyệt.`,
      lienKet: { href: "/ho-so-da-duyet", chu: "Mở Hồ sơ đã duyệt" },
      hoanTac: taoHoanTacDuyet(ungVienId, ttCu, lyDoCu),
    });
  }

  async function doiTinhTrang(u: UngVien, d: DeXuat, v: string) {
    if (v === TRA_HO_SO) {
      setMoLyDo({ uv: u, dx: d }); // hỏi lý do trước khi lưu
      return;
    }
    if (v === DA_DUYET) {
      const bayGio = new Date().toISOString();
      const { error } = await capNhatDeXuat(
        u.id,
        { tinh_trang: DA_DUYET, ly_do_tra: null, updated_at: bayGio },
        bayGio
      );
      if (error) {
        setLoi(thongBaoLoi(error.message));
        return;
      }
      baoDuyet(u.ho_ten, u.id, d.tinh_trang ?? "Chưa trình", d.ly_do_tra);
      taiLai();
      return;
    }
    const { error } = await supabase
      .from("de_xuat")
      .update({ tinh_trang: v, ly_do_tra: null })
      .eq("id", d.id);
    if (error) setLoi(thongBaoLoi(error.message));
    else taiLai();
  }

  return (
    <div className="space-y-4 xl:flex xl:h-[calc(100vh-3rem)] xl:flex-col xl:gap-4 xl:space-y-0">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">QUẢN LÝ ĐỀ XUẤT TUYỂN DỤNG</h1>
        <button className={nutPhu} onClick={taiExcel} disabled={hienThi.length === 0}>
          Tải danh sách Excel ({hienThi.length})
        </button>
      </div>
      <p className="shrink-0 text-sm text-gray-600">
        Hồ sơ ứng viên khi được đặt kết quả <b>{DAT_PV}</b> ở mục Lịch phỏng vấn ứng viên sẽ tự động chuyển sang đây.
        Muốn đưa hồ sơ về lại Quản lý ứng viên thì bấm “Trả về Quản lý ứng viên” ở cột Thao tác (đề xuất đã lập vẫn được giữ).
        Khi chọn tình trạng hồ sơ là <b>{DA_DUYET}</b>, hồ sơ sẽ chuyển sang mục “Hồ sơ đã duyệt”.
      </p>

      <ThongBaoChuyen tb={tb} dat={setTb} />

      <div className="grid shrink-0 grid-cols-1 gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-3">
        <div>
          <label className={nhan}>Tìm nhanh</label>
          <input
            className={o}
            placeholder="Tên, SĐT, mã UV..."
            value={tim}
            onChange={(e) => setTim(e.target.value)}
          />
        </div>
        <div>
          <label className={nhan}>Lập đề xuất</label>
          <select className={o} value={loc} onChange={(e) => setLoc(e.target.value)}>
            <option value="">Tất cả</option>
            <option value="chua">Chưa lập đề xuất</option>
            <option value="da">Đã lập đề xuất</option>
          </select>
        </div>
        <div>
          <label className={nhan}>Tình trạng hồ sơ</label>
          <select className={o} value={locTT} onChange={(e) => setLocTT(e.target.value)}>
            <option value="">Tất cả</option>
            {TINH_TRANG_HS.filter((t) => t !== DA_DUYET).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <span className="text-sm text-gray-600">
            Hiển thị {hienThi.length} / {dsMuc.length} hồ sơ
          </span>
          {soDaDuyet > 0 && (
            <span className="ml-3 text-xs text-gray-500">
              Đã chuyển khỏi danh sách này: {soDaDuyet} hồ sơ Đã duyệt (
              <Link className="text-green-700 underline" href="/ho-so-da-duyet">
                Hồ sơ đã duyệt
              </Link>
              )
            </span>
          )}
        </div>
      </div>

      {loi && <p className="shrink-0 text-sm text-red-600">{loi}</p>}

      {/* Vùng cuộn: tiêu đề cột dính trên cùng, bộ lọc ở trên luôn hiện */}
      <div className="xl:min-h-0 xl:flex-1 xl:overflow-auto">
      <div className="space-y-3">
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
        <div>Tình trạng hồ sơ</div>
        <div>Thao tác</div>
      </div>

      {hienThi.map((u) => {
        const d = dxTheoUV.get(u.id) ?? null;
        const tt = d?.tinh_trang ?? "Chưa trình";
        return (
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
              {d ? (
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
              ) : (
                <p className="text-amber-700">Chưa lập đề xuất</p>
              )}
            </Cot>
            <Cot ten="Tình trạng hồ sơ">
              {d ? (
                <div className="space-y-1">
                  <select
                    className={oNho}
                    value={tt}
                    onChange={(e) => doiTinhTrang(u, d, e.target.value)}
                  >
                    {TINH_TRANG_HS.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  {tt === TRA_HO_SO && (
                    <div className="rounded-lg bg-red-50 p-2 text-xs text-red-800">
                      <p>Lý do: {d.ly_do_tra || "(chưa nhập)"}</p>
                      <button
                        className={nutNho + " mt-1"}
                        onClick={() => setMoLyDo({ uv: u, dx: d })}
                      >
                        Sửa lý do
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-gray-400">Lập đề xuất trước</p>
              )}
            </Cot>
            <Cot ten="Thao tác">
              <div className="flex flex-wrap gap-2 xl:grid xl:grid-cols-2 xl:gap-1">
                <button
                  className={nutChinh + " xl:col-span-2 xl:rounded xl:px-2 xl:py-1 xl:text-xs"}
                  onClick={() => {
                    setEpMuc3(false);
                    setMo(u);
                  }}
                >
                  {d ? "Sửa đề xuất" : "Lập đề xuất"}
                </button>
                {d && (
                  <button
                    className={nutPhu + " xl:rounded xl:px-2 xl:py-1 xl:text-xs"}
                    onClick={() => xemNhanh(u, d)}
                  >
                    Xem trước
                  </button>
                )}
                {d && (
                  <button
                    className={nutPhu + " xl:rounded xl:px-2 xl:py-1 xl:text-xs"}
                    onClick={() => xuatNhanh(u, d)}
                  >
                    Xuất Word
                  </button>
                )}
                <button
                  type="button"
                  className="text-left text-xs text-gray-500 underline hover:text-red-600 xl:col-span-2 xl:text-[11px] xl:leading-3"
                  onClick={() => traVe(u)}
                >
                  ↩ Trả về Quản lý ứng viên
                </button>
              </div>
            </Cot>
          </HangCoGian>
        );
      })}

      {hienThi.length === 0 && (
        <p className="py-8 text-center text-gray-500">
          Không có ứng viên phù hợp.
        </p>
      )}
      </div>
      </div>

      {mo && (
        <FormDeXuat
          uv={mo}
          dx={dxTheoUV.get(mo.id) ?? null}
          kqPV={kqPV}
          epMuc3={epMuc3}
          goiY={{
            don_vi: dxs.map((x) => x.don_vi ?? ""),
            phong_ban: dxs.map((x) => x.phong_ban ?? ""),
            vi_tri: dxs.map((x) => x.vi_tri ?? ""),
          }}
          dong={() => {
            setMo(null);
            setEpMuc3(false);
          }}
          xong={(daDuyet) => {
            if (daDuyet) {
              const truoc = dxTheoUV.get(mo.id);
              baoDuyet(mo.ho_ten, mo.id, truoc?.tinh_trang ?? "Chưa trình", truoc?.ly_do_tra ?? null);
            }
            setMo(null);
            setEpMuc3(false);
            taiLai();
          }}
        />
      )}

      {xem && (
        <XemTruocWord bytes={xem.bytes} tenFile={xem.tenFile} dong={() => setXem(null)} />
      )}

      {moLyDo && (
        <FormLyDo
          uv={moLyDo.uv}
          dx={moLyDo.dx}
          dong={() => setMoLyDo(null)}
          xong={() => {
            setMoLyDo(null);
            taiLai();
          }}
        />
      )}
    </div>
  );
}

// Cửa sổ nhập lý do khi hồ sơ bị trả
function FormLyDo({
  uv,
  dx,
  dong,
  xong,
}: {
  uv: UngVien;
  dx: DeXuat;
  dong: () => void;
  xong: () => void;
}) {
  const [lyDo, setLyDo] = useState(dx.ly_do_tra ?? "");
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);

  async function gui(e: React.FormEvent) {
    e.preventDefault();
    setDang(true);
    setLoi("");
    const { error } = await supabase
      .from("de_xuat")
      .update({ tinh_trang: TRA_HO_SO, ly_do_tra: lyDo.trim() || null })
      .eq("id", dx.id);
    setDang(false);
    if (error) {
      setLoi(thongBaoLoi(error.message));
      return;
    }
    xong();
  }

  return (
    <Modal tieuDe={"Hồ sơ bị trả — " + uv.ho_ten} dong={dong}>
      <form onSubmit={gui} className="space-y-3">
        <div>
          <label className={nhan}>Lý do bị trả hồ sơ</label>
          <textarea
            className={o}
            rows={3}
            value={lyDo}
            onChange={(e) => setLyDo(e.target.value)}
            placeholder="Nhập lý do hồ sơ bị trả lại"
          />
        </div>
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

const duy = (a: string[]) => Array.from(new Set(a.filter((x) => x.trim())));

// Nhóm ô chọn một (radio) xếp ngang
function NhomChon({
  ten,
  ds,
  gia,
  chon,
}: {
  ten: string;
  ds: string[];
  gia: string;
  chon: (t: string) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ten}
      className="flex flex-wrap gap-x-6 gap-y-2 rounded-lg border border-gray-300 bg-white px-3 py-2"
    >
      {ds.map((t) => (
        <label key={t} className="flex cursor-pointer items-center gap-2 text-sm text-gray-900">
          <input
            type="radio"
            name={ten}
            value={t}
            checked={gia === t}
            onChange={() => chon(t)}
            className="h-4 w-4 accent-green-700"
          />
          {t}
        </label>
      ))}
    </div>
  );
}

// Số dòng hiển thị gần đúng của một ô nhận xét (dòng dài tự xuống dòng), để ô vừa đủ cao
function soDongO(v: string): number {
  const n = v
    .split("\n")
    .reduce((a, d) => a + Math.max(1, Math.ceil(d.length / 80)), 0);
  return Math.min(8, Math.max(2, n));
}

function FormDeXuat({
  uv,
  dx,
  kqPV,
  goiY,
  epMuc3,
  dong,
  xong,
}: {
  uv: UngVien;
  dx: DeXuat | null;
  kqPV: string[];
  goiY: { don_vi: string[]; phong_ban: string[]; vi_tri: string[] };
  epMuc3: boolean; // true: mở từ nút "Xuất Word" ở danh sách nhưng mục 3 chưa đủ
  dong: () => void;
  xong: (daDuyet: boolean) => void; // daDuyet = true: vừa lưu với tình trạng "Đã duyệt" (hồ sơ sang mục Hồ sơ đã duyệt)
}) {
  // Giới tính lấy từ hồ sơ ứng viên; hồ sơ chưa có thì dùng giá trị cũ từng nhập trong phiếu
  const [fUV, setFUV] = useState<FormUV>(() => {
    const x = formTuUV(uv);
    if (!x.gioi_tinh && dx?.bo_sung?.gioi_tinh) x.gioi_tinh = dx.bo_sung.gioi_tinh;
    return x;
  });
  const [f, setF] = useState<FormDX>(formTuDX(dx));
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);
  const [xem, setXem] = useState<{ bytes: Uint8Array; tenFile: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const muc3Ref = useRef<HTMLDetailsElement>(null);

  // Mục 3: các ô còn trống. Phải trống hết (= đủ) mới được xuất Word.
  const thieu = mucBoSungThieu(fUV.gioi_tinh, f.bo_sung, f.nguoi_de_xuat);
  const [daThu, setDaThu] = useState(epMuc3); // đã bấm xuất Word khi chưa đủ -> hiện viền đỏ
  const [moMuc3, setMoMuc3] = useState(epMuc3 || thieu.length > 0);
  const baoThieu = daThu && thieu.length > 0;

  // Mở từ danh sách vì thiếu mục 3: cuộn tới mục 3 cho người dùng thấy ngay
  useEffect(() => {
    if (!epMuc3) return;
    const t = setTimeout(() => muc3Ref.current?.scrollIntoView({ block: "start" }), 80);
    return () => clearTimeout(t);
  }, [epMuc3]);

  const oMuc = (k: KhoaMuc3) => (daThu && thieu.includes(k) ? oLoi : o);
  const nhMuc = (ten: string) => (
    <label className={nhan}>
      {ten} <span className="text-red-600">*</span>
    </label>
  );

  // Ô trên form hợp lệ chưa (họ tên, ô ngày gõ dở...)
  function kiemTraForm(): boolean {
    if (!fUV.ho_ten.trim()) {
      setLoi("Họ tên ứng viên không được để trống");
      return false;
    }
    if (formRef.current && !formRef.current.reportValidity()) return false;
    return true;
  }

  // Chỉ cho xuất Word khi mục 3 đã đủ; thiếu thì mở mục 3, tô đỏ các ô còn trống
  function kiemTraMuc3(): boolean {
    if (thieu.length === 0) return true;
    setDaThu(true);
    setMoMuc3(true);
    setTimeout(
      () => muc3Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      60
    );
    return false;
  }

  const c =
    (k: keyof FormDX) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setF({ ...f, [k]: e.target.value });
  const b =
    (k: keyof BoSung) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setF({ ...f, bo_sung: { ...f.bo_sung, [k]: e.target.value } });

  // Giá trị cũ (gõ tay trước đây) không nằm trong danh sách thì vẫn hiện thêm để không bị mất
  const honNhanCu = (f.bo_sung.gia_dinh ?? "").trim();
  const honNhanDs = honNhanCu && !HON_NHAN.includes(honNhanCu) ? [...HON_NHAN, honNhanCu] : HON_NHAN;

  // Khôi phục văn bản mẫu của một tiêu chí (hoặc tất cả) trong phiếu đánh giá
  function khoiPhucMau(khoa?: (typeof TIEU_CHI_DG)[number]["khoa"]) {
    const mau: BoSung = {};
    for (const t of TIEU_CHI_DG) if (!khoa || t.khoa === khoa) mau[t.khoa] = t.mau;
    setF({ ...f, bo_sung: { ...f.bo_sung, ...mau } });
  }

  async function chonAnh(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setF({ ...f, anh_the: await docAnhThe(file) });
      setLoi("");
    } catch (err) {
      setLoi(err instanceof Error ? err.message : "Không đọc được ảnh");
    }
  }

  function layDuDX() {
    return {
      vi_tri: f.vi_tri.trim() || null,
      phong_ban: f.phong_ban.trim() || null,
      don_vi: f.don_vi.trim() || null,
      uu_diem: f.uu_diem.trim() || null,
      han_che: null, // đã gộp vào uu_diem ("Nhận xét và đánh giá")
      muc_luong: f.muc_luong.trim() || null,
      don_vi_tinh: f.don_vi_tinh || null,
      anh_the: f.anh_the || null,
      nguoi_de_xuat: f.nguoi_de_xuat.trim() || null,
      bo_sung: f.bo_sung,
      tinh_trang: f.tinh_trang || "Chưa trình",
      ly_do_tra: f.tinh_trang === TRA_HO_SO ? f.ly_do_tra.trim() || null : null,
    };
  }

  async function xemTruoc() {
    if (!kiemTraForm()) return;
    setDang(true);
    setLoi("");
    try {
      setXem(
        await taoPhieuDeXuat(
          { ...uv, ...payloadTuForm(fUV, true) } as UngVien,
          layDuDX() as Omit<DeXuat, "id" | "ung_vien_id">
        )
      );
    } catch (err) {
      setLoi(err instanceof Error ? err.message : "Không tạo được bản xem trước");
    }
    setDang(false);
  }

  async function luu(xuat: boolean) {
    if (!kiemTraForm()) return;
    if (xuat && !kiemTraMuc3()) return; // thiếu mục 3: không lưu, không xuất
    setDang(true);
    setLoi("");
    // Không ghi lại kết quả phỏng vấn của hồ sơ: vị trí hồ sơ chỉ đổi ở Lịch phỏng vấn / nút "Trả về Quản lý ứng viên"
    const duUV = payloadTuForm(fUV, true);
    const e1 = await supabase.from("ung_vien").update(duUV).eq("id", uv.id);
    if (e1.error) {
      setDang(false);
      setLoi(thongBaoLoi(e1.error.message));
      return;
    }
    const duDX = layDuDX();
    const bayGio = new Date().toISOString();
    const daDuyet = duDX.tinh_trang === DA_DUYET;
    // Cột ngay_duyet chỉ gửi khi cần (duyệt, hoặc gỡ ngày duyệt cũ) để việc lưu phiếu không phụ thuộc vào file SQL bổ sung
    const kemNgay: Record<string, unknown> = daDuyet
      ? { ngay_duyet: bayGio }
      : dx?.ngay_duyet
        ? { ngay_duyet: null }
        : {};
    const ghi = (them: Record<string, unknown>) =>
      supabase
        .from("de_xuat")
        .upsert(
          { ung_vien_id: uv.id, ...duDX, ...them, updated_at: bayGio },
          { onConflict: "ung_vien_id" }
        );
    let e2 = await ghi(kemNgay);
    if (e2.error && "ngay_duyet" in kemNgay && thieuCotNgayDuyet(e2.error.message)) {
      e2 = await ghi({}); // chưa chạy file SQL: vẫn lưu, ngày duyệt lấy theo ngày cập nhật phiếu
    }
    if (e2.error) {
      setDang(false);
      setLoi(thongBaoLoi(e2.error.message));
      return;
    }
    if (xuat) {
      try {
        await xuatPhieuDeXuat({ ...uv, ...duUV } as UngVien, duDX as Omit<DeXuat, "id" | "ung_vien_id">);
      } catch (err) {
        setDang(false);
        setLoi(
          "Đã lưu, nhưng chưa xuất được Word: " +
            (err instanceof Error ? err.message : "lỗi không rõ")
        );
        return;
      }
    }
    setDang(false);
    xong(daDuyet);
  }

  return (
    <Modal tieuDe={"Đề xuất tuyển dụng — " + uv.ho_ten} dong={dong} rong>
      <form ref={formRef} onSubmit={(e) => e.preventDefault()} className="space-y-5">
        <section className="space-y-3">
          <h3 className="font-semibold text-green-800">1. Thông tin ứng viên (có thể chỉnh sửa)</h3>
          <TruongUV f={fUV} set={setFUV} kqPV={kqPV} hienKQPV={false} hienGioiTinh={false} />
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold text-green-800">2. Nội dung đề xuất</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={nhan}>Vị trí tuyển dụng *</label>
              <input className={o} list="gy-vi-tri" value={f.vi_tri} onChange={c("vi_tri")} />
            </div>
            <div>
              <label className={nhan}>Phòng ban</label>
              <input className={o} list="gy-phong-ban" value={f.phong_ban} onChange={c("phong_ban")} />
            </div>
            <div>
              <label className={nhan}>Đơn vị / Xí nghiệp</label>
              <input className={o} list="gy-don-vi" value={f.don_vi} onChange={c("don_vi")} />
            </div>
            <div className="sm:col-span-2">
              <label className={nhan}>Lý do tuyển dụng</label>
              <NhomChon
                ten="Lý do tuyển dụng"
                ds={LY_DO_TUYEN}
                gia={f.bo_sung.ly_do_tuyen ?? LY_DO_TUYEN_MD}
                chon={(t) => setF({ ...f, bo_sung: { ...f.bo_sung, ly_do_tuyen: t } })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={nhan}>Tuyển dụng NS</label>
              <NhomChon
                ten="Tuyển dụng NS"
                ds={LOAI_TUYEN}
                gia={f.bo_sung.loai_tuyen ?? LOAI_TUYEN_MD}
                chon={(t) => setF({ ...f, bo_sung: { ...f.bo_sung, loai_tuyen: t } })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={nhan}>Nhận xét và đánh giá</label>
              <textarea
                className={o}
                rows={4}
                value={f.uu_diem}
                onChange={c("uu_diem")}
                placeholder={"Mỗi ý một dòng. Ví dụ:\nThái độ tích cực, nhanh nhẹn\nCần đào tạo thêm về quy trình thực tiễn"}
              />
              <p className="mt-1 text-xs text-gray-500">
                Ưu điểm và nhược điểm viết chung ở đây, mỗi ý một dòng. Khi xuất Word, chương trình tự thêm dấu “+” ở đầu mỗi dòng. Phiếu in vừa khoảng 8 dòng chữ (4 ý dài hoặc 8 ý ngắn); dài hơn thì phần ký tên bị đẩy sang trang sau.
              </p>
            </div>
            <div>
              <label className={nhan}>Mức lương</label>
              <input className={o} value={f.muc_luong} onChange={c("muc_luong")} placeholder="8.000.000" />
            </div>
            <div>
              <label className={nhan}>Đơn vị tính</label>
              <select className={o} value={f.don_vi_tinh} onChange={c("don_vi_tinh")}>
                <option>VNĐ</option>
                <option>LAK</option>
                <option>USD</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={nhan}>Ngày nhận việc dự kiến</label>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-gray-600">…/</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  inputMode="numeric"
                  aria-label="Tháng nhận việc dự kiến"
                  placeholder="Tháng"
                  className="w-24 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                  value={f.bo_sung.nv_thang ?? ""}
                  onChange={b("nv_thang")}
                />
                <span className="text-sm text-gray-600">/</span>
                <input
                  type="number"
                  min={2000}
                  max={2100}
                  inputMode="numeric"
                  aria-label="Năm nhận việc dự kiến"
                  placeholder="Năm"
                  className="w-28 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                  value={f.bo_sung.nv_nam ?? ""}
                  onChange={b("nv_nam")}
                />
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Chỉ nhập tháng và năm; phần ngày để trống (hiện “…”) để điền tay khi ký. Ví dụ: …/11/2026.
              </p>
            </div>
            <div className="sm:col-span-2">
              <label className={nhan}>Tình trạng hồ sơ</label>
              <select className={o} value={f.tinh_trang} onChange={c("tinh_trang")}>
                {TINH_TRANG_HS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              {f.tinh_trang === DA_DUYET && (
                <p className="mt-1 text-xs text-green-800">
                  Khi lưu, hồ sơ sẽ chuyển sang mục “Hồ sơ đã duyệt” (không còn hiện ở danh sách này).
                </p>
              )}
            </div>
            {f.tinh_trang === TRA_HO_SO && (
              <div className="sm:col-span-2">
                <label className={nhan}>Lý do bị trả hồ sơ</label>
                <textarea
                  className={o}
                  rows={2}
                  value={f.ly_do_tra}
                  onChange={c("ly_do_tra")}
                  placeholder="Nhập lý do hồ sơ bị trả lại"
                />
              </div>
            )}
            <div className="sm:col-span-2">
              <label className={nhan}>Ảnh thẻ (tải từ máy)</label>
              <input type="file" accept="image/*" onChange={chonAnh} className="text-sm" />
              {f.anh_the && (
                <div className="mt-2 flex items-end gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.anh_the} alt="Ảnh thẻ" className="h-32 rounded border" />
                  <button
                    type="button"
                    className={nutNho}
                    onClick={() => setF({ ...f, anh_the: "" })}
                  >
                    Bỏ ảnh
                  </button>
                </div>
              )}
            </div>
          </div>
          <datalist id="gy-vi-tri">
            {duy(goiY.vi_tri).map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
          <datalist id="gy-phong-ban">
            {duy(goiY.phong_ban).map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
          <datalist id="gy-don-vi">
            {duy(goiY.don_vi).map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </section>

        <details
          ref={muc3Ref}
          open={moMuc3}
          onToggle={(e) => setMoMuc3((e.currentTarget as HTMLDetailsElement).open)}
          className={"rounded-lg border p-3 " + (baoThieu ? "border-red-400" : "border-gray-200")}
        >
          <summary className="cursor-pointer font-semibold text-green-800">
            3. Thông tin bổ sung cho phiếu{" "}
            <span className="font-medium text-red-600">(bắt buộc nhập đủ trước khi xuất Word)</span>
            {thieu.length > 0 ? (
              <span className="ml-2 text-xs font-medium text-red-600">
                Còn thiếu {thieu.length}/{MUC_3.length} mục
              </span>
            ) : (
              <span className="ml-2 text-xs font-medium text-green-700">Đã nhập đủ</span>
            )}
          </summary>

          {baoThieu && (
            <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">
              Chưa thể xuất Word vì mục 3 còn thiếu: {thieu.map(nhanMuc3).join(", ")}.
            </p>
          )}

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              {nhMuc("Giới tính")}
              <select
                className={oMuc("gioi_tinh")}
                value={fUV.gioi_tinh}
                onChange={(e) => setFUV({ ...fUV, gioi_tinh: e.target.value })}
              >
                <option value="">— Chọn —</option>
                {GIOI_TINH.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              {nhMuc("Nơi sinh")}
              <input className={oMuc("noi_sinh")} value={f.bo_sung.noi_sinh ?? ""} onChange={b("noi_sinh")} />
            </div>
            <div>
              {nhMuc("Quê quán")}
              <input className={oMuc("que_quan")} value={f.bo_sung.que_quan ?? ""} onChange={b("que_quan")} />
            </div>
            <div>
              {nhMuc("Số CCCD / hộ chiếu")}
              <input className={oMuc("cccd_so")} value={f.bo_sung.cccd_so ?? ""} onChange={b("cccd_so")} />
            </div>
            <div>
              {nhMuc("Ngày cấp")}
              <input
                className={oMuc("cccd_ngay")}
                value={f.bo_sung.cccd_ngay ?? ""}
                onChange={b("cccd_ngay")}
                placeholder="dd/mm/yyyy"
              />
            </div>
            <div>
              {nhMuc("Nơi cấp")}
              <input className={oMuc("cccd_noi")} value={f.bo_sung.cccd_noi ?? ""} onChange={b("cccd_noi")} />
            </div>

            <div className="sm:col-span-2">
              {nhMuc("Tình trạng hôn nhân")}
              <div
                role="radiogroup"
                aria-label="Tình trạng hôn nhân"
                className={
                  "flex flex-wrap gap-x-6 gap-y-2 rounded-lg border px-3 py-2 " +
                  (daThu && thieu.includes("gia_dinh")
                    ? "border-red-500 bg-red-50"
                    : "border-gray-300 bg-white")
                }
              >
                {honNhanDs.map((t) => (
                  <label key={t} className="flex cursor-pointer items-center gap-2 text-sm text-gray-900">
                    <input
                      type="radio"
                      name="hon-nhan"
                      value={t}
                      checked={f.bo_sung.gia_dinh === t}
                      onChange={() => setF({ ...f, bo_sung: { ...f.bo_sung, gia_dinh: t } })}
                      className="h-4 w-4 accent-green-700"
                    />
                    {t}
                    {!HON_NHAN.includes(t) && <span className="text-xs text-gray-500">(giá trị cũ)</span>}
                  </label>
                ))}
              </div>
            </div>

            <div>
              {nhMuc("Số con")}
              <input
                className={oMuc("so_con")}
                value={f.bo_sung.so_con ?? ""}
                onChange={b("so_con")}
                placeholder="Nhập 0 nếu chưa có con"
              />
            </div>
            <div>
              {nhMuc("Chiều cao (cm)")}
              <input className={oMuc("chieu_cao")} value={f.bo_sung.chieu_cao ?? ""} onChange={b("chieu_cao")} />
            </div>
            <div>
              {nhMuc("Cân nặng (kg)")}
              <input className={oMuc("can_nang")} value={f.bo_sung.can_nang ?? ""} onChange={b("can_nang")} />
            </div>
            <div className="sm:col-span-2">
              {nhMuc("Nơi ở")}
              <input className={oMuc("noi_o")} value={f.bo_sung.noi_o ?? ""} onChange={b("noi_o")} />
            </div>
            <div className="sm:col-span-2">
              {nhMuc("Nơi làm việc chính")}
              <input
                className={oMuc("noi_lam_viec")}
                value={f.bo_sung.noi_lam_viec ?? ""}
                onChange={b("noi_lam_viec")}
              />
            </div>
            <div>
              {nhMuc("Người phỏng vấn 1 (họ tên - chức vụ)")}
              <input className={oMuc("nguoi_pv_1")} value={f.bo_sung.nguoi_pv_1 ?? ""} onChange={b("nguoi_pv_1")} />
            </div>
            <div>
              {nhMuc("Người phỏng vấn 2 (họ tên - chức vụ)")}
              <input className={oMuc("nguoi_pv_2")} value={f.bo_sung.nguoi_pv_2 ?? ""} onChange={b("nguoi_pv_2")} />
            </div>
            <div className="sm:col-span-2">
              {nhMuc("Người đề xuất (Giám đốc XN) — in ở cuối phiếu")}
              <input className={oMuc("nguoi_de_xuat")} value={f.nguoi_de_xuat} onChange={c("nguoi_de_xuat")} />
            </div>
          </div>
        </details>

        <details open className="rounded-lg border border-gray-200 p-3">
          <summary className="cursor-pointer font-semibold text-green-800">
            4. Phiếu đánh giá ứng viên{" "}
            <span className="font-medium text-gray-600">(trang 2 của phiếu)</span>
          </summary>
          <p className="mt-3 text-sm text-gray-600">
            Mỗi tiêu chí đã có sẵn văn bản mẫu. Muốn đổi tiêu chí nào thì sửa trực tiếp chữ trong ô đó; bấm “Khôi
            phục mẫu” để quay lại văn bản gốc. “Mức lương đề xuất” và “Ngày nhận việc dự kiến” của phiếu tự lấy
            từ mục 2; kết quả luôn ghi “Đạt”.
          </p>
          <div className="mt-3 space-y-3">
            {TIEU_CHI_DG.map((t) => {
              const v = f.bo_sung[t.khoa] ?? t.mau;
              return (
                <div key={t.khoa}>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor={"dg-" + t.khoa}>
                      {t.stt ? t.stt + ". " : ""}
                      {t.nhan}
                    </label>
                    {v !== t.mau && (
                      <button type="button" className={nutNho} onClick={() => khoiPhucMau(t.khoa)}>
                        Khôi phục mẫu
                      </button>
                    )}
                  </div>
                  <textarea
                    id={"dg-" + t.khoa}
                    className={o}
                    rows={soDongO(v)}
                    value={v}
                    onChange={(e) =>
                      setF({ ...f, bo_sung: { ...f.bo_sung, [t.khoa]: e.target.value } })
                    }
                  />
                </div>
              );
            })}
          </div>
          <button type="button" className={nutPhu + " mt-3"} onClick={() => khoiPhucMau()}>
            Khôi phục tất cả văn bản mẫu
          </button>
        </details>

        {xem && (
          <XemTruocWord bytes={xem.bytes} tenFile={xem.tenFile} dong={() => setXem(null)} />
        )}

        {loi && <p className="text-sm text-red-600">{loi}</p>}
        {baoThieu && (
          <p className="text-sm text-red-600">
            Chưa xuất được Word: mục 3 còn thiếu {thieu.length} thông tin (các ô viền đỏ). Hãy nhập đủ rồi
            bấm lại, hoặc bấm &quot;Lưu&quot; để lưu tạm.
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={dong} className={nutPhu}>
            Hủy
          </button>
          <button type="button" disabled={dang} onClick={xemTruoc} className={nutPhu}>
            Xem trước
          </button>
          <button type="button" disabled={dang} onClick={() => luu(false)} className={nutPhu}>
            Lưu
          </button>
          <button type="button" disabled={dang} onClick={() => luu(true)} className={nutChinh}>
            {dang ? "Đang xử lý..." : "Lưu & xuất Word"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useCauHinh } from "@/lib/cauhinh";
import {
  CHUA_LIEN_HE,
  MUC_HO_SO,
  type LienHe,
  type PhongVan,
  type UngVien,
  fmtNgay,
  fmtNgayGio,
  fromInputDT,
  daChuyenMuc,
  ketQuaLienHeMoiNhat,
  mucCuaHoSo,
  thongBaoLoi,
  ngayLocal,
  toInputDT,
  trinhDoHienThi,
} from "@/lib/kieu";
import { datNgayMoLich } from "@/lib/phongVan";
import { nhan, nutChinh, nutNho, nutPhu, o } from "@/lib/ui";
import Modal from "@/components/Modal";
import FormUngVien from "@/components/FormUngVien";
import FormChuyenPV from "@/components/FormChuyenPV";
import FormLoaiUV from "@/components/FormLoaiUV";
import HangCoGian from "@/components/HangCoGian";
import ImportUV from "@/components/ImportUV";
import LinkCV from "@/components/LinkCV";
import NhanKetQua from "@/components/NhanKetQua";
import OChonNgay from "@/components/OChonNgay";
import ThongBaoChuyen, { type ThongBao } from "@/components/ThongBaoChuyen";

const KHONG_CO = "__khong_co__";

// Bố cục bảng trên màn hình lớn; màn hình nhỏ tự chuyển thành thẻ xếp dọc
const LUOI =
  "xl:grid xl:grid-cols-[84px_100px_1.15fr_1.15fr_1fr_1.4fr_1.4fr_140px_60px] xl:gap-3";

// Nút "Chuyển phỏng vấn" trên mỗi dòng (nhỏ gọn để dòng không cao quá 88px)
const nutChuyen =
  "rounded bg-green-700 px-2 py-1 text-xs font-medium text-white hover:bg-green-800";

// Nút "Loại hồ sơ" (sàng lọc: ứng viên đổi nguyện vọng, hồ sơ không phù hợp...): chữ đỏ gọn, nằm dưới nút Chuyển phỏng vấn
const nutLoai =
  "rounded border border-red-200 bg-white px-2 py-1 text-xs text-red-700 hover:bg-red-50 xl:mt-1 xl:block xl:border-0 xl:p-0 xl:underline xl:hover:bg-transparent";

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

export default function TrangUngVien() {
  const { kqLienHe, kqPV } = useCauHinh();
  const [ds, setDs] = useState<UngVien[]>([]);
  const [lh, setLh] = useState<LienHe[]>([]);
  const [pv, setPv] = useState<PhongVan[]>([]);
  const [lan, setLan] = useState(0);
  const [loi, setLoi] = useState("");

  const [tu, setTu] = useState("");
  const [den, setDen] = useState("");
  const [lanXoa, setLanXoa] = useState(0); // đổi số này để ô ngày xóa luôn chữ đang gõ dở
  const [locLH, setLocLH] = useState("");
  const [locPV, setLocPV] = useState("");
  const [tim, setTim] = useState("");

  const [formUV, setFormUV] = useState<UngVien | "moi" | null>(null);
  const [moImport, setMoImport] = useState(false);
  const [formLH, setFormLH] = useState<{ uv: UngVien; lh: LienHe | null } | null>(null);
  const [chuyen, setChuyen] = useState<UngVien[] | null>(null); // các hồ sơ đang được chuyển sang Lịch phỏng vấn
  const [chon, setChon] = useState<Set<string>>(new Set()); // các hồ sơ đang được tích chọn
  const [loai, setLoai] = useState<UngVien | null>(null); // hồ sơ đang được loại ngay ở bước sàng lọc
  const [tb, setTb] = useState<ThongBao | null>(null);

  const taiLai = () => setLan((l) => l + 1);

  useEffect(() => {
    (async () => {
      const [a, b, c] = await Promise.all([
        supabase
          .from("ung_vien")
          .select("*")
          .order("ngay_ung_tuyen", { ascending: false }),
        supabase.from("lien_he").select("*").order("ngay", { ascending: true }),
        supabase.from("phong_van").select("*").order("ngay", { ascending: true }),
      ]);
      const e = a.error ?? b.error ?? c.error;
      if (e) setLoi(thongBaoLoi(e.message));
      else {
        setLoi("");
        setDs((a.data ?? []) as UngVien[]);
        setLh((b.data ?? []) as LienHe[]);
        setPv((c.data ?? []) as PhongVan[]);
      }
    })();
  }, [lan]);

  const lhTheoUV = useMemo(() => {
    const m = new Map<string, LienHe[]>();
    for (const x of lh) {
      const a = m.get(x.ung_vien_id) ?? [];
      a.push(x);
      m.set(x.ung_vien_id, a);
    }
    return m;
  }, [lh]);

  const pvTheoUV = useMemo(() => {
    const m = new Map<string, PhongVan[]>();
    for (const x of pv) {
      const a = m.get(x.ung_vien_id) ?? [];
      a.push(x);
      m.set(x.ung_vien_id, a);
    }
    return m;
  }, [pv]);

  // Gợi ý vị trí phỏng vấn: các vị trí đã từng phỏng vấn và các vị trí ứng viên đã ứng tuyển
  const goiYViTri = useMemo(
    () =>
      Array.from(
        new Set(
          [...pv.map((x) => x.vi_tri), ...ds.map((u) => u.vi_tri_ung_tuyen)]
            .map((x) => (x ?? "").trim())
            .filter(Boolean)
        )
      ),
    [pv, ds]
  );

  // Tên những người đã từng được ghi là "Người phỏng vấn" (gợi ý khi nhập, đỡ gõ lại)
  const goiYNguoiPV = useMemo(
    () =>
      Array.from(new Set(pv.map((x) => (x.nguoi_phong_van ?? "").trim()).filter(Boolean))),
    [pv]
  );

  // Ở đây chỉ còn hồ sơ mới / chưa phân bổ và hồ sơ "Đang xem xét". Hồ sơ đã chuyển sang Lịch phỏng vấn (chờ kết quả),
  // Quản lý đề xuất (Đạt phỏng vấn) hoặc Danh sách bị Loại không hiện ở đây nữa
  // (nhưng ds vẫn giữ đủ để kiểm tra trùng số điện thoại khi import).
  const dsMuc = useMemo(() => ds.filter((u) => !daChuyenMuc(u)), [ds]);
  const nhomChuyen = [
    {
      so: ds.filter((u) => mucCuaHoSo(u.ket_qua_pv) === "lich").length,
      chu: "hồ sơ chờ kết quả phỏng vấn",
      href: MUC_HO_SO.lich.href,
      ten: "Lịch phỏng vấn",
    },
    {
      so: ds.filter((u) => mucCuaHoSo(u.ket_qua_pv) === "de-xuat").length,
      chu: "hồ sơ Đạt phỏng vấn",
      href: MUC_HO_SO["de-xuat"].href,
      ten: "Quản lý đề xuất",
    },
    {
      so: ds.filter((u) => mucCuaHoSo(u.ket_qua_pv) === "bi-loai").length,
      chu: "hồ sơ bị loại",
      href: MUC_HO_SO["bi-loai"].href,
      ten: "Danh sách bị Loại",
    },
  ].filter((x) => x.so > 0);

  const k = tim.trim().toLowerCase();
  const hienThi = dsMuc.filter((u) => {
    const ngay = ngayLocal(u.ngay_ung_tuyen);
    if (tu && ngay < tu) return false;
    if (den && ngay > den) return false;
    if (locLH && ketQuaLienHeMoiNhat(lhTheoUV.get(u.id) ?? []) !== locLH) return false;
    if (locPV === KHONG_CO && u.ket_qua_pv) return false;
    if (locPV && locPV !== KHONG_CO && u.ket_qua_pv !== locPV) return false;
    if (
      k &&
      ![u.ho_ten, u.sdt, u.ma_uv, u.dia_chi, u.vi_tri_ung_tuyen, u.nguon].some((x) =>
        (x ?? "").toLowerCase().includes(k)
      )
    )
      return false;
    return true;
  });

  // Các hồ sơ đang hiện trên màn hình mà người dùng đã tích chọn (hồ sơ bị ẩn bởi bộ lọc không bị chuyển nhầm)
  const dsChon = hienThi.filter((u) => chon.has(u.id));
  const tatCa = hienThi.length > 0 && dsChon.length === hienThi.length;

  function doiChon(id: string) {
    setChon((c) => {
      const m = new Set(c);
      if (m.has(id)) m.delete(id);
      else m.add(id);
      return m;
    });
  }

  function chonTatCa() {
    setChon((c) => {
      const m = new Set(c);
      for (const u of hienThi) {
        if (tatCa) m.delete(u.id);
        else m.add(u.id);
      }
      return m;
    });
  }

  // Chuyển hồ sơ xong: báo kết quả, có nút Hoàn tác và liên kết mở đúng ngày phỏng vấn ở Lịch phỏng vấn
  function daChuyenXong(dsUV: UngVien[], ngay: string, hoanTac: () => Promise<string>) {
    const khi = fmtNgayGio(ngay);
    setChuyen(null);
    setChon(new Set());
    setTb({
      noiDung:
        dsUV.length === 1
          ? `Đã chuyển hồ sơ ${dsUV[0].ho_ten} sang Lịch phỏng vấn ứng viên — lịch lúc ${khi}.`
          : `Đã chuyển ${dsUV.length} hồ sơ sang Lịch phỏng vấn ứng viên — lịch lúc ${khi}.`,
      lienKet: {
        href: MUC_HO_SO.lich.href,
        chu: "Mở Lịch phỏng vấn",
        khiBam: () => datNgayMoLich(ngayLocal(ngay)),
      },
      hoanTac: async () => {
        const e = await hoanTac();
        if (e) {
          setLoi(e);
          return;
        }
        setTb(null);
        taiLai();
      },
    });
    taiLai();
  }

  // Loại hồ sơ xong (bước sàng lọc): báo kết quả, có nút Hoàn tác và liên kết sang Danh sách bị Loại
  function daLoaiXong(u: UngVien, hoanTac: () => Promise<string>) {
    setLoai(null);
    setChon((c) => {
      const m = new Set(c);
      m.delete(u.id);
      return m;
    });
    setTb({
      noiDung: `Đã loại hồ sơ ${u.ho_ten} — hồ sơ đã chuyển sang Danh sách ứng viên bị Loại.`,
      lienKet: { href: MUC_HO_SO["bi-loai"].href, chu: "Mở Danh sách bị Loại" },
      hoanTac: async () => {
        const e = await hoanTac();
        if (e) {
          setLoi(e);
          return;
        }
        setTb(null);
        taiLai();
      },
    });
    taiLai();
  }

  async function xoaUV(u: UngVien) {
    if (
      !confirm(
        `Xóa ứng viên ${u.ho_ten}?\nLịch sử liên hệ và đề xuất của ứng viên này cũng bị xóa.`
      )
    )
      return;
    const { error } = await supabase.from("ung_vien").delete().eq("id", u.id);
    if (error) setLoi(thongBaoLoi(error.message));
    else taiLai();
  }

  async function xoaLH(x: LienHe) {
    if (!confirm("Xóa lần liên hệ này?")) return;
    const { error } = await supabase.from("lien_he").delete().eq("id", x.id);
    if (error) setLoi(thongBaoLoi(error.message));
    else taiLai();
  }

  function xoaLoc() {
    setTu("");
    setDen("");
    setLanXoa((n) => n + 1);
    setLocLH("");
    setLocPV("");
    setTim("");
  }

  return (
    <div
      className={
        "space-y-4 xl:flex xl:h-[calc(100vh-3rem)] xl:flex-col xl:gap-4 xl:space-y-0" +
        // chừa chỗ cho thanh "Đã chọn … hồ sơ" nằm cố định ở cuối màn hình (điện thoại, máy tính bảng)
        (dsChon.length > 0 ? " pb-28 xl:pb-0" : "")
      }
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">QUẢN LÝ ỨNG VIÊN</h1>
        <div className="flex flex-wrap gap-2">
          <button className={nutPhu} onClick={() => setMoImport(true)}>
            Import hồ sơ ứng viên
          </button>
          <button className={nutChinh} onClick={() => setFormUV("moi")}>
            + Thêm ứng viên
          </button>
        </div>
      </div>

      <p className="shrink-0 text-sm text-gray-600">
        Gồm hồ sơ mới đăng ký, chưa phân bổ và hồ sơ đã phỏng vấn nhưng còn xem xét cho vị trí khác. Sàng lọc hồ sơ: bấm
        “Chuyển phỏng vấn” (có thể tích chọn nhiều hồ sơ) để đưa sang{" "}
        <Link className="text-green-700 underline" href={MUC_HO_SO.lich.href}>
          Lịch phỏng vấn ứng viên
        </Link>
        ; hồ sơ không còn phù hợp (ví dụ ứng viên đổi nguyện vọng) thì bấm “Loại hồ sơ”.
      </p>

      <ThongBaoChuyen tb={tb} dat={setTb} />

      {/* Thanh thao tác khi đã tích chọn hồ sơ. Điện thoại / máy tính bảng: luôn nằm ở cuối màn hình để không phải
          cuộn ngược lên tìm nút; màn hình lớn (từ 1280px): nằm ngay trên bộ lọc như bình thường. */}
      {dsChon.length > 0 && (
        <div className="fixed inset-x-3 bottom-3 z-30 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-sm text-sky-900 shadow-lg lg:right-6 lg:left-[17.5rem] xl:static xl:z-auto xl:shadow-none">
          <span>
            Đã chọn <b>{dsChon.length}</b> hồ sơ
          </span>
          <button className={nutChinh} onClick={() => setChuyen(dsChon)}>
            Chuyển phỏng vấn ({dsChon.length})
          </button>
          <button className={nutNho} onClick={() => setChon(new Set())}>
            Bỏ chọn
          </button>
        </div>
      )}

      {/* Bộ lọc */}
      <div className="grid shrink-0 grid-cols-1 gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-2 xl:grid-cols-5">
        <div>
          <label className={nhan}>Ứng tuyển từ ngày</label>
          <OChonNgay key={"tu" + lanXoa} value={tu} onChange={setTu} ariaLabel="Ứng tuyển từ ngày" />
        </div>
        <div>
          <label className={nhan}>đến ngày</label>
          <OChonNgay key={"den" + lanXoa} value={den} onChange={setDen} ariaLabel="Ứng tuyển đến ngày" />
        </div>
        <div>
          <label className={nhan}>Kết quả liên hệ</label>
          <select className={o} value={locLH} onChange={(e) => setLocLH(e.target.value)}>
            <option value="">Tất cả</option>
            {kqLienHe.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={nhan}>Kết quả phỏng vấn</label>
          <select className={o} value={locPV} onChange={(e) => setLocPV(e.target.value)}>
            <option value="">Tất cả</option>
            <option value={KHONG_CO}>Chưa có kết quả (gồm hồ sơ mới)</option>
            {kqPV
              .filter((t) => mucCuaHoSo(t) === "ung-vien")
              .map((t) => (
                <option key={t}>{t}</option>
              ))}
          </select>
        </div>
        <div>
          <label className={nhan}>Tìm nhanh</label>
          <input
            className={o}
            placeholder="Tên, SĐT, mã UV, vị trí..."
            value={tim}
            onChange={(e) => setTim(e.target.value)}
          />
        </div>
        <div className="sm:col-span-2 xl:col-span-5">
          <button className={nutNho} onClick={xoaLoc}>
            Xóa bộ lọc
          </button>
          <span className="ml-3 text-sm text-gray-600">
            Hiển thị {hienThi.length} / {dsMuc.length} ứng viên
          </span>
          <label className="ml-3 inline-flex items-center gap-1.5 text-sm text-gray-700">
            <input
              type="checkbox"
              className="h-4 w-4 accent-green-700"
              checked={tatCa}
              disabled={hienThi.length === 0}
              onChange={chonTatCa}
            />
            Chọn tất cả ({hienThi.length})
          </label>
          {nhomChuyen.length > 0 && (
            <span className="ml-3 text-xs text-gray-500">
              Đã chuyển khỏi danh sách này:{" "}
              {nhomChuyen.map((x, i) => (
                <span key={x.href}>
                  {i > 0 && ", "}
                  {x.so} {x.chu} (
                  <Link className="text-green-700 underline" href={x.href}>
                    {x.ten}
                  </Link>
                  )
                </span>
              ))}
            </span>
          )}
        </div>
      </div>

      {loi && <p className="shrink-0 text-sm text-red-600">{loi}</p>}

      {/* Vùng cuộn: tiêu đề cột dính trên cùng, bộ lọc ở trên luôn hiện */}
      <div className="xl:min-h-0 xl:flex-1 xl:overflow-auto">
      <div className="space-y-3 xl:min-w-[1200px]">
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
        <div>Lịch sử liên hệ</div>
        <div>Lịch sử phỏng vấn</div>
        <div>Sàng lọc hồ sơ</div>
        <div>Thao tác</div>
      </div>

      {hienThi.map((u) => {
        const dsLH = lhTheoUV.get(u.id) ?? [];
        const dsPV = pvTheoUV.get(u.id) ?? [];
        return (
          <HangCoGian key={u.id} className={HANG + LUOI}>
            <Cot ten="Mã UV">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  className="h-4 w-4 shrink-0 accent-green-700"
                  checked={chon.has(u.id)}
                  onChange={() => doiChon(u.id)}
                  aria-label={"Chọn " + u.ho_ten}
                />
                <span className="font-mono">{u.ma_uv}</span>
              </label>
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
              {u.muc_luong_mong_doi && <p>Lương mong đợi: {u.muc_luong_mong_doi}</p>}
              {u.nguon && <p>Nguồn: {u.nguon}</p>}
              <LinkCV cv={u.cv_url} />
            </Cot>
            <Cot ten="Trình độ chuyên môn">{trinhDoHienThi(u)}</Cot>
            <Cot ten="Kinh nghiệm làm việc">
              <p className="whitespace-pre-line">{u.kinh_nghiem}</p>
            </Cot>
            <Cot ten="Lịch sử liên hệ">
              <button
                className={nutNho + " mb-2 xl:mb-1"}
                onClick={() => setFormLH({ uv: u, lh: null })}
              >
                + Thêm lần liên hệ
              </button>
              {dsLH.length === 0 && (
                <p className="text-gray-500">{CHUA_LIEN_HE}</p>
              )}
              <ul className="space-y-1">
                {dsLH.map((x) => (
                  <li key={x.id} className="flex items-start justify-between gap-1">
                    <span>
                      <span className="font-medium">{fmtNgayGio(x.ngay)}:</span>{" "}
                      {x.ket_qua}
                      {x.noi_dung ? " — " + x.noi_dung : ""}
                    </span>
                    <span className="flex shrink-0 gap-1">
                      <button
                        className="text-gray-500 hover:text-green-700"
                        title="Sửa"
                        onClick={() => setFormLH({ uv: u, lh: x })}
                      >
                        ✎
                      </button>
                      <button
                        className="text-gray-500 hover:text-red-600"
                        title="Xóa"
                        onClick={() => xoaLH(x)}
                      >
                        ✕
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </Cot>
            <Cot ten="Lịch sử phỏng vấn">
              {dsPV.length === 0 && <p className="text-gray-500">Chưa phỏng vấn</p>}
              <ul className="space-y-2">
                {dsPV.map((x) => (
                  <li key={x.id}>
                    <span className="font-medium">{fmtNgayGio(x.ngay)}</span>
                    {x.hinh_thuc ? " • " + x.hinh_thuc : ""}
                    {x.vi_tri && <span className="block">Vị trí: {x.vi_tri}</span>}
                    {x.nguoi_phong_van && (
                      <span className="block">Người phỏng vấn: {x.nguoi_phong_van}</span>
                    )}
                    <span className="block">Kết quả: {x.ket_qua || "Chưa có kết quả"}</span>
                    {x.nhan_xet && (
                      <span className="block text-gray-600">Ghi chú: {x.nhan_xet}</span>
                    )}
                  </li>
                ))}
              </ul>
            </Cot>
            <Cot ten="Sàng lọc hồ sơ">
              <p className="mb-1">
                {u.ket_qua_pv ? (
                  <NhanKetQua kq={u.ket_qua_pv} />
                ) : (
                  // Hồ sơ mới: "Chưa phỏng vấn". Hồ sơ đã từng phỏng vấn nhưng được đưa về đây (khôi phục, trả về): "Chưa có kết quả"
                  <span className="text-xs text-gray-500">
                    {dsPV.length > 0 ? "Chưa có kết quả" : "Chưa phỏng vấn"}
                  </span>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 xl:block">
                <button className={nutChuyen} onClick={() => setChuyen([u])}>
                  Chuyển phỏng vấn
                </button>
                <button className={nutLoai} onClick={() => setLoai(u)}>
                  Loại hồ sơ
                </button>
              </div>
            </Cot>
            <Cot ten="Thao tác">
              <div className="flex gap-2 xl:flex-col xl:gap-1">
                <button className={nutNho} onClick={() => setFormUV(u)}>
                  Sửa
                </button>
                <button
                  className={nutNho + " text-red-600"}
                  onClick={() => xoaUV(u)}
                >
                  Xóa
                </button>
              </div>
            </Cot>
          </HangCoGian>
        );
      })}

      {hienThi.length === 0 && (
        <p className="py-8 text-center text-gray-500">Không có ứng viên phù hợp.</p>
      )}
      </div>
      </div>

      {formUV && (
        <FormUngVien
          uv={formUV === "moi" ? null : formUV}
          dong={() => setFormUV(null)}
          xong={() => {
            setFormUV(null);
            taiLai();
          }}
        />
      )}

      {formLH && (
        <FormLienHe
          uv={formLH.uv}
          lh={formLH.lh}
          kq={kqLienHe}
          dong={() => setFormLH(null)}
          xong={() => {
            setFormLH(null);
            taiLai();
          }}
        />
      )}
      {moImport && (
        <ImportUV
          dsHienCo={ds}
          dong={() => setMoImport(false)}
          xong={() => {
            setMoImport(false);
            taiLai();
          }}
        />
      )}

      {loai && (
        <FormLoaiUV uv={loai} dong={() => setLoai(null)} xong={(hoanTac) => daLoaiXong(loai, hoanTac)} />
      )}

      {chuyen && (
        <FormChuyenPV
          ds={chuyen}
          goiY={goiYViTri}
          goiYNguoi={goiYNguoiPV}
          dong={() => setChuyen(null)}
          xong={({ ngay, hoanTac }) => daChuyenXong(chuyen, ngay, hoanTac)}
        />
      )}
    </div>
  );
}

function FormLienHe({
  uv,
  lh,
  kq,
  dong,
  xong,
}: {
  uv: UngVien;
  lh: LienHe | null;
  kq: string[];
  dong: () => void;
  xong: () => void;
}) {
  const [ngay, setNgay] = useState(toInputDT(lh?.ngay ?? null));
  const [ketQua, setKetQua] = useState(
    lh?.ket_qua ?? kq.find((x) => x !== CHUA_LIEN_HE) ?? kq[0] ?? ""
  );
  const [noiDung, setNoiDung] = useState(lh?.noi_dung ?? "");
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);

  async function gui(e: React.FormEvent) {
    e.preventDefault();
    setDang(true);
    setLoi("");
    const du = {
      ung_vien_id: uv.id,
      ngay: fromInputDT(ngay),
      ket_qua: ketQua,
      noi_dung: noiDung.trim() || null,
    };
    const { error } = lh
      ? await supabase.from("lien_he").update(du).eq("id", lh.id)
      : await supabase.from("lien_he").insert(du);
    setDang(false);
    if (error) {
      setLoi(thongBaoLoi(error.message));
      return;
    }
    xong();
  }

  return (
    <Modal
      tieuDe={(lh ? "Sửa" : "Thêm") + " lần liên hệ — " + uv.ho_ten}
      dong={dong}
    >
      <form onSubmit={gui} className="space-y-3">
        <div>
          <label className={nhan}>Thời gian liên hệ</label>
          <input
            className={o}
            type="datetime-local"
            value={ngay}
            onChange={(e) => setNgay(e.target.value)}
            required
          />
        </div>
        <div>
          <label className={nhan}>Kết quả liên hệ</label>
          <select className={o} value={ketQua} onChange={(e) => setKetQua(e.target.value)}>
            {kq.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={nhan}>Ghi chú (không bắt buộc)</label>
          <input
            className={o}
            value={noiDung}
            onChange={(e) => setNoiDung(e.target.value)}
            placeholder="Ví dụ: hẹn gọi lại chiều mai"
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

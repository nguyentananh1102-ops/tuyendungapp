"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import {
  CHO_PV,
  MUC_HO_SO,
  type PhongVan,
  type UngVien,
  fmtNgay,
  fmtNgayGio,
  laLanMoiNhat,
  mucCuaHoSo,
  ngayLocal,
  thongBaoLoi,
  trinhDoHienThi,
} from "@/lib/kieu";
import { useCauHinh } from "@/lib/cauhinh";
import {
  congNgay,
  ghepLich,
  gioPV,
  homNay,
  khoangISO,
  laOnline,
  ngayDayDu,
  soNgayGiua,
  thuCuaNgay,
  thuVaNgay,
} from "@/lib/lichPV";
import {
  docNgayMoLich,
  noiDungSauKetQua,
  traVeQuanLy,
  xoaLanPhongVan,
  xoaNgayMoLich,
} from "@/lib/phongVan";
import { taoThuMoi } from "@/lib/thuMoi";
import { taiLichPV } from "@/lib/xuatLichPV";
import { nhan, nutNho, nutPhu } from "@/lib/ui";
import OChonNgay from "@/components/OChonNgay";
import HangCoGian from "@/components/HangCoGian";
import LinkCV from "@/components/LinkCV";
import FormPhongVan from "@/components/FormPhongVan";
import FormChuyenPV from "@/components/FormChuyenPV";
import FormKetQuaPV, { type DaLuuKetQua } from "@/components/FormKetQuaPV";
import LichSuPV from "@/components/LichSuPV";
import NhanKetQua from "@/components/NhanKetQua";
import ThongBaoChuyen, { type ThongBao } from "@/components/ThongBaoChuyen";

// Bố cục bảng trên màn hình lớn (từ 1280px); màn hình nhỏ / điện thoại tự chuyển thành thẻ xếp dọc.
// Cột "Kết quả phỏng vấn" (có nút Nhập kết quả) đứng ngay sau "Thông tin phỏng vấn", cột thư mời ở cuối:
// màn hình hẹp (1366px) nếu phải kéo ngang thì chỉ phần cuối thư mời bị khuất, nút bấm luôn thấy.
const LUOI = "xl:grid xl:grid-cols-[1.1fr_0.75fr_0.9fr_1.55fr_170px_1.15fr] xl:gap-3";

// Nút nhỏ gọn trong bộ lọc (để trên điện thoại các nút nằm vừa 1–2 hàng)
const nutLoc =
  "border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-50";

// Nút sao chép / xem chi tiết: to hơn trên điện thoại cho dễ bấm, nhỏ gọn trên máy tính
const nutThu =
  "rounded border border-gray-300 bg-white px-3 py-2 text-sm hover:bg-gray-50 xl:px-2 xl:py-1 xl:text-xs";

// Một dòng cao tối đa 88px trên màn hình bảng (xem HangCoGian): nén khoảng đệm và cỡ chữ giống các mục khác
const HANG = "flex flex-col gap-3 p-4 text-sm xl:py-2 xl:text-[13px] xl:leading-[18px] ";

// Một ô của dòng. "ten" là nhãn chỉ hiện trên điện thoại (máy tính đã có hàng tiêu đề cột); để trống thì không hiện nhãn.
function Cot({
  ten = "",
  className = "",
  children,
}: {
  ten?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={"min-w-0 " + className}>
      {ten && (
        <span className="mb-0.5 block text-xs font-semibold text-gray-500 xl:hidden">{ten}</span>
      )}
      {children}
    </div>
  );
}

// Bấm nút / ô tick trong bộ lọc thì ô ngày không bị "mất con trỏ". Nếu không, khi đang gõ dở một ngày sai,
// dòng báo lỗi hiện ra làm các nút nhảy xuống và lần bấm đầu tiên bị nuốt mất (phải bấm hai lần).
function giuConTro(e: React.MouseEvent) {
  const t = e.target as HTMLElement;
  if (t.tagName === "INPUT" && (t as HTMLInputElement).type === "text") return;
  e.preventDefault();
}

// Sao chép chữ vào bộ nhớ tạm; nếu trình duyệt không cho thì dùng cách cũ
async function chepVaoBoNho(chu: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(chu);
      return true;
    }
  } catch {
    /* thử cách khác ở dưới */
  }
  try {
    const o = document.createElement("textarea");
    o.value = chu;
    o.setAttribute("readonly", "");
    o.style.position = "fixed";
    o.style.top = "0";
    o.style.left = "-9999px";
    document.body.appendChild(o);
    o.select();
    o.setSelectionRange(0, chu.length);
    const ok = document.execCommand("copy");
    o.remove();
    return ok;
  } catch {
    return false;
  }
}

function NhanHinhThuc({ ht }: { ht?: string | null }) {
  if (!ht) return <span className="text-gray-500">Chưa ghi hình thức</span>;
  return (
    <span
      className={
        "mr-1.5 inline-block rounded-full px-2 align-top text-[11px] leading-4 font-semibold " +
        (laOnline(ht) ? "bg-sky-100 text-sky-800" : "bg-green-100 text-green-800")
      }
    >
      {ht}
    </span>
  );
}

// Hàng nút "Sao chép thư mời" (+ nút "Xem chi tiết" chỉ có trên điện thoại)
function NutThuMoi({ thu, mo, doiMo }: { thu: string; mo: boolean; doiMo: () => void }) {
  const [kq, setKq] = useState<"" | "ok" | "loi">("");
  const hen = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (hen.current) clearTimeout(hen.current);
    },
    []
  );

  async function chep() {
    const ok = await chepVaoBoNho(thu);
    setKq(ok ? "ok" : "loi");
    if (hen.current) clearTimeout(hen.current);
    hen.current = setTimeout(() => setKq(""), 2500);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 xl:mb-1">
      <button type="button" className={nutThu} onClick={chep}>
        {kq === "ok"
          ? "Đã sao chép ✓"
          : kq === "loi"
          ? "Không sao chép được"
          : "Sao chép thư mời"}
      </button>
      <button type="button" className={nutThu + " xl:hidden"} onClick={doiMo} aria-expanded={mo}>
        {mo ? "Thu gọn ▴" : "Xem chi tiết ▾"}
      </button>
    </div>
  );
}

// Nút "Nhập kết quả" nổi bật hơn các nút phụ (đây là việc người dùng cần làm sau mỗi buổi phỏng vấn)
const nutKQ =
  "rounded bg-green-700 px-3 py-2 text-sm font-medium text-white hover:bg-green-800 xl:px-2 xl:py-1 xl:text-xs";
// Nút "Lịch sử": viền trên điện thoại, dạng chữ gạch chân trên máy tính (để hai nút nằm vừa một hàng trong cột 180px)
const nutLS =
  "rounded border border-gray-300 bg-white px-3 py-2 text-sm hover:bg-gray-50 xl:border-0 xl:bg-transparent xl:px-1 xl:py-1 xl:text-xs xl:text-green-700 xl:underline xl:hover:bg-transparent xl:hover:text-green-900";

// Một cuộc phỏng vấn. Máy tính (từ 1280px): một dòng bảng cao tối đa 88px, nội dung dài thì "Xem thêm".
// Điện thoại: thẻ gọn (giờ, hình thức, vị trí, người phỏng vấn, tên, SĐT, kết quả, nút sao chép thư mời);
// bấm "Xem chi tiết" mới hiện ngày sinh, địa chỉ, CV, trình độ, kinh nghiệm và nội dung thư.
function DongLich({
  pv,
  uv,
  soLan,
  qua,
  sua,
  nhapKQ,
  lichSu,
}: {
  pv: PhongVan;
  uv: UngVien;
  soLan: number; // số lần phỏng vấn của ứng viên (hiện ở nút "Lịch sử")
  qua: boolean; // đã qua giờ phỏng vấn mà chưa có kết quả
  sua: () => void;
  nhapKQ: () => void;
  lichSu: () => void;
}) {
  const [mo, setMo] = useState(false); // chỉ có tác dụng dưới 1280px
  const thu = useMemo(() => taoThuMoi(uv, pv), [uv, pv]);
  const an = mo ? "" : "hidden xl:block"; // phần chi tiết: ẩn trên điện thoại cho đến khi bấm "Xem chi tiết"
  const muc = mucCuaHoSo(uv.ket_qua_pv);
  return (
    <HangCoGian className={HANG + LUOI}>
      <Cot className="order-2 xl:order-1">
        <p>
          <span className="font-bold">{uv.ho_ten}</span>
          {uv.gioi_tinh && <span className="text-gray-600"> ({uv.gioi_tinh})</span>}
        </p>
        {uv.ngay_sinh && <p className={an}>Ngày sinh: {fmtNgay(uv.ngay_sinh)}</p>}
        {uv.sdt && (
          <p>
            SĐT:{" "}
            <a className="text-green-700 underline" href={"tel:" + uv.sdt}>
              {uv.sdt}
            </a>
          </p>
        )}
        {uv.dia_chi && <p className={an}>Địa chỉ: {uv.dia_chi}</p>}
        {uv.cv_url && (
          <div className={an}>
            <LinkCV cv={uv.cv_url} />
          </div>
        )}
      </Cot>
      <Cot ten="Trình độ chuyên môn" className={"order-5 xl:order-2 " + an}>
        {trinhDoHienThi(uv) || <span className="text-gray-500">—</span>}
      </Cot>
      <Cot ten="Kinh nghiệm làm việc" className={"order-6 xl:order-3 " + an}>
        {uv.kinh_nghiem ? (
          <p className="whitespace-pre-line">{uv.kinh_nghiem}</p>
        ) : (
          <span className="text-gray-500">—</span>
        )}
      </Cot>
      <Cot className="order-1 xl:order-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="font-semibold">
            {gioPV(pv.ngay)} – {thuCuaNgay(ngayLocal(pv.ngay))}, {fmtNgay(pv.ngay)}
          </p>
          <button
            type="button"
            className={nutThu + " shrink-0"}
            onClick={sua}
            title="Chỉnh sửa thông tin phỏng vấn"
            aria-label={"Chỉnh sửa thông tin phỏng vấn của " + uv.ho_ten}
          >
            ✎ <span className="xl:hidden">Chỉnh sửa</span>
            <span className="hidden xl:inline">Sửa</span>
          </button>
        </div>
        <p>
          <NhanHinhThuc ht={pv.hinh_thuc} />
          Vị trí: {pv.vi_tri || "—"}
        </p>
        <p>Người phỏng vấn: {pv.nguoi_phong_van || "—"}</p>
      </Cot>
      <Cot className="order-3 xl:order-5">
        <div className="flex flex-wrap items-center">
          <NhanKetQua kq={pv.ket_qua} canNhap={qua} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1.5">
          <button type="button" className={nutKQ} onClick={nhapKQ}>
            Nhập kết quả
          </button>
          <button type="button" className={nutLS} onClick={lichSu}>
            Lịch sử ({soLan})
          </button>
        </div>
        {/* Hồ sơ vẫn đang chờ kết quả (đang ở đúng trang này) thì không cần nhắc; chỉ ghi khi hồ sơ đã sang mục khác */}
        {muc !== "lich" && (
          <p className="mt-1 text-[11px] leading-4 text-gray-600">
            Hồ sơ ở:{" "}
            <Link className="text-green-700 underline" href={MUC_HO_SO[muc].href}>
              {MUC_HO_SO[muc].ngan}
            </Link>
          </p>
        )}
      </Cot>
      <Cot className="order-4 xl:order-6">
        <NutThuMoi thu={thu} mo={mo} doiMo={() => setMo(!mo)} />
        <p className="hidden whitespace-pre-wrap text-gray-700 [tab-size:4] xl:block">{thu}</p>
      </Cot>
      {mo && (
        <div className="order-7 xl:hidden">
          <span className="mb-0.5 block text-xs font-semibold text-gray-500">Thư mời phỏng vấn</span>
          <p className="whitespace-pre-wrap rounded bg-gray-50 p-2 text-gray-700 [tab-size:4]">{thu}</p>
        </div>
      )}
    </HangCoGian>
  );
}

// Hồ sơ đang "Chờ phỏng vấn" nhưng không còn lần phỏng vấn nào (ví dụ lịch đã bị xóa): vẫn hiện ở mục "Chờ kết quả"
// để không bị mất dấu, kèm hai cách xử lý: đặt lịch mới hoặc trả về Quản lý ứng viên.
function DongChuaCoLich({
  uv,
  datLich,
  traVe,
}: {
  uv: UngVien;
  datLich: () => void;
  traVe: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-amber-300 bg-white p-4 text-sm shadow">
      {/* không dàn nút sang tận mép phải: màn hình hẹp phải kéo ngang thì nút vẫn nằm trong phần nhìn thấy */}
      <div className="min-w-0">
        <p>
          <span className="font-bold">{uv.ho_ten}</span>
          {uv.sdt && (
            <>
              {" "}
              — SĐT:{" "}
              <a className="text-green-700 underline" href={"tel:" + uv.sdt}>
                {uv.sdt}
              </a>
            </>
          )}
        </p>
        <p className="text-amber-800">Hồ sơ đang chờ phỏng vấn nhưng chưa có lịch phỏng vấn nào.</p>
      </div>
      <button type="button" className={nutKQ} onClick={datLich}>
        Đặt lịch phỏng vấn
      </button>
      <button type="button" className={nutThu} onClick={traVe}>
        Trả về Quản lý ứng viên
      </button>
    </div>
  );
}

// Nút chuyển chế độ xem ("Theo ngày" / "Chờ kết quả")
const nutChe = (dang: boolean, nhac = false) =>
  "rounded-lg px-4 py-2 text-sm font-medium " +
  (dang
    ? "bg-green-700 text-white"
    : nhac
      ? "border border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100"
      : "border border-gray-300 bg-white text-gray-800 hover:bg-gray-50");

type DongCho = { uv: UngVien; pv: PhongVan | null };

export default function TrangLichPhongVan() {
  const { kqPV } = useCauHinh();
  const [che, setChe] = useState<"ngay" | "cho">("ngay"); // "ngay": lịch theo ngày; "cho": mọi hồ sơ chờ kết quả (không phụ thuộc ngày)
  const [tu, setTu] = useState(() => docNgayMoLich() || homNay()); // ngày (hoặc từ ngày), dạng 2026-11-24
  const [den, setDen] = useState(""); // đến ngày (chỉ dùng khi xem nhiều ngày)
  const [khoang, setKhoang] = useState(false);
  const [dsPV, setDsPV] = useState<PhongVan[]>([]); // các lần phỏng vấn trong khoảng ngày đang xem
  const [dsUV, setDsUV] = useState<UngVien[]>([]); // ứng viên của các lần phỏng vấn đó (hoặc các hồ sơ chờ kết quả)
  const [tatCaPV, setTatCaPV] = useState<PhongVan[]>([]); // mọi lần phỏng vấn của các ứng viên đang hiện
  const [soCho, setSoCho] = useState(0); // số hồ sơ đang chờ kết quả
  const [dangTai, setDangTai] = useState(true);
  const [cheTai, setCheTai] = useState<"ngay" | "cho">("ngay"); // chế độ của dữ liệu đang giữ (tránh hiện nhầm danh sách của chế độ kia)
  const [loi, setLoi] = useState("");
  const [lan, setLan] = useState(0);
  const [dangXuat, setDangXuat] = useState(false);
  const [formPV, setFormPV] = useState<{ uv: UngVien; pv: PhongVan } | null>(null); // đang sửa thông tin một lần phỏng vấn
  const [formKQ, setFormKQ] = useState<{ uv: UngVien; pv: PhongVan; moiNhat: boolean } | null>(null); // đang nhập kết quả
  const [xemLS, setXemLS] = useState<UngVien | null>(null); // đang xem lịch sử phỏng vấn của ứng viên
  const [datLich, setDatLich] = useState<UngVien | null>(null); // đang đặt lịch cho hồ sơ chờ phỏng vấn mà chưa có lịch
  const [tb, setTb] = useState<ThongBao | null>(null);

  const denHL = khoang && den ? den : tu; // ngày kết thúc thực tế của bộ lọc
  const khoangSai = khoang && tu !== "" && den !== "" && den < tu;
  const hopLe = tu !== "" && !khoangSai;

  // Mở trang từ liên kết trong thông báo "đã chuyển sang Lịch phỏng vấn" thì đã được chọn sẵn ngày phỏng vấn; dùng một lần
  useEffect(() => {
    xoaNgayMoLich();
  }, []);

  useEffect(() => {
    if (che === "ngay" && !hopLe) return;
    let huy = false;
    setDangTai(true);
    const baoLoi = (msg: string) => {
      setLoi(thongBaoLoi(msg));
      setDsPV([]);
      setDsUV([]);
      setTatCaPV([]);
      setDangTai(false);
    };
    // Đọc theo từng nhóm 80 mã một lần để địa chỉ truy vấn không quá dài
    const nhomMa = (ids: string[]) => {
      const nhom: string[][] = [];
      for (let i = 0; i < ids.length; i += 80) nhom.push(ids.slice(i, i + 80));
      return nhom;
    };
    (async () => {
      let pvs: PhongVan[] = [];
      let uvs: UngVien[] = [];
      if (che === "ngay") {
        const k = khoangISO(tu, denHL);
        const a = await supabase
          .from("phong_van")
          .select("*")
          .gte("ngay", k.tu)
          .lt("ngay", k.den)
          .order("ngay", { ascending: true });
        if (huy) return;
        if (a.error) return baoLoi(a.error.message);
        pvs = (a.data ?? []) as PhongVan[];
        const ids = Array.from(new Set(pvs.map((x) => x.ung_vien_id)));
        const kq = await Promise.all(
          nhomMa(ids).map((n) => supabase.from("ung_vien").select("*").in("id", n))
        );
        if (huy) return;
        const e = kq.find((x) => x.error)?.error;
        if (e) return baoLoi(e.message);
        for (const x of kq) uvs.push(...((x.data ?? []) as UngVien[]));
      } else {
        const a = await supabase.from("ung_vien").select("*").eq("ket_qua_pv", CHO_PV);
        if (huy) return;
        if (a.error) return baoLoi(a.error.message);
        uvs = (a.data ?? []) as UngVien[];
      }
      // Mọi lần phỏng vấn của các ứng viên này (để đếm lịch sử và biết lần nào mới nhất)
      const idUV = uvs.map((u) => u.id);
      const [ls, dem] = await Promise.all([
        Promise.all(
          nhomMa(idUV).map((n) =>
            supabase.from("phong_van").select("*").in("ung_vien_id", n).order("ngay", { ascending: true })
          )
        ),
        supabase.from("ung_vien").select("id", { count: "exact", head: true }).eq("ket_qua_pv", CHO_PV),
      ]);
      if (huy) return;
      const e2 = ls.find((x) => x.error)?.error;
      if (e2) return baoLoi(e2.message);
      const tat: PhongVan[] = [];
      for (const x of ls) tat.push(...((x.data ?? []) as PhongVan[]));
      setLoi("");
      setDsPV(pvs);
      setDsUV(uvs);
      setTatCaPV(tat);
      setCheTai(che);
      if (!dem.error && typeof dem.count === "number") setSoCho(dem.count);
      setDangTai(false);
    })();
    return () => {
      huy = true;
    };
  }, [che, tu, denHL, hopLe, lan]);

  // Các lần phỏng vấn của từng ứng viên, xếp theo giờ tăng dần
  const lichSuTheoUV = useMemo(() => {
    const m = new Map<string, PhongVan[]>();
    for (const x of tatCaPV) {
      const a = m.get(x.ung_vien_id) ?? [];
      a.push(x);
      m.set(x.ung_vien_id, a);
    }
    return m;
  }, [tatCaPV]);

  const dong = useMemo(
    () => (che === "ngay" && cheTai === "ngay" && hopLe ? ghepLich(dsPV, dsUV, tu, denHL) : []),
    [che, cheTai, hopLe, dsPV, dsUV, tu, denHL]
  );

  // Mục "Chờ kết quả": mỗi hồ sơ một dòng (lần phỏng vấn mới nhất); hồ sơ chưa có lịch xếp lên đầu
  const dongCho = useMemo<DongCho[]>(() => {
    if (che !== "cho" || cheTai !== "cho") return [];
    const ds: DongCho[] = dsUV.map((uv) => {
      const ls = lichSuTheoUV.get(uv.id) ?? [];
      return { uv, pv: ls.length > 0 ? ls[ls.length - 1] : null };
    });
    const t = (x: DongCho) => (x.pv?.ngay ? new Date(x.pv.ngay).getTime() : -Infinity);
    return ds.sort((a, b) => t(a) - t(b) || a.uv.ho_ten.localeCompare(b.uv.ho_ten, "vi"));
  }, [che, cheTai, dsUV, lichSuTheoUV]);

  const goiYViTri = useMemo(
    () => Array.from(new Set(tatCaPV.map((x) => (x.vi_tri ?? "").trim()).filter(Boolean))),
    [tatCaPV]
  );
  const goiYNguoiPV = useMemo(
    () => Array.from(new Set(tatCaPV.map((x) => (x.nguoi_phong_van ?? "").trim()).filter(Boolean))),
    [tatCaPV]
  );

  const taiLai = () => setLan((x) => x + 1);

  // Hàm "Hoàn tác" cho thông báo: chạy việc đưa dữ liệu về như cũ rồi tải lại
  function hoanTacCua(chay: () => Promise<string>) {
    return async () => {
      const e = await chay();
      if (e) {
        setLoi(e);
        return;
      }
      setTb(null);
      taiLai();
    };
  }

  // Vừa sửa xong thông tin một lần phỏng vấn: tải lại lịch và báo cho người dùng biết
  function daSuaXong(uv: UngVien, ngayMoi: string) {
    const n = ngayLocal(ngayMoi);
    const trong = che === "cho" || (n !== "" && n >= tu && n <= denHL);
    taiLai();
    setTb({
      noiDung:
        `Đã lưu thông tin phỏng vấn của ${uv.ho_ten}` +
        (trong
          ? "."
          : ` — lịch mới lúc ${fmtNgayGio(ngayMoi)} nằm ngoài khoảng ngày đang xem nên không hiện ở danh sách này.`),
      hanhDong: trong
        ? undefined
        : {
            chu: "Xem ngày " + fmtNgay(ngayMoi),
            chay: () => {
              setChe("ngay");
              setKhoang(false);
              setDen("");
              setTu(n);
              setTb(null);
            },
          },
    });
  }

  // Vừa nhập kết quả: hồ sơ đã chuyển sang mục tương ứng (hoặc quay về Quản lý ứng viên) — báo rõ và cho phép Hoàn tác
  function daLuuKQ(uv: UngVien, r: DaLuuKetQua) {
    setFormKQ(null);
    taiLai();
    setTb({
      noiDung: noiDungSauKetQua(uv.ho_ten, r.ketQua, r.muc),
      lienKet:
        r.muc && r.muc !== "lich"
          ? { href: MUC_HO_SO[r.muc].href, chu: "Mở " + MUC_HO_SO[r.muc].ten }
          : undefined,
      hoanTac: hoanTacCua(r.hoanTac),
    });
  }

  // Một lần phỏng vấn vừa bị xóa / hủy
  function daXoaLan(uv: UngVien, veQuanLy: boolean) {
    setFormKQ(null);
    taiLai();
    setTb({
      noiDung: veQuanLy
        ? `Đã hủy lần phỏng vấn của ${uv.ho_ten}. Hồ sơ không còn lịch phỏng vấn nào nên đã quay về Quản lý ứng viên.`
        : `Đã xóa lần phỏng vấn của ${uv.ho_ten}.`,
      lienKet: veQuanLy ? { href: MUC_HO_SO["ung-vien"].href, chu: "Mở Quản lý ứng viên" } : undefined,
    });
  }

  async function xoaLan(uv: UngVien, pv: PhongVan) {
    if (!confirm(`Xóa lần phỏng vấn lúc ${fmtNgayGio(pv.ngay)} của ${uv.ho_ten}?`)) return;
    setLoi("");
    const r = await xoaLanPhongVan(uv, pv);
    if (r.loi) {
      setLoi(r.loi);
      return;
    }
    daXoaLan(uv, r.veQuanLy);
  }

  async function veQuanLy(uv: UngVien) {
    if (!confirm(`Trả hồ sơ ${uv.ho_ten} về Quản lý ứng viên?`)) return;
    setLoi("");
    const e = await traVeQuanLy(uv);
    if (e) {
      setLoi(e);
      return;
    }
    taiLai();
    setTb({
      noiDung: `Đã trả hồ sơ ${uv.ho_ten} về Quản lý ứng viên.`,
      lienKet: { href: MUC_HO_SO["ung-vien"].href, chu: "Mở Quản lý ứng viên" },
    });
  }

  const hom = homNay();
  const buoc = khoang && den && !khoangSai ? soNgayGiua(tu, den) + 1 : 1; // số ngày mỗi lần bấm Trước/Sau
  const bayGio = Date.now();
  const daQuaGio = (pv: PhongVan) =>
    !pv.ket_qua && !!pv.ngay && new Date(pv.ngay).getTime() < bayGio;
  const demLich = (uv: UngVien) => (lichSuTheoUV.get(uv.id) ?? []).length;
  const moiNhatCua = (uv: UngVien, pv: PhongVan) => laLanMoiNhat(pv, lichSuTheoUV.get(uv.id) ?? []);

  function lui() {
    const goc = tu || hom;
    setTu(congNgay(goc, -buoc));
    if (khoang && den) setDen(congNgay(den, -buoc));
  }
  function tien() {
    const goc = tu || hom;
    setTu(congNgay(goc, buoc));
    if (khoang && den) setDen(congNgay(den, buoc));
  }
  function chonNgay(ngay: string) {
    setTu(ngay);
    if (khoang) setDen(ngay);
  }
  function bayNgayToi() {
    setKhoang(true);
    setTu(hom);
    setDen(congNgay(hom, 6));
  }
  function doiKhoang(b: boolean) {
    setKhoang(b);
    setDen(b ? tu || hom : "");
  }

  async function xuatExcel() {
    setDangXuat(true);
    try {
      await taiLichPV(dong, tu, denHL);
    } catch (e) {
      setLoi("Không xuất được file Excel: " + (e instanceof Error ? e.message : "lỗi không rõ"));
    }
    setDangXuat(false);
  }

  let tomTat: React.ReactNode;
  if (!tu) tomTat = "Hãy chọn ngày phỏng vấn.";
  else if (khoangSai) tomTat = <span className="text-red-600">“Đến ngày” phải sau hoặc bằng “Từ ngày”.</span>;
  else if (dangTai) tomTat = "Đang tải...";
  else
    tomTat = (
      <>
        <b>{dong.length}</b> cuộc phỏng vấn —{" "}
        {denHL === tu ? thuVaNgay(tu) : `từ ${ngayDayDu(tu)} đến ${ngayDayDu(denHL)}`}
        {!khoang && tu === hom && (
          <span className="ml-2 inline-block rounded-full bg-amber-100 px-2 text-xs font-semibold whitespace-nowrap text-amber-800">
            Hôm nay
          </span>
        )}
      </>
    );

  return (
    <div className="space-y-4 xl:flex xl:h-[calc(100vh-3rem)] xl:flex-col xl:gap-4 xl:space-y-0">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">LỊCH PHỎNG VẤN ỨNG VIÊN</h1>
        {che === "ngay" && (
          <button
            className={nutPhu}
            onClick={xuatExcel}
            disabled={dong.length === 0 || dangXuat || dangTai}
          >
            {dangXuat ? "Đang xuất..." : `Xuất Excel (${dong.length})`}
          </button>
        )}
      </div>

      {/* Hai cách xem: theo ngày, hoặc mọi hồ sơ đang chờ kết quả (không phụ thuộc ngày) */}
      <div className="flex shrink-0 flex-wrap gap-2" role="tablist" aria-label="Cách xem lịch phỏng vấn">
        <button
          type="button"
          role="tab"
          aria-selected={che === "ngay"}
          className={nutChe(che === "ngay")}
          onClick={() => setChe("ngay")}
        >
          Theo ngày
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={che === "cho"}
          className={nutChe(che === "cho", soCho > 0)}
          onClick={() => setChe("cho")}
        >
          Chờ kết quả ({soCho})
        </button>
      </div>

      {che === "ngay" ? (
        /* Bộ lọc theo ngày */
        <div className="shrink-0 space-y-3 rounded-xl bg-white p-3 shadow sm:p-4" onMouseDown={giuConTro}>
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-56">
              <label className={nhan}>{khoang ? "Từ ngày" : "Ngày phỏng vấn"}</label>
              <OChonNgay
                value={tu}
                onChange={setTu}
                ariaLabel={khoang ? "Từ ngày" : "Ngày phỏng vấn"}
              />
            </div>
            {khoang && (
              <div className="w-full sm:w-56">
                <label className={nhan}>Đến ngày</label>
                <OChonNgay value={den} onChange={setDen} ariaLabel="Đến ngày" />
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={nutLoc}
                onClick={lui}
                aria-label={khoang && den ? "Kỳ trước" : "Ngày trước"}
              >
                ◀<span className="hidden sm:inline"> {khoang && den ? "Kỳ" : "Ngày"} trước</span>
              </button>
              <button type="button" className={nutLoc} onClick={() => chonNgay(hom)}>
                Hôm nay
              </button>
              <button type="button" className={nutLoc} onClick={() => chonNgay(congNgay(hom, 1))}>
                Ngày mai
              </button>
              <button
                type="button"
                className={nutLoc}
                onClick={tien}
                aria-label={khoang && den ? "Kỳ sau" : "Ngày sau"}
              >
                <span className="hidden sm:inline">{khoang && den ? "Kỳ" : "Ngày"} sau </span>▶
              </button>
              {khoang && (
                <button type="button" className={nutLoc} onClick={bayNgayToi}>
                  7 ngày tới
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <label className="order-1 flex items-center gap-2 text-sm text-gray-800">
              <input
                type="checkbox"
                className="h-4 w-4 accent-green-700"
                checked={khoang}
                onChange={(e) => doiKhoang(e.target.checked)}
              />
              Xem nhiều ngày
            </label>
            <span className="order-3 w-full text-sm text-gray-700 sm:order-2 sm:w-auto">{tomTat}</span>
            <button type="button" className={nutNho + " order-2 sm:order-3"} onClick={taiLai}>
              Tải lại
            </button>
          </div>
        </div>
      ) : (
        <div className="shrink-0 space-y-2 rounded-xl bg-white p-3 text-sm text-gray-700 shadow sm:p-4">
          <p>
            Các hồ sơ đã chuyển sang Lịch phỏng vấn mà <b>chưa có kết quả</b> (hiện ở mọi ngày, lịch cũ nhất ở trên). Sau
            khi phỏng vấn, bấm “Nhập kết quả”:
          </p>
          <ul className="list-disc space-y-0.5 pl-5">
            <li>Đạt phỏng vấn → chuyển sang Quản lý đề xuất tuyển dụng.</li>
            <li>Không đạt phỏng vấn / Loại hồ sơ → chuyển sang Danh sách ứng viên bị Loại (nhập lý do).</li>
            <li>Đang xem xét → quay về Quản lý ứng viên để bố trí cho vị trí khác.</li>
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <span>{dangTai ? "Đang tải..." : <><b>{dongCho.length}</b> hồ sơ đang chờ kết quả</>}</span>
            <button type="button" className={nutNho} onClick={taiLai}>
              Tải lại
            </button>
          </div>
        </div>
      )}

      <ThongBaoChuyen tb={tb} dat={setTb} />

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
            <div>Thông tin tổng quan ứng viên</div>
            <div>Trình độ chuyên môn</div>
            <div>Kinh nghiệm làm việc</div>
            <div>Thông tin phỏng vấn</div>
            <div>Kết quả phỏng vấn</div>
            <div>Thư mời phỏng vấn</div>
          </div>

          {che === "ngay" &&
            dong.map(({ pv, uv }) => (
              <DongLich
                key={pv.id}
                pv={pv}
                uv={uv}
                soLan={demLich(uv)}
                qua={daQuaGio(pv)}
                sua={() => setFormPV({ uv, pv })}
                nhapKQ={() => setFormKQ({ uv, pv, moiNhat: moiNhatCua(uv, pv) })}
                lichSu={() => setXemLS(uv)}
              />
            ))}

          {che === "cho" &&
            dongCho.map(({ uv, pv }) =>
              pv ? (
                <DongLich
                  key={uv.id}
                  pv={pv}
                  uv={uv}
                  soLan={demLich(uv)}
                  qua={daQuaGio(pv)}
                  sua={() => setFormPV({ uv, pv })}
                  nhapKQ={() => setFormKQ({ uv, pv, moiNhat: moiNhatCua(uv, pv) })}
                  lichSu={() => setXemLS(uv)}
                />
              ) : (
                <DongChuaCoLich
                  key={uv.id}
                  uv={uv}
                  datLich={() => setDatLich(uv)}
                  traVe={() => veQuanLy(uv)}
                />
              )
            )}

          {!dangTai && che === "ngay" && hopLe && dong.length === 0 && (
            <div className="rounded-xl bg-white p-6 text-center text-gray-500 shadow">
              <p>Không có cuộc phỏng vấn nào {khoang ? "trong khoảng ngày này" : "trong ngày này"}.</p>
              <p className="mt-1 text-xs">
                Lịch được tạo khi bạn chọn hồ sơ ở trang Quản lý ứng viên rồi bấm “Chuyển phỏng vấn”.
              </p>
            </div>
          )}
          {!dangTai && che === "cho" && dongCho.length === 0 && (
            <div className="rounded-xl bg-white p-6 text-center text-gray-500 shadow">
              <p>Không có hồ sơ nào đang chờ kết quả phỏng vấn.</p>
            </div>
          )}
        </div>
      </div>

      {xemLS && (
        <LichSuPV
          uv={xemLS}
          lanTai={lan}
          dong={() => setXemLS(null)}
          sua={(u, pv) => setFormPV({ uv: u, pv })}
          nhapKQ={(u, pv, moiNhat) => setFormKQ({ uv: u, pv, moiNhat })}
          xoa={xoaLan}
        />
      )}

      {formPV && (
        <FormPhongVan
          uv={formPV.uv}
          pv={formPV.pv}
          goiY={goiYViTri}
          goiYNguoi={goiYNguoiPV}
          dong={() => setFormPV(null)}
          xong={(ngayMoi) => {
            const u = formPV.uv;
            setFormPV(null);
            daSuaXong(u, ngayMoi);
          }}
        />
      )}

      {formKQ && (
        <FormKetQuaPV
          uv={formKQ.uv}
          pv={formKQ.pv}
          kq={kqPV}
          moiNhat={formKQ.moiNhat}
          dong={() => setFormKQ(null)}
          xong={(r) => daLuuKQ(formKQ.uv, r)}
          daHuy={(veQL) => daXoaLan(formKQ.uv, veQL)}
        />
      )}

      {datLich && (
        <FormChuyenPV
          ds={[datLich]}
          goiY={goiYViTri}
          goiYNguoi={goiYNguoiPV}
          dong={() => setDatLich(null)}
          xong={({ hoanTac }) => {
            const u = datLich;
            setDatLich(null);
            taiLai();
            setTb({
              noiDung: `Đã đặt lịch phỏng vấn cho ${u.ho_ten}.`,
              hoanTac: hoanTacCua(hoanTac),
            });
          }}
        />
      )}
    </div>
  );
}

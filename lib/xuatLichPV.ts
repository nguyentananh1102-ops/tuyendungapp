// Xuất "Lịch phỏng vấn ứng viên" ra file Excel (để trình ký hoặc gửi mail cho Hội đồng phỏng vấn)
import { taiExcelVeMay, taoFileExcel, type Cell, type CotExcel } from "./xuatExcel";
import { ngayLocal, trinhDoHienThi } from "./kieu";
import { type DongLich, gioPV, ngayDayDu, thuCuaNgay } from "./lichPV";

export const COT_LICH_PV: CotExcel[] = [
  { tieuDe: "STT", rong: 5 },
  { tieuDe: "Ngày phỏng vấn", rong: 13 },
  { tieuDe: "Giờ phỏng vấn", rong: 11 },
  { tieuDe: "Họ và tên", rong: 20 },
  { tieuDe: "Giới tính", rong: 8 },
  { tieuDe: "Ngày sinh", rong: 11 },
  { tieuDe: "Số điện thoại", rong: 13 },
  { tieuDe: "Địa chỉ", rong: 24 },
  { tieuDe: "Trình độ chuyên môn", rong: 26 },
  { tieuDe: "Kinh nghiệm làm việc", rong: 36 },
  { tieuDe: "Vị trí phỏng vấn", rong: 20 },
  { tieuDe: "Hình thức", rong: 11 },
  { tieuDe: "Người phỏng vấn", rong: 20 },
];

export function hangLichPV(d: DongLich, stt: number): Cell[] {
  const { pv, uv } = d;
  const ngay = ngayLocal(pv.ngay);
  return [
    { so: stt },
    ngay ? { ngay } : null,
    gioPV(pv.ngay),
    uv.ho_ten,
    uv.gioi_tinh,
    uv.ngay_sinh ? { ngay: uv.ngay_sinh } : null,
    uv.sdt,
    uv.dia_chi,
    trinhDoHienThi(uv),
    uv.kinh_nghiem,
    pv.vi_tri,
    pv.hinh_thuc,
    pv.nguoi_phong_van,
  ];
}

// Các dòng tiêu đề phía trên bảng
export function tieuDeLichPV(tu: string, den: string, soDong: number): string[] {
  const khoang =
    tu === den
      ? `${thuCuaNgay(tu)}, ngày ${ngayDayDu(tu)}`
      : `Từ ngày ${ngayDayDu(tu)} đến ngày ${ngayDayDu(den)}`;
  return [
    "LỊCH PHỎNG VẤN ỨNG VIÊN",
    "Công ty Nông nghiệp Nam Lào (THACO AGRI)",
    `${khoang} - ${soDong} cuộc phỏng vấn`,
  ];
}

export function tenFileLichPV(tu: string, den: string): string {
  const a = tu.replace(/-/g, "");
  const b = den.replace(/-/g, "");
  return `LichPhongVan_${a}${a === b ? "" : "_" + b}.xlsx`;
}

export async function taiLichPV(ds: DongLich[], tu: string, den: string): Promise<void> {
  const bytes = await taoFileExcel(
    "LichPhongVan",
    COT_LICH_PV,
    ds.map((d, i) => hangLichPV(d, i + 1)),
    { dongTieuDe: tieuDeLichPV(tu, den, ds.length), inNgang: true }
  );
  taiExcelVeMay(bytes, tenFileLichPV(tu, den));
}

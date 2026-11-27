// Xuất "Danh sách ứng viên bị Loại" ra file Excel
import { taiExcelVeMay, taoFileExcel, type Cell, type CotExcel } from "./xuatExcel";
import { trinhDoHienThi, type UngVien } from "./kieu";

export const COT_BI_LOAI: CotExcel[] = [
  { tieuDe: "STT", rong: 5 },
  { tieuDe: "Mã UV", rong: 10 },
  { tieuDe: "Thời gian ứng tuyển", rong: 17 },
  { tieuDe: "Họ và tên", rong: 22 },
  { tieuDe: "Giới tính", rong: 8 },
  { tieuDe: "Ngày sinh", rong: 11 },
  { tieuDe: "Số điện thoại", rong: 14 },
  { tieuDe: "Địa chỉ", rong: 26 },
  { tieuDe: "Trình độ chuyên môn", rong: 28 },
  { tieuDe: "Kinh nghiệm làm việc", rong: 36 },
  { tieuDe: "Vị trí ứng tuyển", rong: 22 },
  { tieuDe: "Nguồn thông tin", rong: 18 },
  { tieuDe: "Kết quả", rong: 20 },
  { tieuDe: "Lý do bị loại", rong: 40 },
  { tieuDe: "Ngày loại hồ sơ", rong: 17 },
];

export function hangBiLoai(u: UngVien, stt: number): Cell[] {
  const ngayLoai = u.ngay_loai || null;
  return [
    { so: stt },
    u.ma_uv,
    u.ngay_ung_tuyen ? { ngayGio: u.ngay_ung_tuyen } : null,
    u.ho_ten,
    u.gioi_tinh,
    u.ngay_sinh ? { ngay: u.ngay_sinh } : null,
    u.sdt,
    u.dia_chi,
    trinhDoHienThi(u),
    u.kinh_nghiem,
    u.vi_tri_ung_tuyen,
    u.nguon,
    u.ket_qua_pv,
    u.ly_do_loai,
    ngayLoai ? { ngayGio: ngayLoai } : null,
  ];
}

export async function taiDanhSachBiLoai(ds: UngVien[]): Promise<void> {
  const bytes = await taoFileExcel(
    "UngVienBiLoai",
    COT_BI_LOAI,
    ds.map((u, i) => hangBiLoai(u, i + 1)),
    {
      dongTieuDe: [
        "DANH SÁCH ỨNG VIÊN BỊ LOẠI",
        "Công ty Nông nghiệp Nam Lào (THACO AGRI)",
        `Tổng số: ${ds.length} hồ sơ`,
      ],
      inNgang: true,
    }
  );
  const h = new Date();
  const p2 = (n: number) => String(n).padStart(2, "0");
  taiExcelVeMay(
    bytes,
    `DanhSach_UngVienBiLoai_${h.getFullYear()}${p2(h.getMonth() + 1)}${p2(h.getDate())}.xlsx`
  );
}

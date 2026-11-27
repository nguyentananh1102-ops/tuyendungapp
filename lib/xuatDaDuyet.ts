// Xuất "Hồ sơ đã duyệt" ra file Excel: đủ các cột như danh sách ở Quản lý đề xuất, thêm STT và Ngày duyệt ở đầu
import { COT_DE_XUAT, hangDeXuat, taiExcelVeMay, taoFileExcel, type Cell, type CotExcel } from "./xuatExcel";
import { ngayDuyetCua, type DeXuat, type UngVien } from "./kieu";

export const COT_DA_DUYET: CotExcel[] = [
  { tieuDe: "STT", rong: 6 },
  { tieuDe: "Ngày duyệt", rong: 17 },
  ...COT_DE_XUAT,
];

export function hangDaDuyet(u: UngVien, d: DeXuat, stt: number): Cell[] {
  const ngay = ngayDuyetCua(d);
  return [{ so: stt }, ngay ? { ngayGio: ngay } : null, ...hangDeXuat(u, d)];
}

export async function taiDanhSachDaDuyet(ds: { uv: UngVien; dx: DeXuat }[]): Promise<void> {
  const bytes = await taoFileExcel(
    "HoSoDaDuyet",
    COT_DA_DUYET,
    ds.map((x, i) => hangDaDuyet(x.uv, x.dx, i + 1)),
    {
      dongTieuDe: [
        "DANH SÁCH HỒ SƠ ĐÃ DUYỆT",
        "Công ty Nông nghiệp Nam Lào (THACO AGRI)",
        `Tổng số: ${ds.length} hồ sơ`,
      ],
    }
  );
  const h = new Date();
  const p2 = (n: number) => String(n).padStart(2, "0");
  taiExcelVeMay(
    bytes,
    `DanhSach_HoSoDaDuyet_${h.getFullYear()}${p2(h.getMonth() + 1)}${p2(h.getDate())}.xlsx`
  );
}

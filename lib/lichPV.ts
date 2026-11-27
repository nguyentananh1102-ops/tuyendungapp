// Các hàm dùng chung cho trang "Lịch phỏng vấn ứng viên": tính ngày giờ (theo giờ máy người dùng)
// và ghép dữ liệu "Lịch sử phỏng vấn" với hồ sơ ứng viên.
import { type PhongVan, type UngVien, ngayLocal } from "./kieu";

const p2 = (n: number) => String(n).padStart(2, "0");

export const THU_TRONG_TUAN = [
  "Chủ nhật",
  "Thứ hai",
  "Thứ ba",
  "Thứ tư",
  "Thứ năm",
  "Thứ sáu",
  "Thứ bảy",
];

// Date -> "2026-11-24" (giờ máy người dùng)
export function khoaNgay(d: Date): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

// Ngày hôm nay, dạng "2026-11-24"
export function homNay(): string {
  return khoaNgay(new Date());
}

// "2026-11-24" -> Date lúc 00:00 giờ máy người dùng; null nếu không đúng dạng hoặc không có thật (ví dụ 31/02)
export function ngayTuKhoa(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const nam = parseInt(m[1], 10);
  const thang = parseInt(m[2], 10);
  const ngay = parseInt(m[3], 10);
  const d = new Date(nam, thang - 1, ngay);
  if (d.getFullYear() !== nam || d.getMonth() !== thang - 1 || d.getDate() !== ngay) return null;
  return d;
}

// Cộng/trừ n ngày: congNgay("2026-11-30", 1) = "2026-12-01"
export function congNgay(s: string, n: number): string {
  const d = ngayTuKhoa(s);
  if (!d) return s;
  d.setDate(d.getDate() + n);
  return khoaNgay(d);
}

// Số ngày từ a đến b (b - a)
export function soNgayGiua(a: string, b: string): number {
  const da = ngayTuKhoa(a);
  const db = ngayTuKhoa(b);
  if (!da || !db) return 0;
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

// "2026-11-24" -> "Thứ ba"
export function thuCuaNgay(s: string): string {
  const d = ngayTuKhoa(s);
  return d ? THU_TRONG_TUAN[d.getDay()] : "";
}

// "2026-11-24" -> "24/11/2026"
export function ngayDayDu(s: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

// "2026-11-24" -> "Thứ ba, 24/11/2026"
export function thuVaNgay(s: string): string {
  const thu = thuCuaNgay(s);
  const ngay = ngayDayDu(s);
  return thu && ngay ? `${thu}, ${ngay}` : ngay;
}

// Thời điểm 00:00 của ngày s (giờ máy người dùng) dạng chuỗi ISO, để lọc trên cơ sở dữ liệu
export function dauNgayISO(s: string): string {
  const d = ngayTuKhoa(s);
  return (d ?? new Date()).toISOString();
}

// Khoảng [00:00 ngày tu, 00:00 ngày sau ngày den) dạng ISO: lấy mọi lần phỏng vấn từ ngày tu đến hết ngày den
export function khoangISO(tu: string, den: string): { tu: string; den: string } {
  return { tu: dauNgayISO(tu), den: dauNgayISO(congNgay(den, 1)) };
}

// "14:00" (giờ máy người dùng)
export function gioPV(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

// Một dòng của lịch: một lần phỏng vấn + hồ sơ ứng viên tương ứng
export type DongLich = { pv: PhongVan; uv: UngVien };

// Ghép lịch sử phỏng vấn với ứng viên, giữ các lần nằm trong khoảng ngày tu..den (đã gồm ngày den),
// xếp theo giờ phỏng vấn tăng dần.
export function ghepLich(pvs: PhongVan[], uvs: UngVien[], tu: string, den: string): DongLich[] {
  const theoId = new Map<string, UngVien>();
  for (const u of uvs) theoId.set(u.id, u);
  const kq: DongLich[] = [];
  for (const p of pvs) {
    const u = theoId.get(p.ung_vien_id);
    if (!u || !p.ngay) continue;
    const n = ngayLocal(p.ngay);
    if (!n || n < tu || n > den) continue;
    kq.push({ pv: p, uv: u });
  }
  kq.sort((a, b) => {
    const t = new Date(a.pv.ngay as string).getTime() - new Date(b.pv.ngay as string).getTime();
    return t !== 0 ? t : a.uv.ho_ten.localeCompare(b.uv.ho_ten, "vi");
  });
  return kq;
}

// Hình thức phỏng vấn có phải "Online" không (không phân biệt hoa/thường)
export function laOnline(hinhThuc?: string | null): boolean {
  return (hinhThuc ?? "").toLowerCase().indexOf("online") >= 0;
}

// Tạo nội dung "Thư mời phỏng vấn" tự động từ hồ sơ ứng viên + lần phỏng vấn (để sao chép gửi cho ứng viên).
// Xưng hô theo giới tính: Nam = anh, Nữ = chị, chưa rõ giới tính = anh/chị.
import { type PhongVan, type UngVien, ngayLocal } from "./kieu";
import { laOnline, thuCuaNgay } from "./lichPV";

// Địa điểm phỏng vấn TRỰC TIẾP. Để trống thì thư ghi câu "sẽ được thông báo cụ thể trước buổi phỏng vấn".
// Muốn ghi sẵn địa chỉ thì điền vào giữa 2 dấu ngoặc kép, ví dụ: "Văn phòng Công ty, bản ABC, huyện XYZ".
export const DIA_DIEM_TRUC_TIEP = "";

const TAB = "\t";

// "Nam" -> "anh", "Nữ" -> "chị", còn lại -> "anh/chị"
export function xungHo(gioiTinh?: string | null): string {
  const g = (gioiTinh ?? "").normalize("NFC").trim().toLowerCase();
  if (g === "nam" || g === "male") return "anh";
  if (g === "nữ" || g === "nu" || g === "female") return "chị";
  return "anh/chị";
}

function VietHoa(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// "14h00"
function gioKieuH(iso?: string | null): string {
  const d = new Date(iso ?? "");
  if (isNaN(d.getTime())) return "";
  const p2 = (n: number) => String(n).padStart(2, "0");
  return `${p2(d.getHours())}h${p2(d.getMinutes())}`;
}

// "14h00 - Thứ ba - Ngày 24/11/2026"
export function thoiGianThuMoi(iso?: string | null): string {
  const ngay = ngayLocal(iso); // 2026-11-24
  if (!ngay) return "";
  const thu = thuCuaNgay(ngay);
  return `${gioKieuH(iso)} - ${thu} - Ngày ${ngay.slice(8, 10)}/${ngay.slice(5, 7)}/${ngay.slice(0, 4)}`;
}

export function taoThuMoi(uv: UngVien, pv: PhongVan): string {
  const xung = xungHo(uv.gioi_tinh);
  const ten = (uv.ho_ten ?? "").trim().replace(/\s+/g, " ");
  const online = laOnline(pv.hinh_thuc);
  const viTri = (pv.vi_tri ?? "").trim();

  const muc: [string, string][] = [
    ["Thời gian", thoiGianThuMoi(pv.ngay)],
    ["Hình thức", online ? "Phỏng vấn Online qua Zoom;" : "Phỏng vấn trực tiếp;"],
  ];
  if (online) {
    muc.push(["Link", "Link Zoom sẽ được gửi trước 10 phút trước khi bắt đầu phỏng vấn."]);
  } else {
    const diaDiem = DIA_DIEM_TRUC_TIEP.trim();
    muc.push([
      "Địa điểm",
      diaDiem || "Địa điểm phỏng vấn sẽ được Phòng Tuyển dụng thông báo cụ thể trước buổi phỏng vấn.",
    ]);
  }
  if (viTri) muc.push(["Vị trí", viTri]);

  const dong: string[] = [
    `Chào ${xung} ${ten},`,
    `Cảm ơn ${xung} đã quan tâm đến vị trí tuyển dụng của Công ty Nông nghiệp Nam Lào (thuộc THACO AGRI – Tập đoàn thành viên trực thuộc THACO GROUP). Như nội dung đã trao đổi, Phòng Tuyển dụng trân trọng kính mời ${xung} tham dự buổi phỏng vấn với thông tin như sau:`,
  ];
  muc.forEach(([nhan, giaTri], i) => {
    dong.push(`${i + 1}.${TAB}${nhan}${TAB}:${TAB}${giaTri}`);
  });
  dong.push(
    `${VietHoa(xung)} vui lòng xác nhận thư mời tham gia phỏng vấn để buổi phỏng vấn được tổ chức chu đáo.`,
    "Trân trọng./."
  );
  return dong.join("\n");
}

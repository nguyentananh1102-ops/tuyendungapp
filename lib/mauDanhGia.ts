// Phiếu đánh giá ứng viên (trang 2 của phiếu đề xuất): danh sách tiêu chí và văn bản mẫu có sẵn.
// Khi lập đề xuất, mỗi tiêu chí được điền sẵn văn bản mẫu; chỉ cần sửa chữ ở tiêu chí nào muốn đổi.
// Không sửa gì thì phiếu Word xuất ra đúng văn bản mẫu này.
import type { BoSung } from "./kieu";

export type KhoaDG =
  | "dg_kien_thuc"
  | "dg_ky_nang"
  | "dg_thai_do"
  | "dg_lanh_dao"
  | "dg_quan_tri"
  | "dg_chuyen_mon"
  | "dg_muc_tieu"
  | "dg_suc_khoe"
  | "dg_chung";

export type TieuChiDG = {
  khoa: KhoaDG;
  stt: string; // số thứ tự trong bảng đánh giá ("" = dòng Nhận xét chung)
  nhan: string; // tên tiêu chí
  mau: string; // văn bản mẫu (mỗi ý một dòng, bắt đầu bằng dấu "-")
};

export const TIEU_CHI_DG: TieuChiDG[] = [
  { khoa: "dg_kien_thuc", stt: "1", nhan: "Kiến thức", mau: "- Có kiến thức chuyên môn về khoa học kỹ thuật cây trồng." },
  { khoa: "dg_ky_nang", stt: "2", nhan: "Kỹ năng", mau: "- Có khả năng quản lý, đánh giá và phát triển đội ngũ CBNV;\n- Kỹ năng xử lý tình huống và giải quyết vấn đề;\n- Kỹ năng giao tiếp tốt." },
  { khoa: "dg_thai_do", stt: "3", nhan: "Thái độ", mau: "- Thể hiện thái độ nghiêm túc, trách nhiệm và chuyên nghiệp trong công việc;\n- Có tinh thần chủ động, cầu tiến, thường xuyên cập nhật kiến thức;\n- Phù hợp với môi trường làm việc yêu cầu sự phối hợp, chính xác và tính hệ thống." },
  { khoa: "dg_lanh_dao", stt: "4.1", nhan: "Năng lực — Lãnh đạo", mau: "- Có tư duy lãnh đạo, định hướng rõ ràng trong công việc; Có khả năng phân công, giám sát, đào tạo và dẫn dắt đội ngũ thực hiện tốt nhiệm vụ được giao." },
  { khoa: "dg_quan_tri", stt: "4.2", nhan: "Năng lực — Quản trị", mau: "- Có ý thức tuân thủ sự điều động theo đặc thù quản trị" },
  { khoa: "dg_chuyen_mon", stt: "4.3", nhan: "Năng lực — Chuyên môn", mau: "- Am hiểu quy trình, …\n- Chuyên môn đáp ứng nhu cầu …\n- Kỹ năng tin học văn phòng đáp ứng yêu cầu trong công tác quản lý số liệu, báo cáo." },
  { khoa: "dg_muc_tieu", stt: "5", nhan: "Mục tiêu", mau: "- Định hướng phát triển rõ ràng, mong muốn gắn bó lâu dài với công ty." },
  { khoa: "dg_suc_khoe", stt: "6", nhan: "Sức khoẻ", mau: "- Đáp ứng yêu cầu công việc." },
  { khoa: "dg_chung", stt: "", nhan: "Nhận xét chung", mau: "- Ứng viên đáp ứng được yêu cầu vị trí tuyển dụng." },
];

// Giá trị đang có hiệu lực của từng tiêu chí.
// Chưa từng lưu (undefined) = dùng văn bản mẫu; người dùng đã xóa trắng ("") = để trống.
export function danhGiaHienTai(b: BoSung | null | undefined): Record<KhoaDG, string> {
  const r = {} as Record<KhoaDG, string>;
  for (const t of TIEU_CHI_DG) r[t.khoa] = b?.[t.khoa] ?? t.mau;
  return r;
}

// Điền văn bản mẫu vào những tiêu chí chưa có (giữ nguyên các tiêu chí đã lưu)
export function dienMauDanhGia(b: BoSung | null | undefined): BoSung {
  return { ...(b ?? {}), ...danhGiaHienTai(b) };
}

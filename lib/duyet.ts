// Ghi tình trạng hồ sơ ở mục đề xuất tuyển dụng có kèm "ngày duyệt".
// Cột ngay_duyet chỉ có sau khi chạy file supabase-ho-so-da-duyet.sql. Nếu chưa chạy, vẫn lưu được bình thường
// (chỉ bỏ cột đó đi): lúc này ngày duyệt được lấy theo ngày cập nhật phiếu (updated_at).
import { supabase } from "./supabase";
import { thieuCotNgayDuyet } from "./kieu";

type KetQuaGhi = { error: { message: string } | null };

// Cập nhật phiếu đề xuất của một ứng viên (mỗi ứng viên có tối đa một phiếu, nên tìm theo ung_vien_id).
//  - ngayDuyet = undefined: không đụng đến cột ngay_duyet
//  - ngayDuyet = chuỗi ISO / null: ghi (hoặc xóa) cột ngay_duyet; nếu cơ sở dữ liệu chưa có cột này thì ghi lại không kèm cột đó
export async function capNhatDeXuat(
  ungVienId: string,
  giaTri: Record<string, unknown>,
  ngayDuyet?: string | null
): Promise<KetQuaGhi> {
  if (ngayDuyet === undefined) {
    return await supabase.from("de_xuat").update(giaTri).eq("ung_vien_id", ungVienId);
  }
  const a = await supabase
    .from("de_xuat")
    .update({ ...giaTri, ngay_duyet: ngayDuyet })
    .eq("ung_vien_id", ungVienId);
  if (a.error && thieuCotNgayDuyet(a.error.message)) {
    return await supabase.from("de_xuat").update(giaTri).eq("ung_vien_id", ungVienId);
  }
  return a;
}

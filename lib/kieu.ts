// Kiểu dữ liệu, danh mục cố định và các hàm định dạng dùng chung

export type UngVien = {
  id: string;
  ma_uv: string | null;
  ngay_ung_tuyen: string | null;
  ho_ten: string;
  gioi_tinh: string | null;
  ngay_sinh: string | null;
  dia_chi: string | null;
  sdt: string | null;
  trinh_do: string | null;
  chuyen_nganh: string | null;
  truong: string | null;
  nam_tot_nghiep: string | null;
  xep_loai: string | null;
  hoc_van: string | null;
  kinh_nghiem: string | null;
  vi_tri_ung_tuyen: string | null;
  muc_luong_mong_doi: string | null;
  cv_url: string | null;
  nguon: string | null;
  ket_qua_pv: string | null;
  // Chỉ có sau khi chạy file supabase-ung-vien-bi-loai.sql (hồ sơ có kết quả "Loại hồ sơ")
  ly_do_loai?: string | null;
  ngay_loai?: string | null;
};

export type PhongVan = {
  id: string;
  ung_vien_id: string;
  ngay: string | null;
  hinh_thuc: string | null;
  vi_tri: string | null;
  ket_qua: string | null;
  nhan_xet: string | null; // ghi chú lý do (không bắt buộc)
  nguoi_phong_van?: string | null; // người phỏng vấn (cột này có sau khi chạy SQL bổ sung nên có thể chưa có)
};

export type LienHe = {
  id: string;
  ung_vien_id: string;
  ngay: string;
  ket_qua: string | null;
  noi_dung: string | null;
};

// Các thông tin bổ sung để điền vào phiếu đề xuất (mục 3 — bắt buộc nhập đủ trước khi xuất Word)
export type BoSung = {
  gioi_tinh?: string;
  noi_sinh?: string;
  que_quan?: string;
  cccd_so?: string;
  cccd_ngay?: string;
  cccd_noi?: string;
  gia_dinh?: string;
  so_con?: string;
  chieu_cao?: string;
  can_nang?: string;
  noi_o?: string;
  noi_lam_viec?: string;
  nguoi_pv_1?: string;
  nguoi_pv_2?: string;
  // Ô đánh dấu đầu phiếu (mục 2)
  ly_do_tuyen?: string; // Thay thế / Thay NS điều chuyển / Theo định biên / Khác
  loai_tuyen?: string; // Dài hạn / Thời vụ / HĐ Cộng tác viên
  // Ngày nhận việc dự kiến: chỉ nhập tháng và năm, ngày để trống ("…/11/2026")
  nv_thang?: string;
  nv_nam?: string;
  // Phiếu đánh giá ứng viên (trang 2 của phiếu): mỗi tiêu chí một văn bản
  dg_kien_thuc?: string;
  dg_ky_nang?: string;
  dg_thai_do?: string;
  dg_lanh_dao?: string;
  dg_quan_tri?: string;
  dg_chuyen_mon?: string;
  dg_muc_tieu?: string;
  dg_suc_khoe?: string;
  dg_chung?: string;
};

export type DeXuat = {
  id: string;
  ung_vien_id: string;
  vi_tri: string | null;
  phong_ban: string | null;
  don_vi: string | null;
  uu_diem: string | null;
  han_che: string | null;
  muc_luong: string | null;
  don_vi_tinh: string | null;
  anh_the: string | null;
  nguoi_de_xuat: string | null;
  bo_sung: BoSung | null;
  tinh_trang: string | null;
  ly_do_tra: string | null;
  // Thời điểm bấm "Đã duyệt" (chỉ có sau khi chạy file supabase-ho-so-da-duyet.sql); chưa có thì lấy updated_at
  ngay_duyet?: string | null;
  updated_at?: string | null;
};

export const HINH_THUC_PV = ["Online", "Trực tiếp"];

export const GIOI_TINH = ["Nam", "Nữ"];
export const HON_NHAN = ["Độc thân", "Đã kết hôn", "Ly hôn", "Góa phụ"];

// Các ô của "3. Thông tin bổ sung cho phiếu" — tất cả đều bắt buộc trước khi xuất Word.
// Giới tính lưu ở hồ sơ ứng viên, "Người đề xuất" lưu ở phiếu đề xuất, còn lại nằm trong bo_sung.
export type KhoaMuc3 = keyof BoSung | "nguoi_de_xuat";
export const MUC_3: { khoa: KhoaMuc3; nhan: string }[] = [
  { khoa: "gioi_tinh", nhan: "Giới tính" },
  { khoa: "noi_sinh", nhan: "Nơi sinh" },
  { khoa: "que_quan", nhan: "Quê quán" },
  { khoa: "cccd_so", nhan: "Số CCCD / hộ chiếu" },
  { khoa: "cccd_ngay", nhan: "Ngày cấp" },
  { khoa: "cccd_noi", nhan: "Nơi cấp" },
  { khoa: "gia_dinh", nhan: "Tình trạng hôn nhân" },
  { khoa: "so_con", nhan: "Số con" },
  { khoa: "chieu_cao", nhan: "Chiều cao (cm)" },
  { khoa: "can_nang", nhan: "Cân nặng (kg)" },
  { khoa: "noi_o", nhan: "Nơi ở" },
  { khoa: "noi_lam_viec", nhan: "Nơi làm việc chính" },
  { khoa: "nguoi_pv_1", nhan: "Người phỏng vấn 1" },
  { khoa: "nguoi_pv_2", nhan: "Người phỏng vấn 2" },
  { khoa: "nguoi_de_xuat", nhan: "Người đề xuất (Giám đốc XN)" },
];

export function nhanMuc3(khoa: KhoaMuc3): string {
  return MUC_3.find((m) => m.khoa === khoa)?.nhan ?? khoa;
}

// Trả về danh sách ô của mục 3 còn để trống (rỗng = đã nhập đủ, được phép xuất Word).
// gioiTinh là giới tính đang có hiệu lực (hồ sơ ứng viên, hoặc giá trị cũ trong phiếu nếu hồ sơ chưa có).
export function mucBoSungThieu(
  gioiTinh: string | null | undefined,
  boSung: BoSung | null | undefined,
  nguoiDeXuat: string | null | undefined
): KhoaMuc3[] {
  const thieu: KhoaMuc3[] = [];
  for (const m of MUC_3) {
    const k = m.khoa;
    let v: string | null | undefined;
    if (k === "gioi_tinh") v = gioiTinh;
    else if (k === "nguoi_de_xuat") v = nguoiDeXuat;
    else v = boSung?.[k];
    if (!v || !v.trim()) thieu.push(k);
  }
  return thieu;
}

// "Đã duyệt": hồ sơ tự chuyển từ "Quản lý đề xuất tuyển dụng" sang mục "Hồ sơ đã duyệt"
export const DA_DUYET = "Đã duyệt";
export const TINH_TRANG_HS = ["Chưa trình", "Đã trình", "Bị trả hồ sơ", DA_DUYET];
export const TRA_HO_SO = "Bị trả hồ sơ";
// Tình trạng của hồ sơ khi được trả từ "Hồ sơ đã duyệt" về lại "Quản lý đề xuất tuyển dụng"
export const TT_KHI_TRA_DUYET = "Đã trình";

// Ngày duyệt của một phiếu đề xuất: ngày bấm "Đã duyệt"; phiếu duyệt khi chưa có cột ngay_duyet thì lấy ngày cập nhật phiếu
export function ngayDuyetCua(d: { ngay_duyet?: string | null; updated_at?: string | null }): string {
  return d.ngay_duyet || d.updated_at || "";
}

// Cơ sở dữ liệu báo chưa có cột ngay_duyet (chưa chạy file supabase-ho-so-da-duyet.sql)
export function thieuCotNgayDuyet(msg: string): boolean {
  return /ngay_duyet/i.test(msg) && /schema cache|Could not find the|column/i.test(msg);
}

export const TRINH_DO = [
  "Thạc sĩ",
  "Đại học",
  "Cao đẳng",
  "Trung cấp",
  "Sơ cấp",
  "Lao động phổ thông",
];
export const LDPT = "Lao động phổ thông";

// Các mục cố định mà chương trình dùng để tính toán, không cho đổi tên/xóa
export const CHUA_LIEN_HE = "Chưa liên hệ";
// Kết quả phỏng vấn (nhập ở "Lịch phỏng vấn ứng viên"): mỗi kết quả đưa hồ sơ sang một mục
export const DAT_PV = "Đạt phỏng vấn"; // hồ sơ tự chuyển sang "Quản lý đề xuất tuyển dụng"
export const KHONG_DAT_PV = "Không đạt phỏng vấn"; // hồ sơ tự chuyển sang "Danh sách ứng viên bị Loại" (bắt buộc nhập lý do)
export const XEM_XET = "Đang xem xét"; // hồ sơ quay về "Quản lý ứng viên" để bố trí cho vị trí khác
export const LOAI_HS = "Loại hồ sơ"; // giống "Không đạt phỏng vấn": sang "Danh sách ứng viên bị Loại" (bắt buộc nhập lý do)
// Dấu hiệu nội bộ (KHÔNG phải một kết quả để chọn): hồ sơ đã được chuyển sang "Lịch phỏng vấn ứng viên"
// và đang chờ nhập kết quả. Ghi ở cột kết quả phỏng vấn của hồ sơ nên không cần thêm cột mới trong cơ sở dữ liệu.
export const CHO_PV = "Chờ phỏng vấn";

// Bốn mục kết quả cố định (không đổi tên/xóa được trong Cấu hình cài đặt)
export const KQ_PV_CO_DINH = [DAT_PV, KHONG_DAT_PV, XEM_XET, LOAI_HS];

// Hồ sơ đang nằm ở mục nào của chương trình, suy ra từ kết quả phỏng vấn ghi ở hồ sơ:
//  - trống, "Đang xem xét" hoặc kết quả khác tự thêm -> Quản lý ứng viên
//  - "Chờ phỏng vấn" (dấu hiệu nội bộ)               -> Lịch phỏng vấn ứng viên (chờ nhập kết quả)
//  - "Đạt phỏng vấn"                                 -> Quản lý đề xuất tuyển dụng
//  - "Không đạt phỏng vấn" / "Loại hồ sơ"            -> Danh sách ứng viên bị Loại
export type MucHoSo = "ung-vien" | "lich" | "de-xuat" | "bi-loai";

export function mucCuaHoSo(kq: string | null | undefined): MucHoSo {
  if (kq === CHO_PV) return "lich";
  if (kq === DAT_PV) return "de-xuat";
  if (kq === KHONG_DAT_PV || kq === LOAI_HS) return "bi-loai";
  return "ung-vien";
}

// ten: tên mục trên menu; ngan: tên rút gọn để ghi trong dòng chật chỗ
export const MUC_HO_SO: Record<MucHoSo, { ten: string; ngan: string; href: string }> = {
  "ung-vien": { ten: "Quản lý ứng viên", ngan: "Quản lý ứng viên", href: "/ung-vien" },
  lich: { ten: "Lịch phỏng vấn ứng viên", ngan: "Chờ kết quả", href: "/lich-phong-van" },
  "de-xuat": { ten: "Quản lý đề xuất tuyển dụng", ngan: "Quản lý đề xuất", href: "/de-xuat" },
  "bi-loai": { ten: "Danh sách ứng viên bị Loại", ngan: "Danh sách bị Loại", href: "/ung-vien-bi-loai" },
};

// Kết quả đưa hồ sơ sang Danh sách ứng viên bị Loại (phải có lý do)
export function laBiLoai(kq: string | null | undefined): boolean {
  return mucCuaHoSo(kq) === "bi-loai";
}

// Hồ sơ đã rời khỏi "Quản lý ứng viên" (sang lịch phỏng vấn, mục đề xuất hoặc mục bị loại)
export function daChuyenMuc(u: { ket_qua_pv: string | null }): boolean {
  return mucCuaHoSo(u.ket_qua_pv) !== "ung-vien";
}

// Lần phỏng vấn p có phải lần mới nhất của ứng viên không (ds = các lần phỏng vấn của ứng viên, có hoặc chưa có p).
// Bằng giờ với lần khác vẫn tính là mới nhất. Chỉ lần mới nhất mới quyết định hồ sơ nằm ở mục nào.
export function laLanMoiNhat(
  p: { id: string; ngay: string | null },
  ds: { id: string; ngay: string | null }[]
): boolean {
  const t = (x: string | null) => {
    const n = x ? new Date(x).getTime() : NaN;
    return isNaN(n) ? -Infinity : n;
  };
  const mine = t(p.ngay);
  return ds.every((x) => x.id === p.id || t(x.ngay) <= mine);
}

// Hai nhóm lựa chọn ở đầu phiếu đề xuất
export const LY_DO_TUYEN = ["Thay thế", "Thay NS điều chuyển", "Theo định biên", "Khác"];
export const LOAI_TUYEN = ["Dài hạn", "Thời vụ", "HĐ Cộng tác viên"];
export const LY_DO_TUYEN_MD = "Theo định biên";
export const LOAI_TUYEN_MD = "Dài hạn";

export const KQ_LIEN_HE_MAC_DINH = [
  "Chưa liên hệ",
  "Không nghe máy",
  "Chưa trả lời tin nhắn",
  "Số liên hệ không đúng",
  "UV đã có việc làm",
  "UV thay đổi nhu cầu",
  "Đã kết nối Zalo",
];
export const KQ_PV_MAC_DINH = [
  "Đạt phỏng vấn",
  "Không đạt phỏng vấn",
  "Đang xem xét",
  "Ứng viên hủy nhu cầu",
  "Loại hồ sơ",
];

const p2 = (n: number) => String(n).padStart(2, "0");

// "8:15 16/10/2026"
export function fmtNgayGio(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${d.getHours()}:${p2(d.getMinutes())} ${p2(d.getDate())}/${p2(
    d.getMonth() + 1
  )}/${d.getFullYear()}`;
}

// "16/10/2026" (nhận chuỗi ngày dạng 2026-10-16 mà không bị lệch múi giờ)
export function fmtNgay(s?: string | null): string {
  if (!s) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  const d = new Date(s);
  if (isNaN(d.getTime())) return "";
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

// Chuyển giờ ISO sang chuỗi cho ô nhập datetime-local (giờ máy người dùng)
export function toInputDT(iso?: string | null): string {
  let d = iso ? new Date(iso) : new Date();
  if (isNaN(d.getTime())) d = new Date();
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(
    d.getHours()
  )}:${p2(d.getMinutes())}`;
}

export function fromInputDT(v: string): string {
  const d = new Date(v);
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

// Ngày (giờ máy người dùng) dạng 2026-10-16, dùng để so sánh bộ lọc
export function ngayLocal(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

export function trinhDoHienThi(u: UngVien): string {
  if (!u.trinh_do) return "";
  const phan =
    u.trinh_do === LDPT
      ? [u.trinh_do, u.hoc_van]
      : [u.trinh_do, u.chuyen_nganh, u.truong, u.nam_tot_nghiep, u.xep_loai];
  return phan.filter(Boolean).join(" - ");
}

// "Nhận xét và đánh giá" của phiếu: trước đây tách thành "Ưu điểm" và "Hạn chế", nay gộp thành một.
// Phiếu cũ còn cả hai thì ghép lại (mỗi phần một dòng).
export function danhGiaGop(dx: { uu_diem: string | null; han_che: string | null }): string {
  return [dx.uu_diem, dx.han_che]
    .map((x) => (x ?? "").trim())
    .filter(Boolean)
    .join("\n");
}

// Dòng "Trình độ chuyên môn" trên phiếu đề xuất (Word):
//  - Từ sơ cấp trở lên: Trung cấp - Ngành học - Trường học - Năm tốt nghiệp - Xếp loại tốt nghiệp
//  - Lao động phổ thông: Lao động phổ thông - (9/12)
export function trinhDoWord(u: UngVien): string {
  if (u.trinh_do === LDPT) {
    const hv = (u.hoc_van ?? "").trim();
    if (!hv) return LDPT;
    return `${LDPT} - ${/^\(.*\)$/.test(hv) ? hv : "(" + hv + ")"}`;
  }
  return [u.trinh_do, u.chuyen_nganh, u.truong, u.nam_tot_nghiep, u.xep_loai]
    .map((x) => (x ?? "").trim())
    .filter(Boolean)
    .join(" - ");
}

// Kết quả của lần liên hệ gần nhất; chưa có lần nào = "Chưa liên hệ"
export function ketQuaLienHeMoiNhat(ds: LienHe[]): string {
  if (ds.length === 0) return CHUA_LIEN_HE;
  let moi = ds[0];
  for (const x of ds) {
    if (new Date(x.ngay).getTime() > new Date(moi.ngay).getTime()) moi = x;
  }
  return moi.ket_qua || CHUA_LIEN_HE;
}

// Chuyển lỗi kỹ thuật của cơ sở dữ liệu thành lời nhắc dễ hiểu
export function thongBaoLoi(msg: string): string {
  // Cột "Người phỏng vấn" chỉ có sau khi chạy file supabase-lich-phong-van.sql
  if (/nguoi_phong_van/i.test(msg) && /schema cache|Could not find the|column/i.test(msg)) {
    return (
      "Cơ sở dữ liệu chưa có cột “Người phỏng vấn”. Hãy chạy file supabase-lich-phong-van.sql trong " +
      "Supabase (mục SQL Editor), đợi vài giây rồi bấm Lưu lại. (Hoặc để trống ô Người phỏng vấn để lưu tạm.)"
    );
  }
  // Cột "Lý do loại" chỉ có sau khi chạy file supabase-ung-vien-bi-loai.sql
  if (/ly_do_loai|ngay_loai/i.test(msg) && /schema cache|Could not find the|column/i.test(msg)) {
    return (
      "Cơ sở dữ liệu chưa có cột “Lý do loại”. Hãy chạy file supabase-ung-vien-bi-loai.sql trong " +
      "Supabase (mục SQL Editor), đợi vài giây rồi bấm lưu lại."
    );
  }
  // Cột "Ngày duyệt" chỉ có sau khi chạy file supabase-ho-so-da-duyet.sql
  if (thieuCotNgayDuyet(msg)) {
    return (
      "Cơ sở dữ liệu chưa có cột “Ngày duyệt”. Hãy chạy file supabase-ho-so-da-duyet.sql trong " +
      "Supabase (mục SQL Editor), đợi vài giây rồi thử lại."
    );
  }
  if (/schema cache|Could not find the/i.test(msg)) {
    return (
      msg +
      " — Cơ sở dữ liệu chưa có cột này. Hãy thêm cột theo hướng dẫn (lệnh SQL alter table), đợi vài giây rồi tải lại trang (F5)."
    );
  }
  return msg;
}

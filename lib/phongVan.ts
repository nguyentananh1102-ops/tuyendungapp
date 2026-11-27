// Các thao tác ghi dữ liệu của luồng: Quản lý ứng viên -> Lịch phỏng vấn ứng viên -> (Đề xuất | Bị loại | quay lại).
// Mọi thao tác đều trả về lỗi dạng chữ (rỗng = thành công) và, khi cần, một hàm "hoanTac" để đưa dữ liệu về như cũ.
// Không cần thêm cột mới trong cơ sở dữ liệu: vị trí của hồ sơ được ghi ở cột kết quả phỏng vấn (xem CHO_PV trong kieu.ts).
import { supabase } from "./supabase";
import {
  CHO_PV,
  LOAI_HS,
  type MucHoSo,
  type PhongVan,
  type UngVien,
  laBiLoai,
  laLanMoiNhat,
  mucCuaHoSo,
  thongBaoLoi,
} from "./kieu";

// Thông tin lịch phỏng vấn nhập ở cửa sổ "Chuyển phỏng vấn"
export type ThongTinLich = {
  ngay: string; // giờ phỏng vấn, dạng ISO
  hinhThuc: string;
  viTri: string;
  nguoi: string; // người phỏng vấn (có thể để trống)
};

export type KetQuaChuyen = {
  loi: string;
  hoanTac: () => Promise<string>; // trả về chữ báo lỗi, rỗng = đã hoàn tác xong
};

const KHONG_LAM_GI = async () => "";

// BƯỚC 2. Chuyển hồ sơ từ "Quản lý ứng viên" sang "Lịch phỏng vấn ứng viên":
// tạo một lần phỏng vấn (chưa có kết quả) cho mỗi hồ sơ, rồi đánh dấu hồ sơ là "Chờ phỏng vấn".
export async function chuyenSangLich(ds: UngVien[], tt: ThongTinLich): Promise<KetQuaChuyen> {
  if (ds.length === 0) return { loi: "Chưa chọn hồ sơ nào.", hoanTac: KHONG_LAM_GI };
  const nguoi = tt.nguoi.trim();
  const dong = ds.map((u) => ({
    ung_vien_id: u.id,
    ngay: tt.ngay,
    hinh_thuc: tt.hinhThuc,
    vi_tri: tt.viTri.trim() || null,
    // Chỉ gửi cột "người phỏng vấn" khi có dùng đến, để app vẫn lưu được nếu chưa chạy SQL bổ sung cột này
    ...(nguoi ? { nguoi_phong_van: nguoi } : {}),
  }));
  const idUV = ds.map((u) => u.id);

  const a = await supabase.from("phong_van").insert(dong).select("id");
  if (a.error) return { loi: thongBaoLoi(a.error.message), hoanTac: KHONG_LAM_GI };
  const idPV: string[] = ((a.data ?? []) as { id: string }[]).map((x) => x.id);

  // Xóa các lần phỏng vấn vừa tạo (dùng khi lỗi giữa chừng hoặc khi bấm Hoàn tác)
  const xoaLichVuaTao = () =>
    idPV.length === dong.length
      ? supabase.from("phong_van").delete().in("id", idPV)
      : supabase.from("phong_van").delete().in("ung_vien_id", idUV).eq("ngay", tt.ngay);

  const b = await supabase.from("ung_vien").update({ ket_qua_pv: CHO_PV }).in("id", idUV);
  if (b.error) {
    // Không chuyển được hồ sơ thì gỡ luôn lịch vừa tạo, tránh bấm chuyển lại bị trùng lịch
    await xoaLichVuaTao();
    return { loi: thongBaoLoi(b.error.message), hoanTac: KHONG_LAM_GI };
  }

  return {
    loi: "",
    hoanTac: async () => {
      const d = await xoaLichVuaTao();
      if (d.error) return thongBaoLoi(d.error.message);
      // Trả kết quả cũ cho từng hồ sơ (hồ sơ mới thì để trống, hồ sơ "Đang xem xét" thì về lại "Đang xem xét")
      const nhom = new Map<string, string[]>();
      for (const u of ds) {
        const k = u.ket_qua_pv ?? "";
        const a2 = nhom.get(k) ?? [];
        a2.push(u.id);
        nhom.set(k, a2);
      }
      for (const [k, ids] of Array.from(nhom.entries())) {
        const r = await supabase
          .from("ung_vien")
          .update({ ket_qua_pv: k === "" ? null : k })
          .in("id", ids);
        if (r.error) return thongBaoLoi(r.error.message);
      }
      return "";
    },
  };
}

export type KetQuaLuu = {
  loi: string;
  // Nơi hồ sơ nằm sau khi lưu; null = hồ sơ không đổi chỗ (kết quả chỉ ghi vào lịch sử vì không phải lần phỏng vấn mới nhất)
  muc: MucHoSo | null;
  hoanTac: () => Promise<string>;
};

// BƯỚC 3. Lưu kết quả của một lần phỏng vấn và đưa hồ sơ sang mục tương ứng:
//   Đạt phỏng vấn                      -> Quản lý đề xuất tuyển dụng
//   Không đạt phỏng vấn / Loại hồ sơ   -> Danh sách ứng viên bị Loại (ghiChu là lý do, bắt buộc)
//   Đang xem xét (hoặc kết quả khác)   -> quay về Quản lý ứng viên để bố trí cho vị trí khác
//   để trống                           -> hồ sơ ở Lịch phỏng vấn, mục "Chờ kết quả"
// Chỉ lần phỏng vấn MỚI NHẤT của ứng viên mới đổi chỗ hồ sơ; lần cũ chỉ được ghi vào lịch sử.
export async function luuKetQuaPV(p: {
  uv: UngVien;
  pv: PhongVan;
  ketQua: string; // "" = chưa có kết quả
  ghiChu: string;
}): Promise<KetQuaLuu> {
  const { uv, pv } = p;
  const ketQua = p.ketQua.trim();
  const ghiChu = p.ghiChu.trim();
  const loi = (msg: string): KetQuaLuu => ({ loi: thongBaoLoi(msg), muc: null, hoanTac: KHONG_LAM_GI });

  // 1. Đọc các lần phỏng vấn của ứng viên để biết đây có phải lần mới nhất không (chưa ghi gì nên lỗi thì không mất gì)
  const t = await supabase.from("phong_van").select("id, ngay").eq("ung_vien_id", uv.id);
  if (t.error) return loi(t.error.message);
  const moiNhat = laLanMoiNhat(pv, (t.data ?? []) as { id: string; ngay: string | null }[]);

  // 2. Ghi kết quả vào lần phỏng vấn
  const cuRow = { ket_qua: pv.ket_qua ?? null, nhan_xet: pv.nhan_xet ?? null };
  const a = await supabase
    .from("phong_van")
    .update({ ket_qua: ketQua || null, nhan_xet: ghiChu || null })
    .eq("id", pv.id);
  if (a.error) return loi(a.error.message);
  const khoiPhucRow = () => supabase.from("phong_van").update(cuRow).eq("id", pv.id);

  if (!moiNhat) {
    return {
      loi: "",
      muc: null,
      hoanTac: async () => {
        const r = await khoiPhucRow();
        return r.error ? thongBaoLoi(r.error.message) : "";
      },
    };
  }

  // 3. Đưa hồ sơ sang mục tương ứng
  const moi = ketQua === "" ? CHO_PV : ketQua;
  const dat: Record<string, string | null> = { ket_qua_pv: moi };
  const cuUV: Record<string, string | null> = { ket_qua_pv: uv.ket_qua_pv ?? null };
  if (laBiLoai(moi)) {
    dat.ly_do_loai = ghiChu;
    dat.ngay_loai = new Date().toISOString();
    cuUV.ly_do_loai = uv.ly_do_loai ?? null;
    cuUV.ngay_loai = uv.ngay_loai ?? null;
  } else if (uv.ly_do_loai || uv.ngay_loai) {
    // Hồ sơ từng bị loại nay có kết quả khác: gỡ lý do cũ. (Chỉ gửi hai cột này khi cần, để các lần lưu thường không phụ thuộc vào chúng.)
    dat.ly_do_loai = null;
    dat.ngay_loai = null;
    cuUV.ly_do_loai = uv.ly_do_loai ?? null;
    cuUV.ngay_loai = uv.ngay_loai ?? null;
  }
  const b = await supabase.from("ung_vien").update(dat).eq("id", uv.id);
  if (b.error) {
    await khoiPhucRow(); // không đổi được chỗ hồ sơ thì trả lần phỏng vấn về như cũ
    return loi(b.error.message);
  }

  return {
    loi: "",
    muc: mucCuaHoSo(moi),
    hoanTac: async () => {
      const r1 = await supabase.from("ung_vien").update(cuUV).eq("id", uv.id);
      if (r1.error) return thongBaoLoi(r1.error.message);
      const r2 = await khoiPhucRow();
      return r2.error ? thongBaoLoi(r2.error.message) : "";
    },
  };
}

// Câu thông báo sau khi lưu kết quả
export function noiDungSauKetQua(ten: string, ketQua: string, muc: MucHoSo | null): string {
  if (muc === null) {
    return `Đã lưu kết quả “${ketQua || "chưa có"}” của ${ten} vào lịch sử phỏng vấn. Hồ sơ không đổi chỗ vì đây không phải lần phỏng vấn mới nhất.`;
  }
  if (muc === "de-xuat") {
    return `Đã lưu kết quả “${ketQua}” của ${ten}. Hồ sơ đã chuyển sang mục Quản lý đề xuất tuyển dụng.`;
  }
  if (muc === "bi-loai") {
    return `Đã lưu kết quả “${ketQua}” của ${ten}. Hồ sơ đã chuyển sang Danh sách ứng viên bị Loại.`;
  }
  if (muc === "lich") {
    return `Đã xóa kết quả phỏng vấn của ${ten}. Hồ sơ vẫn ở Lịch phỏng vấn, mục “Chờ kết quả”.`;
  }
  return `Đã lưu kết quả “${ketQua}” của ${ten}. Hồ sơ đã quay về Quản lý ứng viên để tiếp tục bố trí cho vị trí khác.`;
}

// Xóa một lần phỏng vấn (hủy lịch hoặc xóa khỏi lịch sử).
// Hồ sơ đang "Chờ phỏng vấn" mà không còn lần phỏng vấn nào chưa có kết quả thì tự quay về Quản lý ứng viên,
// để không có hồ sơ nào "mất tích" (không nằm ở mục nào).
export async function xoaLanPhongVan(
  uv: UngVien,
  pv: PhongVan
): Promise<{ loi: string; veQuanLy: boolean }> {
  const a = await supabase.from("phong_van").delete().eq("id", pv.id);
  if (a.error) return { loi: thongBaoLoi(a.error.message), veQuanLy: false };
  if (uv.ket_qua_pv !== CHO_PV) return { loi: "", veQuanLy: false };
  const c = await supabase.from("phong_van").select("id, ket_qua").eq("ung_vien_id", uv.id);
  if (c.error) return { loi: thongBaoLoi(c.error.message), veQuanLy: false };
  const conCho = ((c.data ?? []) as { id: string; ket_qua: string | null }[]).some((x) => !x.ket_qua);
  if (conCho) return { loi: "", veQuanLy: false };
  const b = await supabase.from("ung_vien").update({ ket_qua_pv: null }).eq("id", uv.id);
  if (b.error) return { loi: thongBaoLoi(b.error.message), veQuanLy: false };
  return { loi: "", veQuanLy: true };
}

// Sàng lọc ở Quản lý ứng viên: loại hồ sơ ngay, không cần phỏng vấn (ví dụ ứng viên đổi nguyện vọng, không còn nhu cầu).
// Hồ sơ chuyển sang Danh sách ứng viên bị Loại kèm lý do (bắt buộc). Hoàn tác = trả lại đúng như cũ.
export async function loaiHoSo(uv: UngVien, lyDo: string): Promise<KetQuaChuyen> {
  const t = lyDo.trim();
  if (!t) return { loi: "Hãy nhập lý do loại hồ sơ.", hoanTac: KHONG_LAM_GI };
  const cu = {
    ket_qua_pv: uv.ket_qua_pv ?? null,
    ly_do_loai: uv.ly_do_loai ?? null,
    ngay_loai: uv.ngay_loai ?? null,
  };
  const a = await supabase
    .from("ung_vien")
    .update({ ket_qua_pv: LOAI_HS, ly_do_loai: t, ngay_loai: new Date().toISOString() })
    .eq("id", uv.id);
  if (a.error) return { loi: thongBaoLoi(a.error.message), hoanTac: KHONG_LAM_GI };
  return {
    loi: "",
    hoanTac: async () => {
      const r = await supabase.from("ung_vien").update(cu).eq("id", uv.id);
      return r.error ? thongBaoLoi(r.error.message) : "";
    },
  };
}

// Trả hồ sơ đang "Chờ phỏng vấn" về Quản lý ứng viên (giữ nguyên các lần phỏng vấn đã ghi)
export async function traVeQuanLy(uv: UngVien): Promise<string> {
  const b = await supabase.from("ung_vien").update({ ket_qua_pv: null }).eq("id", uv.id);
  return b.error ? thongBaoLoi(b.error.message) : "";
}

// Ngày (dạng 2026-11-28) mà trang Lịch phỏng vấn nên mở ra khi bấm liên kết "Mở Lịch phỏng vấn" từ thông báo
// (trang Lịch đọc khóa này lúc vừa mở, không dùng địa chỉ có tham số để tránh lỗi khi chạy thật)
const KHOA_NGAY_LICH = "lich-phong-van:ngay";

export function datNgayMoLich(ngay: string): void {
  try {
    sessionStorage.setItem(KHOA_NGAY_LICH, ngay);
  } catch {
    /* trình duyệt không cho lưu: trang Lịch sẽ mở ở hôm nay */
  }
}

export function docNgayMoLich(): string {
  try {
    const v = sessionStorage.getItem(KHOA_NGAY_LICH) ?? "";
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
  } catch {
    return "";
  }
}

export function xoaNgayMoLich(): void {
  try {
    sessionStorage.removeItem(KHOA_NGAY_LICH);
  } catch {
    /* bỏ qua */
  }
}

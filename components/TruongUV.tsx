"use client";

import {
  GIOI_TINH,
  LDPT,
  LOAI_HS,
  TRINH_DO,
  type UngVien,
  fromInputDT,
  toInputDT,
} from "@/lib/kieu";
import { nhan, o, oDien } from "@/lib/ui";
import OChonNgay from "./OChonNgay";

// Dữ liệu trên form (toàn bộ là chuỗi để dễ nhập)
export type FormUV = {
  ngay_ung_tuyen: string;
  ho_ten: string;
  gioi_tinh: string;
  ngay_sinh: string;
  dia_chi: string;
  sdt: string;
  trinh_do: string;
  chuyen_nganh: string;
  truong: string;
  nam_tot_nghiep: string;
  xep_loai: string;
  hoc_van: string;
  kinh_nghiem: string;
  vi_tri_ung_tuyen: string;
  muc_luong_mong_doi: string;
  cv_url: string;
  nguon: string;
  ket_qua_pv: string;
  ly_do_loai: string; // chỉ dùng khi kết quả phỏng vấn = "Loại hồ sơ"
  ngay_loai: string; // thời điểm bị loại (giữ nguyên khi chỉ sửa lý do)
};

export function formTuUV(u: UngVien | null): FormUV {
  return {
    ngay_ung_tuyen: toInputDT(u?.ngay_ung_tuyen ?? null),
    ho_ten: u?.ho_ten ?? "",
    gioi_tinh: u?.gioi_tinh ?? "",
    ngay_sinh: u?.ngay_sinh ?? "",
    dia_chi: u?.dia_chi ?? "",
    sdt: u?.sdt ?? "",
    trinh_do: u?.trinh_do ?? "",
    chuyen_nganh: u?.chuyen_nganh ?? "",
    truong: u?.truong ?? "",
    nam_tot_nghiep: u?.nam_tot_nghiep ?? "",
    xep_loai: u?.xep_loai ?? "",
    hoc_van: u?.hoc_van ?? "",
    kinh_nghiem: u?.kinh_nghiem ?? "",
    vi_tri_ung_tuyen: u?.vi_tri_ung_tuyen ?? "",
    muc_luong_mong_doi: u?.muc_luong_mong_doi ?? "",
    cv_url: u?.cv_url ?? "",
    nguon: u?.nguon ?? "",
    ket_qua_pv: u?.ket_qua_pv ?? "",
    ly_do_loai: u?.ly_do_loai ?? "",
    ngay_loai: u?.ngay_loai ?? "",
  };
}

// Chuyển dữ liệu form thành dữ liệu lưu vào Supabase.
// boKetQua = true: không ghi kết quả phỏng vấn của hồ sơ (kết quả chỉ đổi ở Lịch phỏng vấn ứng viên), nên lưu thông tin
// hồ sơ ở Quản lý ứng viên không bao giờ đè lên vị trí hồ sơ mà đồng nghiệp vừa đổi.
export function payloadTuForm(f: FormUV, boKetQua = false) {
  const ldpt = f.trinh_do === LDPT;
  const coMon = f.trinh_do !== "" && !ldpt;
  const ketQua = boKetQua
    ? {}
    : {
        ket_qua_pv: f.ket_qua_pv || null,
        // Lý do loại chỉ gửi đi khi cần (đang loại hồ sơ, hoặc gỡ lý do cũ khi hồ sơ được đưa về trạng thái khác),
        // để mọi thao tác lưu khác vẫn chạy được ngay cả khi chưa chạy SQL thêm cột này.
        ...(f.ket_qua_pv === LOAI_HS
          ? {
              ly_do_loai: f.ly_do_loai.trim() || null,
              ngay_loai: f.ngay_loai || new Date().toISOString(),
            }
          : f.ly_do_loai || f.ngay_loai
            ? { ly_do_loai: null, ngay_loai: null }
            : {}),
      };
  return {
    ngay_ung_tuyen: fromInputDT(f.ngay_ung_tuyen),
    ho_ten: f.ho_ten.trim(),
    gioi_tinh: f.gioi_tinh || null,
    ngay_sinh: f.ngay_sinh || null,
    dia_chi: f.dia_chi.trim() || null,
    sdt: f.sdt.trim() || null,
    trinh_do: f.trinh_do || null,
    hoc_van: ldpt ? f.hoc_van.trim() || null : null,
    chuyen_nganh: coMon ? f.chuyen_nganh.trim() || null : null,
    truong: coMon ? f.truong.trim() || null : null,
    nam_tot_nghiep: coMon ? f.nam_tot_nghiep.trim() || null : null,
    xep_loai: coMon ? f.xep_loai.trim() || null : null,
    kinh_nghiem: f.kinh_nghiem.trim() || null,
    vi_tri_ung_tuyen: f.vi_tri_ung_tuyen.trim() || null,
    muc_luong_mong_doi: f.muc_luong_mong_doi.trim() || null,
    cv_url: f.cv_url.trim() || null,
    nguon: f.nguon.trim() || null,
    ...ketQua,
  };
}

type Thay = React.ChangeEvent<
  HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
>;

export default function TruongUV({
  f,
  set,
  kqPV,
  hienKQPV = true,
  hienGioiTinh = true,
  daDien,
}: {
  f: FormUV;
  set: (f: FormUV) => void;
  kqPV: string[];
  hienKQPV?: boolean;
  hienGioiTinh?: boolean; // trong phiếu đề xuất, giới tính nhập ở mục 3 nên ẩn ở đây
  daDien?: ReadonlySet<string>; // các ô vừa được "Đọc CV" tự điền: tô vàng để người dùng kiểm tra
}) {
  const c = (k: keyof FormUV) => (e: Thay) => set({ ...f, [k]: e.target.value });
  const kieu = (k: keyof FormUV) => (daDien?.has(k) ? oDien : o);
  const ldpt = f.trinh_do === LDPT;
  const coMon = f.trinh_do !== "" && !ldpt;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div>
        <label className={nhan}>Thời gian ứng tuyển (ngày gửi hồ sơ)</label>
        <input
          className={o}
          type="datetime-local"
          value={f.ngay_ung_tuyen}
          onChange={c("ngay_ung_tuyen")}
          required
        />
      </div>
      <div>
        <label className={nhan}>Họ và tên *</label>
        <input className={kieu("ho_ten")} value={f.ho_ten} onChange={c("ho_ten")} required />
      </div>
      <div>
        <label className={nhan}>Ngày sinh</label>
        <OChonNgay
          value={f.ngay_sinh}
          onChange={(iso) => set({ ...f, ngay_sinh: iso })}
          ariaLabel="Ngày sinh"
          className={kieu("ngay_sinh")}
        />
      </div>
      {hienGioiTinh ? (
        <div>
          <label className={nhan}>Giới tính</label>
          <select className={kieu("gioi_tinh")} value={f.gioi_tinh} onChange={c("gioi_tinh")}>
            <option value="">— Chọn —</option>
            {GIOI_TINH.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      ) : (
        <div className="hidden sm:block" />
      )}
      <div>
        <label className={nhan}>Số điện thoại</label>
        <input className={kieu("sdt")} value={f.sdt} onChange={c("sdt")} />
      </div>
      <div>
        <label className={nhan}>Nguồn thông tin</label>
        <input
          className={o}
          value={f.nguon}
          onChange={c("nguon")}
          placeholder="Ví dụ: Facebook, Zalo, người quen giới thiệu"
        />
      </div>
      <div className="sm:col-span-2">
        <label className={nhan}>Địa chỉ thường trú</label>
        <input className={kieu("dia_chi")} value={f.dia_chi} onChange={c("dia_chi")} />
      </div>

      <div className="sm:col-span-2">
        <label className={nhan}>Trình độ chuyên môn</label>
        <select className={kieu("trinh_do")} value={f.trinh_do} onChange={c("trinh_do")}>
          <option value="">— Chọn —</option>
          {TRINH_DO.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>

      {ldpt && (
        <div className="sm:col-span-2">
          <label className={nhan}>Trình độ học vấn (ví dụ: 10/12)</label>
          <input className={kieu("hoc_van")} value={f.hoc_van} onChange={c("hoc_van")} placeholder="10/12" />
        </div>
      )}

      {coMon && (
        <>
          <div>
            <label className={nhan}>Chuyên ngành</label>
            <input className={kieu("chuyen_nganh")} value={f.chuyen_nganh} onChange={c("chuyen_nganh")} />
          </div>
          <div>
            <label className={nhan}>Trường</label>
            <input className={kieu("truong")} value={f.truong} onChange={c("truong")} />
          </div>
          <div>
            <label className={nhan}>Năm tốt nghiệp</label>
            <input className={kieu("nam_tot_nghiep")} value={f.nam_tot_nghiep} onChange={c("nam_tot_nghiep")} placeholder="2023" />
          </div>
          <div>
            <label className={nhan}>Xếp loại tốt nghiệp</label>
            <input
              className={kieu("xep_loai")}
              list="ds-xep-loai"
              value={f.xep_loai}
              onChange={c("xep_loai")}
              placeholder="Khá"
            />
            <datalist id="ds-xep-loai">
              <option value="Xuất sắc" />
              <option value="Giỏi" />
              <option value="Khá" />
              <option value="Trung bình khá" />
              <option value="Trung bình" />
            </datalist>
          </div>
        </>
      )}

      <div className="sm:col-span-2">
        <label className={nhan}>Kinh nghiệm làm việc</label>
        <textarea
          className={kieu("kinh_nghiem")}
          rows={3}
          value={f.kinh_nghiem}
          onChange={c("kinh_nghiem")}
          placeholder="Ví dụ: 2019-2021: Công nhân tại Công ty X"
        />
      </div>

      <div>
        <label className={nhan}>Vị trí ứng tuyển</label>
        <input
          className={kieu("vi_tri_ung_tuyen")}
          value={f.vi_tri_ung_tuyen}
          onChange={c("vi_tri_ung_tuyen")}
          placeholder="Ví dụ: Công nhân vận hành"
        />
      </div>
      <div>
        <label className={nhan}>Mức lương mong đợi</label>
        <input
          className={kieu("muc_luong_mong_doi")}
          value={f.muc_luong_mong_doi}
          onChange={c("muc_luong_mong_doi")}
          placeholder="Ví dụ: 8.000.000 hoặc Thỏa thuận"
        />
      </div>
      <div className="sm:col-span-2">
        <label className={nhan}>CV ứng viên (dán đường link)</label>
        <input
          className={o}
          value={f.cv_url}
          onChange={c("cv_url")}
          placeholder="https://..."
        />
      </div>

      {hienKQPV && (
        <div className="sm:col-span-2">
          <label className={nhan}>Kết quả phỏng vấn</label>
          <select className={o} value={f.ket_qua_pv} onChange={c("ket_qua_pv")}>
            <option value="">— Chưa có kết quả —</option>
            {kqPV.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      )}

      {hienKQPV && f.ket_qua_pv === LOAI_HS && (
        <div className="sm:col-span-2">
          <label className={nhan}>
            Lý do loại hồ sơ <span className="text-red-600">*</span>
          </label>
          <textarea
            className={o}
            rows={2}
            value={f.ly_do_loai}
            onChange={c("ly_do_loai")}
            required
            placeholder="Bắt buộc nhập. Lưu xong, hồ sơ tự chuyển sang Danh sách ứng viên bị Loại."
          />
        </div>
      )}
    </div>
  );
}

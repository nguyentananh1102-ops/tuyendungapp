"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useCauHinh } from "@/lib/cauhinh";
import { CHO_PV, CHUA_LIEN_HE, DAT_PV, KHONG_DAT_PV, KQ_PV_CO_DINH, LOAI_HS, XEM_XET } from "@/lib/kieu";
import { nutChinh, nutNho, o } from "@/lib/ui";

async function luuDanhSach(khoa: string, ds: string[]): Promise<string> {
  const { error } = await supabase
    .from("cau_hinh")
    .upsert({ khoa, gia_tri: ds }, { onConflict: "khoa" });
  return error ? error.message : "";
}

export default function TrangCauHinh() {
  const { kqLienHe, kqPV } = useCauHinh();

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">CẤU HÌNH CÀI ĐẶT</h1>
      <p className="text-sm text-gray-600">
        Chỉnh sửa các danh mục lựa chọn (check list) dùng ở mục Quản lý ứng viên và Lịch phỏng vấn ứng viên. Mục có chữ “cố định” được
        chương trình dùng để tính toán nên không đổi tên hoặc xóa được.
      </p>

      {/* key giúp danh sách nạp lại đúng sau khi tải xong dữ liệu */}
      <DanhSachSua
        key={"lh-" + kqLienHe.join("|")}
        tieuDe="Kết quả liên hệ ứng viên"
        khoaCung={[CHUA_LIEN_HE]}
        hienTai={kqLienHe}
        luu={(ds) => luuDanhSach("ket_qua_lien_he", ds)}
      />
      <DanhSachSua
        key={"pv-" + kqPV.join("|")}
        tieuDe="Kết quả phỏng vấn"
        ghiChu={`Kết quả được nhập ở trang Lịch phỏng vấn ứng viên, hồ sơ tự chuyển mục theo kết quả. “${DAT_PV}”: sang Quản lý đề xuất tuyển dụng. “${KHONG_DAT_PV}” và “${LOAI_HS}”: bắt buộc nhập lý do, sang Danh sách ứng viên bị Loại. “${XEM_XET}” và các kết quả khác do bạn thêm (ví dụ “Ứng viên hủy nhu cầu”): hồ sơ quay về Quản lý ứng viên để bố trí cho vị trí khác.`}
        khoaCung={KQ_PV_CO_DINH}
        biCam={[CHO_PV]}
        hienTai={kqPV}
        luu={(ds) => luuDanhSach("ket_qua_phong_van", ds)}
      />
    </div>
  );
}

function DanhSachSua({
  tieuDe,
  ghiChu,
  khoaCung,
  biCam = [],
  hienTai,
  luu,
}: {
  tieuDe: string;
  ghiChu?: string;
  khoaCung: string[]; // các mục cố định (không đổi tên, không xóa)
  biCam?: string[]; // tên chương trình dùng riêng, không cho đặt trùng
  hienTai: string[];
  luu: (ds: string[]) => Promise<string>;
}) {
  const [ds, setDs] = useState<string[]>([
    ...khoaCung.filter((k) => !hienTai.includes(k)),
    ...hienTai,
  ]);
  const [moi, setMoi] = useState("");
  const [tb, setTb] = useState("");
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);

  function them() {
    const t = moi.trim();
    if (!t) return;
    if (ds.includes(t)) {
      setLoi("Mục này đã có trong danh sách");
      return;
    }
    if (biCam.includes(t)) {
      setLoi(`“${t}” là tên chương trình dùng riêng, hãy đặt tên khác.`);
      return;
    }
    setLoi("");
    setTb("");
    setDs([...ds, t]);
    setMoi("");
  }

  async function luuLai() {
    const sach = ds.map((x) => x.trim());
    if (sach.some((x) => !x)) {
      setLoi("Có mục đang để trống");
      return;
    }
    if (new Set(sach).size !== sach.length) {
      setLoi("Có hai mục trùng tên");
      return;
    }
    const camDung = sach.find((x) => biCam.includes(x));
    if (camDung) {
      setLoi(`“${camDung}” là tên chương trình dùng riêng, hãy đặt tên khác.`);
      return;
    }
    setDang(true);
    setLoi("");
    const e = await luu(sach);
    setDang(false);
    if (e) setLoi(e);
    else setTb("Đã lưu");
  }

  return (
    <section className="space-y-3 rounded-xl bg-white p-4 shadow">
      <h2 className="font-semibold">{tieuDe}</h2>
      {ghiChu && <p className="text-xs text-gray-600">{ghiChu}</p>}
      <ul className="space-y-2">
        {ds.map((x, i) => {
          const cung = khoaCung.includes(x);
          return (
            <li key={i} className="flex items-center gap-2">
              <input
                className={o + (cung ? " bg-gray-100" : "")}
                value={x}
                disabled={cung}
                onChange={(e) => {
                  setTb("");
                  setDs(ds.map((y, j) => (j === i ? e.target.value : y)));
                }}
              />
              {cung ? (
                <span className="w-16 shrink-0 text-xs text-gray-500">cố định</span>
              ) : (
                <button
                  className={nutNho + " w-16 shrink-0 text-red-600"}
                  onClick={() => {
                    setTb("");
                    setDs(ds.filter((_, j) => j !== i));
                  }}
                >
                  Xóa
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex gap-2">
        <input
          className={o}
          placeholder="Thêm mục mới..."
          value={moi}
          onChange={(e) => setMoi(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              them();
            }
          }}
        />
        <button className={nutNho + " shrink-0"} onClick={them}>
          + Thêm
        </button>
      </div>

      <p className="text-xs text-amber-700">
        Lưu ý: đổi tên một mục sẽ không tự đổi tên ở các hồ sơ đã nhập trước đó. Nếu chỉ muốn
        bỏ một lựa chọn khỏi danh sách thì cứ xóa; hồ sơ cũ vẫn giữ nguyên chữ đã ghi.
      </p>

      {loi && <p className="text-sm text-red-600">{loi}</p>}
      {tb && <p className="text-sm text-green-700">{tb}</p>}
      <button className={nutChinh} disabled={dang} onClick={luuLai}>
        {dang ? "Đang lưu..." : "Lưu thay đổi"}
      </button>
    </section>
  );
}

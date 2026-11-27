"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import {
  CHO_PV,
  DAT_PV,
  KHONG_DAT_PV,
  KQ_LIEN_HE_MAC_DINH,
  KQ_PV_MAC_DINH,
  LOAI_HS,
  XEM_XET,
} from "./kieu";

// Bốn kết quả "Đạt phỏng vấn", "Không đạt phỏng vấn", "Đang xem xét", "Loại hồ sơ" luôn có trong danh sách kết quả phỏng vấn:
// chương trình dựa vào chúng để chuyển hồ sơ sang mục khác (danh sách cũ trong cơ sở dữ liệu thiếu mục nào thì tự thêm vào).
// "Chờ phỏng vấn" là dấu hiệu nội bộ của chương trình, không phải một kết quả nên không bao giờ có trong danh sách.
export function kqPVDayDu(ds: string[]): string[] {
  const kq = ds.filter((x) => x !== CHO_PV);
  if (!kq.includes(DAT_PV)) kq.unshift(DAT_PV);
  if (!kq.includes(KHONG_DAT_PV)) kq.splice(kq.indexOf(DAT_PV) + 1, 0, KHONG_DAT_PV);
  if (!kq.includes(XEM_XET)) kq.splice(kq.indexOf(KHONG_DAT_PV) + 1, 0, XEM_XET);
  if (!kq.includes(LOAI_HS)) kq.push(LOAI_HS);
  return kq;
}

// Đọc 2 danh mục (kết quả liên hệ, kết quả phỏng vấn) từ bảng cau_hinh
export function useCauHinh() {
  const [kqLienHe, setKqLienHe] = useState<string[]>(KQ_LIEN_HE_MAC_DINH);
  const [kqPV, setKqPV] = useState<string[]>(KQ_PV_MAC_DINH);
  const [lan, setLan] = useState(0);

  useEffect(() => {
    supabase
      .from("cau_hinh")
      .select("khoa, gia_tri")
      .then(({ data }: { data: { khoa: string; gia_tri: unknown }[] | null }) => {
        for (const r of data ?? []) {
          if (!Array.isArray(r.gia_tri)) continue;
          const ds = (r.gia_tri as unknown[]).map(String);
          if (r.khoa === "ket_qua_lien_he") setKqLienHe(ds);
          if (r.khoa === "ket_qua_phong_van") setKqPV(kqPVDayDu(ds));
        }
      });
  }, [lan]);

  return { kqLienHe, kqPV, taiLai: () => setLan((l) => l + 1) };
}

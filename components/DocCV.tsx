"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { chuanHoaKetQuaAI, NHAN_TRUONG_CV, phanTichCV, type KetQuaCV, type TruongCV } from "@/lib/phanTichCV";
import { docFileCV, taoAnhChoAI, type NoiDungCV } from "@/lib/docCV";

// Nút "Đọc CV" trong cửa sổ Thêm ứng viên:
//  - Đọc miễn phí: đọc chữ trong file PDF / Word / TXT ngay trên máy người dùng, không gửi đi đâu.
//  - Đọc bằng AI (chỉ hiện khi máy chủ đã có khóa AI): gửi chữ (hoặc ảnh với CV scan/ảnh chụp) cho AI đọc.
// Kết quả được điền vào các ô của form (tô vàng) để người dùng xem lại rồi mới bấm Lưu.

type TomTat = { dien: TruongCV[]; giu: TruongCV[]; chuaThay: TruongCV[] };

type HienThi =
  | { kieu: "loi"; noiDung: string }
  | { kieu: "canAI"; ly: "anh" | "phong" }
  | { kieu: "xong"; ten: string; cach: "doc" | "ai"; tt: TomTat; canhBao: string[] };

const nutDoc =
  "inline-flex items-center gap-2 rounded-lg border border-green-700 bg-white px-4 py-2 text-sm font-medium text-green-800 hover:bg-green-50 disabled:opacity-50";
const nutAI =
  "inline-flex items-center gap-2 rounded-lg border border-indigo-600 bg-white px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50";

const demChu = (s: string) => s.replace(/\s/g, "").length;
const liet = (ds: TruongCV[]) => ds.map((k) => NHAN_TRUONG_CV[k]).join(", ");

export default function DocCV({ apDung }: { apDung: (kq: KetQuaCV) => TomTat }) {
  const [coAI, setCoAI] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [viec, setViec] = useState<"" | "doc" | "ai">("");
  const [lanCuoi, setLanCuoi] = useState<"" | "doc" | "ai">("");
  const [kq, setKq] = useState<HienThi | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const cheDo = useRef<"doc" | "ai">("doc");
  const luotChay = useRef(0); // mỗi lần bấm đọc tăng 1: kết quả của lần cũ đến muộn sẽ bị bỏ qua
  const noiDungRef = useRef<{ khoa: string; nd: NoiDungCV } | null>(null);

  // Hỏi máy chủ xem đã bật "Đọc bằng AI" chưa (chỉ trả về có/không, không lộ khóa)
  useEffect(() => {
    let huy = false;
    fetch("/api/doc-cv", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { ai?: unknown } | null) => {
        if (!huy && j && j.ai === true) setCoAI(true);
      })
      .catch(() => undefined);
    return () => {
      huy = true;
    };
  }, []);

  function moChonFile(che: "doc" | "ai") {
    cheDo.current = che;
    inputRef.current?.click();
  }

  async function khiChonFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = ""; // để lần sau chọn lại đúng file này vẫn được
    if (!f) return;
    setFile(f);
    noiDungRef.current = null;
    if (cheDo.current === "ai") await chayAI(f);
    else await chayMienPhi(f);
  }

  // Lấy chữ trong file (dùng lại nếu đã đọc rồi)
  async function layNoiDung(f: File): Promise<NoiDungCV> {
    const khoa = f.name + "|" + f.size + "|" + f.lastModified;
    const cu = noiDungRef.current;
    if (cu && cu.khoa === khoa) return cu.nd;
    const nd = await docFileCV(f);
    noiDungRef.current = { khoa, nd };
    return nd;
  }

  async function chayMienPhi(f: File) {
    const luot = ++luotChay.current;
    setViec("doc");
    setLanCuoi("doc");
    setKq(null);
    try {
      const nd = await layNoiDung(f);
      if (luot !== luotChay.current) return;
      if (nd.laAnh) {
        setKq({ kieu: "canAI", ly: "anh" });
        return;
      }
      if (nd.loiPhong) {
        setKq({ kieu: "canAI", ly: "phong" });
        return;
      }
      const r = phanTichCV(nd.text);
      const tt = apDung(r);
      setKq({ kieu: "xong", ten: f.name, cach: "doc", tt, canhBao: r.canhBao });
    } catch (e) {
      if (luot !== luotChay.current) return;
      setKq({ kieu: "loi", noiDung: e instanceof Error && e.message ? e.message : "Không đọc được file này. Hãy thử file khác hoặc nhập tay." });
    } finally {
      if (luot === luotChay.current) setViec("");
    }
  }

  async function chayAI(f: File) {
    const luot = ++luotChay.current;
    setViec("ai");
    setLanCuoi("ai");
    setKq(null);
    try {
      const nd = await layNoiDung(f);
      if (luot !== luotChay.current) return;
      const { r, ghiChu } = await goiAI(f, nd);
      if (luot !== luotChay.current) return;
      const tt = apDung(r);
      setKq({ kieu: "xong", ten: f.name, cach: "ai", tt, canhBao: [...ghiChu, ...r.canhBao] });
    } catch (e) {
      if (luot !== luotChay.current) return;
      setKq({ kieu: "loi", noiDung: e instanceof Error && e.message ? e.message : "AI chưa đọc được file này. Hãy thử lại hoặc nhập tay." });
    } finally {
      if (luot === luotChay.current) setViec("");
    }
  }

  const ban = viec !== "";

  return (
    <div className="rounded-lg border border-dashed border-green-400 bg-green-50 p-3" aria-busy={ban}>
      <div className="text-sm font-medium text-gray-800">Đọc CV từ file ứng viên gửi</div>
      <p className="mt-0.5 text-xs text-gray-600">
        Chọn file CV (PDF, Word .docx, TXT hoặc ảnh). Chương trình sẽ điền sẵn vào các ô bên dưới. Bạn kiểm tra, sửa lại rồi bấm Lưu.
      </p>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.txt,image/jpeg,image/png,image/webp"
        onChange={khiChonFile}
        className="hidden"
        aria-label="Chọn file CV"
        data-testid="chon-file-cv"
      />

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" disabled={ban} onClick={() => moChonFile("doc")} className={nutDoc}>
          <IconFile />
          {file ? "Chọn file CV khác" : "Đọc CV từ file"}
        </button>
        {coAI && !file && (
          <button type="button" disabled={ban} onClick={() => moChonFile("ai")} className={nutAI}>
            <IconAI />
            Đọc CV bằng AI
          </button>
        )}
        {coAI && file && (
          <button type="button" disabled={ban} onClick={() => chayAI(file)} className={nutAI}>
            <IconAI />
            {lanCuoi === "ai" ? "Thử lại bằng AI" : "Đọc lại bằng AI"}
          </button>
        )}
      </div>

      {file && (
        <p className="mt-2 truncate text-xs text-gray-700" title={file.name}>
          File đã chọn: <span className="font-medium">{file.name}</span>
        </p>
      )}

      <div role="status" aria-live="polite" className="mt-2 space-y-1 text-sm">
        {viec === "doc" && <p className="text-gray-700">Đang đọc file…</p>}
        {viec === "ai" && <p className="text-indigo-700">AI đang đọc CV, vui lòng chờ khoảng 5–20 giây…</p>}

        {!ban && kq?.kieu === "loi" && <p className="text-red-600">{kq.noiDung}</p>}

        {!ban && kq?.kieu === "canAI" && (
          <p className="text-amber-700">
            {kq.ly === "anh"
              ? "File này là ảnh hoặc bản scan nên chương trình chưa đọc được chữ trực tiếp. "
              : "File PDF này dùng phông chữ cũ nên chữ bị lỗi khi đọc. "}
            {coAI
              ? "Hãy bấm “Đọc lại bằng AI” (AI đọc từ hình ảnh), hoặc nhập tay."
              : "Tính năng “Đọc bằng AI” chưa được bật trên trang web này nên bạn hãy nhập tay."}
          </p>
        )}

        {!ban && kq?.kieu === "xong" && (
          <div className="space-y-1">
            {kq.tt.dien.length > 0 ? (
              <p className="font-medium text-green-800">
                ✓ Đã điền {kq.tt.dien.length} ô từ file “{kq.ten}”{kq.cach === "ai" ? " (bằng AI)" : ""}.
              </p>
            ) : (
              <p className="font-medium text-amber-700">Chưa điền được ô nào từ file “{kq.ten}”.</p>
            )}
            {kq.tt.dien.length > 0 && (
              <p className="text-gray-700">Các ô nền vàng là ô tự điền. Hãy kiểm tra kỹ, sửa nếu cần rồi bấm Lưu.</p>
            )}
            {kq.tt.chuaThay.length > 0 && (
              <p className="text-gray-700">Chưa tìm thấy trong CV: {liet(kq.tt.chuaThay)}. Bạn nhập tay các ô này.</p>
            )}
            {kq.tt.giu.length > 0 && (
              <p className="text-gray-700">
                CV có thông tin cho {liet(kq.tt.giu)} nhưng giữ nguyên vì bạn đã nhập sẵn trong ô.
              </p>
            )}
            {kq.canhBao.map((c, i) => (
              <p key={i} className="text-amber-700">
                ⚠ {c}
              </p>
            ))}
            {kq.tt.dien.length === 0 && coAI && kq.cach === "doc" && (
              <p className="text-gray-700">Bạn có thể thử bấm “Đọc lại bằng AI”.</p>
            )}
          </div>
        )}
      </div>

      <p className="mt-2 text-xs text-gray-500">
        Đọc miễn phí: file được đọc ngay trên máy bạn, không gửi đi đâu.
        {coAI && " Đọc bằng AI: nội dung CV được gửi tới Anthropic (nhà cung cấp AI) để đọc, chỉ dùng khi công ty đồng ý."}{" "}
        Chương trình không lưu file CV, chỉ lấy thông tin điền vào form.
      </p>
    </div>
  );
}

// Gửi CV cho máy chủ để AI đọc: ưu tiên gửi CHỮ (nhẹ, không kèm ảnh chân dung); CV scan / ảnh chụp thì gửi ảnh thu nhỏ
async function goiAI(f: File, nd: NoiDungCV): Promise<{ r: KetQuaCV; ghiChu: string[] }> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Phiên đăng nhập đã hết hạn. Hãy tải lại trang và đăng nhập lại.");

  const fd = new FormData();
  const ghiChu: string[] = [];
  const dungChu = !nd.laAnh && !nd.loiPhong && demChu(nd.text) >= 80;
  if (dungChu) {
    fd.append("text", nd.text.slice(0, 30000));
  } else {
    if (nd.loai === "docx" || nd.loai === "txt") {
      throw new Error("File này gần như không có chữ nên AI không đọc được. Hãy lưu CV thành PDF hoặc chụp ảnh rồi chọn lại.");
    }
    let anh = await taoAnhChoAI(f);
    let tong = anh.reduce((s, b) => s + b.size, 0);
    // máy chủ nhận tối đa khoảng 4,5 MB mỗi lần gửi: bớt trang cuối nếu quá nặng
    while (anh.length > 1 && tong > 4_000_000) {
      tong -= anh[anh.length - 1].size;
      anh = anh.slice(0, -1);
      if (ghiChu.length === 0) ghiChu.push("CV nhiều trang nên chỉ gửi AI một số trang đầu. Hãy kiểm tra kỹ kết quả.");
    }
    anh.forEach((b, i) => fd.append("anh", b, "trang" + (i + 1) + ".jpg"));
  }

  const dieuKhien = new AbortController();
  const hen = setTimeout(() => dieuKhien.abort(), 75000);
  let res: Response;
  try {
    res = await fetch("/api/doc-cv", {
      method: "POST",
      headers: { Authorization: "Bearer " + token },
      body: fd,
      signal: dieuKhien.signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw new Error("AI trả lời quá lâu. Hãy thử lại sau ít phút.");
    throw new Error("Không kết nối được tới máy chủ. Hãy kiểm tra mạng rồi thử lại.");
  } finally {
    clearTimeout(hen);
  }

  let j: { ok?: boolean; loi?: string; du_lieu?: unknown } | null = null;
  try {
    j = await res.json();
  } catch {
    j = null; // phản hồi không phải JSON (ví dụ lỗi 413 của nền tảng)
  }
  if (!res.ok || !j || j.ok !== true) {
    if (res.status === 413) throw new Error("File gửi đi quá nặng. Hãy chọn CV ít trang hơn hoặc ảnh nhỏ hơn.");
    throw new Error(j && typeof j.loi === "string" && j.loi ? j.loi : "Máy chủ chưa trả lời đúng. Hãy thử lại sau ít phút.");
  }
  return { r: chuanHoaKetQuaAI(j.du_lieu), ghiChu };
}

function IconFile() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </svg>
  );
}

function IconAI() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
    </svg>
  );
}

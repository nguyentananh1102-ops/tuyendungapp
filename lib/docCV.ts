// Đọc chữ trong file CV ngay trên trình duyệt (không gửi dữ liệu đi đâu): PDF, Word (.docx), TXT.
// Với file ảnh / PDF scan thì chuẩn bị ảnh để gửi cho AI (chỉ khi người dùng bấm nút "Đọc bằng AI").
import JSZip from "jszip";

export type LoaiFileCV = "pdf" | "docx" | "txt" | "anh";

export type NoiDungCV = {
  loai: LoaiFileCV;
  text: string; // chữ đọc được (rỗng nếu là ảnh/scan)
  soTrang: number; // số trang PDF đã đọc
  laAnh: boolean; // true: file là ảnh hoặc bản scan, không có chữ để đọc trực tiếp
  loiPhong: boolean; // true: có chữ nhưng bị lỗi mã hóa phông (thường do phông cũ VNI/TCVN3)
};

export const GIOI_HAN_FILE_MB = 20; // đọc miễn phí: tối đa 20 MB
export const TRANG_TOI_DA = 10; // chỉ đọc 10 trang đầu của PDF
export const TRANG_ANH_TOI_DA = 4; // gửi AI tối đa 4 trang/ảnh

// ---------------------------------------------------------------------------
// Nạp pdf.js (đặt sẵn trong public/pdfjs, không cần cài thêm gì)
// ---------------------------------------------------------------------------

export type MucPdf = { str?: string; transform?: number[]; width?: number; height?: number; hasEOL?: boolean };
type KhungNhin = { width: number; height: number };
type PdfTrang = {
  getTextContent(): Promise<{ items: MucPdf[] }>;
  getViewport(o: { scale: number }): KhungNhin;
  render(o: { canvas: HTMLCanvasElement; viewport: KhungNhin }): { promise: Promise<void> };
  cleanup(): void;
};
type PdfTaiLieu = { numPages: number; getPage(n: number): Promise<PdfTrang>; destroy(): Promise<void> };
type PdfGoc = { numPages: number; getPage(n: number): Promise<PdfTrang> };
type PdfJs = { getDocument(o: Record<string, unknown>): { promise: Promise<PdfGoc>; destroy(): Promise<void> } };

let dangNap: Promise<PdfJs> | null = null;

function napPdfJs(): Promise<PdfJs> {
  const w = window as unknown as { __pdfjs?: PdfJs };
  if (w.__pdfjs) return Promise.resolve(w.__pdfjs);
  if (dangNap) return dangNap;
  dangNap = new Promise<PdfJs>((ok, loi) => {
    const hetGio = setTimeout(() => loi(new Error("Bộ đọc PDF tải quá lâu. Hãy kiểm tra mạng rồi thử lại.")), 30000);
    window.addEventListener(
      "pdfjs-san-sang",
      () => {
        clearTimeout(hetGio);
        if (w.__pdfjs) ok(w.__pdfjs);
        else loi(new Error("Không khởi động được bộ đọc PDF."));
      },
      { once: true }
    );
    const s = document.createElement("script");
    s.type = "module";
    s.src = "/pdfjs/loader.mjs";
    s.onerror = () => {
      clearTimeout(hetGio);
      loi(new Error('Không tải được bộ đọc PDF (thư mục "public/pdfjs" bị thiếu hoặc mạng bị chặn).'));
    };
    document.head.appendChild(s);
  }).catch((e) => {
    dangNap = null;
    throw e;
  });
  return dangNap;
}

async function moPdf(file: Blob): Promise<PdfTaiLieu> {
  const pdfjs = await napPdfJs();
  const du = new Uint8Array(await file.arrayBuffer());
  const viec = pdfjs.getDocument({ data: du, isEvalSupported: false, wasmUrl: "/pdfjs/wasm/" });
  try {
    const goc = await viec.promise;
    // pdf.js bản mới: việc giải phóng bộ nhớ nằm ở "viec" (loading task), không phải ở tài liệu
    return { numPages: goc.numPages, getPage: (n: number) => goc.getPage(n), destroy: () => viec.destroy() };
  } catch (e) {
    await viec.destroy().catch(() => undefined);
    const ten = (e as { name?: string })?.name ?? "";
    if (/Password/i.test(ten)) throw new Error("File PDF này đặt mật khẩu nên không đọc được. Hãy bỏ mật khẩu rồi chọn lại.");
    throw new Error("Không mở được file PDF này (file có thể bị hỏng). Hãy thử lưu lại file rồi chọn lại.");
  }
}

// Ghép các mảnh chữ của pdf.js thành từng dòng. Giữ nguyên thứ tự mảnh trong file (CV 2 cột thường được ghi từng cột một);
// khoảng cách ngang lớn giữa 2 mảnh trên cùng dòng được đánh dấu bằng dấu tab (ranh giới cột / ô bảng).
// pdf.js hay chèn một mảnh chỉ có dấu cách, kéo dài suốt khoảng trống giữa 2 cột: mảnh đó cũng được hiểu là ranh giới ô.
// Chữ xuống dòng trong cùng một ô bảng bên phải (ví dụ địa chỉ dài) được nối lại với dòng trên.
export function dungDongTuMuc(muc: MucPdf[]): string[] {
  type Manh = { x: number; xCuoi: number; chu: string; co: number };
  type Dong = { y: number; co: number; manh: Manh[] };
  const dong: Dong[] = [];
  let ht: Dong | null = null;
  for (const m of muc) {
    if (typeof m.str !== "string" || m.str === "" || !Array.isArray(m.transform)) continue;
    const x = m.transform[4];
    const y = m.transform[5];
    const co = Math.abs(m.height ?? 0) || Math.abs(m.transform[3] ?? 0) || 10;
    const trang = /^\s+$/.test(m.str);
    if (!ht || Math.abs(ht.y - y) > Math.max(ht.co, co) * 0.45) {
      if (trang) continue; // mảnh dấu cách đứng đầu dòng mới: bỏ
      ht = { y, co, manh: [] };
      dong.push(ht);
    }
    // chữ in đậm giả (vẽ 2 lần lệch nhẹ) -> bỏ bản trùng
    if (!trang && ht.manh.some((p) => p.chu === m.str && Math.abs(p.x - x) < 1.6)) continue;
    ht.manh.push({ x, xCuoi: x + (m.width ?? 0), chu: m.str, co });
  }

  type DongChu = { t: string; y: number; co: number; xOCuoi: number; xDau: number; xCuoi: number; coO: boolean };
  const dsDong: DongChu[] = [];
  for (const d of dong) {
    const ds = [...d.manh].sort((a, b) => a.x - b.x);
    let s = "";
    let truoc: Manh | null = null;
    let xDau = NaN;
    let xOCuoi = NaN;
    let xCuoi = 0;
    let choOMoi = false;
    for (const m of ds) {
      if (/^\s+$/.test(m.chu)) {
        if (s !== "") {
          if (m.xCuoi - m.x > m.co * 0.9) {
            s = s.replace(/[ \t]+$/, "") + "\t";
            choOMoi = true;
          } else if (!/\s$/.test(s)) s += " ";
        }
        truoc = m;
        continue;
      }
      if (truoc && s !== "") {
        const gap = m.x - truoc.xCuoi;
        if (gap > truoc.co * 0.9) {
          s = s.replace(/[ \t]+$/, "") + "\t" + m.chu.replace(/^ +/, "");
          choOMoi = true;
        } else if (gap > truoc.co * 0.12 && !/\s$/.test(s) && !/^\s/.test(m.chu)) s += " " + m.chu;
        else s += m.chu;
      } else s += m.chu;
      if (Number.isNaN(xDau)) xDau = m.x;
      if (choOMoi) {
        xOCuoi = m.x;
        choOMoi = false;
      }
      xCuoi = Math.max(xCuoi, m.xCuoi);
      truoc = m;
    }
    const t = s.replace(/[ ]{2,}/g, " ").replace(/[\s]+$/, "");
    if (!t.trim()) continue;
    dsDong.push({ t, y: d.y, co: d.co, xDau, xOCuoi, xCuoi, coO: t.includes("\t") });
  }

  // Mép phải của từng cột bên phải: dòng nào chạm mép này là dòng đã đầy ô nên dòng ngay dưới có thể là phần xuống dòng của nó
  const mepPhai = new Map<number, number>();
  for (const d of dsDong) {
    if (!d.coO) continue;
    const k = Math.round(d.xOCuoi / 4);
    mepPhai.set(k, Math.max(mepPhai.get(k) ?? 0, d.xCuoi));
  }
  const batDauMoi = /^(?:[•\-–—*·+]|\d{1,2}[.)]\s|(?:0?[1-9]|1[0-2])\s*[\/.]\s*(?:19|20)\d{2}|(?:19|20)\d{2}\b)/;
  const ra: DongChu[] = [];
  for (const d of dsDong) {
    const tr = ra[ra.length - 1];
    if (tr && tr.coO && !d.coO && Math.abs(d.xDau - tr.xOCuoi) <= 2 && tr.y - d.y > 0 && tr.y - d.y <= Math.max(tr.co, d.co) * 2.2) {
      const mep = mepPhai.get(Math.round(tr.xOCuoi / 4)) ?? 0;
      if (tr.xCuoi >= mep - tr.co * 0.6 && !/[:;!?]$/.test(tr.t) && !batDauMoi.test(d.t)) {
        tr.t += " " + d.t;
        tr.xCuoi = d.xCuoi;
        tr.y = d.y;
        continue;
      }
    }
    ra.push({ ...d });
  }
  return ra.map((d) => d.t);
}

// Chữ có bị lỗi phông không (ký tự lạ thay chữ tiếng Việt)?
function biLoiPhong(text: string): boolean {
  const chu = text.replace(/\s/g, "");
  if (chu.length < 30) return false;
  const la = (chu.match(/[\uFFFD\uE000-\uF8FF]/g) ?? []).length;
  const phongCu = (chu.match(/[¡-¿×÷]/g) ?? []).filter((c) => !/[°²³·½¼¾©®±§]/.test(c)).length;
  return la / chu.length > 0.15 || phongCu / chu.length > 0.04;
}

async function docPDF(file: File): Promise<NoiDungCV> {
  const pdf = await moPdf(file);
  try {
    const so = Math.min(pdf.numPages, TRANG_TOI_DA);
    const dong: string[] = [];
    for (let p = 1; p <= so; p++) {
      const trang = await pdf.getPage(p);
      const tc = await trang.getTextContent();
      dong.push(...dungDongTuMuc(tc.items));
      trang.cleanup();
    }
    const text = dong.join("\n");
    const coChu = text.replace(/[\s\uFFFD\uE000-\uF8FF]/g, "").length;
    const loiPhong = biLoiPhong(text);
    return { loai: "pdf", text: coChu < 60 || loiPhong ? "" : text, soTrang: so, laAnh: coChu < 60, loiPhong: coChu >= 60 && loiPhong };
  } finally {
    await pdf.destroy().catch(() => undefined);
  }
}

// ---------------------------------------------------------------------------
// Word (.docx)
// ---------------------------------------------------------------------------

function giaiMaXml(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_m, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_m, d: string) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

// Đổi nội dung XML của Word thành các dòng chữ. Hàng của bảng có mỗi ô 1 dòng -> 1 dòng, các ô cách nhau bằng tab.
export function xmlWordSangDong(xml: string): string[] {
  const s = xml.replace(/<mc:Fallback[\s\S]*?<\/mc:Fallback>/g, "").replace(/<w:del\b[\s\S]*?<\/w:del>/g, "");
  type Khung = { loai: "goc" | "tc" | "tr" | "p"; dong: string[]; o: string[][]; buf: string };
  const moi = (loai: Khung["loai"]): Khung => ({ loai, dong: [], o: [], buf: "" });
  const nganXep: Khung[] = [moi("goc")];
  const khungChua = (): Khung => {
    for (let i = nganXep.length - 1; i >= 0; i--) if (nganXep[i].loai === "tc" || nganXep[i].loai === "goc") return nganXep[i];
    return nganXep[0];
  };
  const khungDoan = (): Khung | null => {
    for (let i = nganXep.length - 1; i >= 0; i--) if (nganXep[i].loai === "p") return nganXep[i];
    return null;
  };
  const re = /<(\/?)w:(tbl|tr|tc|p)\b[^>]*?(\/?)>|<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\s*\/>|<w:(?:br|cr)\b[^>]*\/>|<w:noBreakHyphen\s*\/>/g;
  const timKhung = (loai: Khung["loai"]): number => {
    for (let i = nganXep.length - 1; i > 0; i--) if (nganXep[i].loai === loai) return i;
    return -1;
  };
  for (const m of s.matchAll(re)) {
    const the = m[0];
    if (m[2]) {
      const laDong = m[1] === "/";
      const tuDong = m[3] === "/";
      const ten = m[2];
      if (!laDong) {
        if (tuDong) continue; // <w:p/> rỗng
        if (ten === "p" || ten === "tc" || ten === "tr") nganXep.push(moi(ten));
        continue;
      }
      if (ten !== "p" && ten !== "tc" && ten !== "tr") continue; // </w:tbl>
      const vt = timKhung(ten);
      if (vt < 0) continue;
      const k = nganXep[vt];
      nganXep.length = vt; // bỏ khung này (và mọi khung con còn dở dang)
      if (ten === "p") khungChua().dong.push(...k.buf.split("\n"));
      else if (ten === "tc") {
        const cha = nganXep[nganXep.length - 1];
        if (cha && cha.loai === "tr") cha.o.push(k.dong);
      } else {
        const cac = k.o.map((c) => c.map((x) => x.trim()).filter(Boolean));
        const ra = khungChua();
        if (cac.every((c) => c.length <= 1)) ra.dong.push(cac.map((c) => c.join(" ")).join("\t"));
        else for (const c of cac) ra.dong.push(...c);
      }
      continue;
    }
    const p = khungDoan();
    if (!p) continue;
    if (m[4] !== undefined) p.buf += giaiMaXml(m[4]);
    else if (/^<w:tab/.test(the)) p.buf += "\t";
    else if (/^<w:noBreakHyphen/.test(the)) p.buf += "-";
    else p.buf += "\n";
  }
  return nganXep[0].dong.map((d) => d.replace(/[ ]{2,}/g, " ").replace(/\s+$/, "")).filter((d) => d.trim() !== "");
}

async function docDOCX(file: File): Promise<NoiDungCV> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer());
  } catch {
    throw new Error("File Word này không đúng định dạng .docx (có thể là file .doc đời cũ đổi đuôi, hoặc file bị hỏng).");
  }
  const thanh = zip.file("word/document.xml");
  if (!thanh) throw new Error("Không tìm thấy nội dung trong file Word này (file không đúng định dạng .docx).");
  const dong: string[] = [];
  const dauTrang = Object.keys(zip.files)
    .filter((n) => /^word\/header\d*\.xml$/.test(n))
    .sort();
  for (const n of dauTrang) {
    const f = zip.file(n);
    if (f) dong.push(...xmlWordSangDong(await f.async("string")));
  }
  dong.push(...xmlWordSangDong(await thanh.async("string")));
  const text = dong.join("\n");
  const coChu = text.replace(/\s/g, "").length;
  return { loai: "docx", text, soTrang: 0, laAnh: coChu < 30, loiPhong: false };
}

// ---------------------------------------------------------------------------
// Điểm vào: đọc 1 file bất kỳ
// ---------------------------------------------------------------------------

export function loaiFile(file: File): LoaiFileCV | "doc" | null {
  const ten = file.name.toLowerCase();
  const kieu = file.type.toLowerCase();
  if (/\.(jpe?g|png|webp|gif|bmp)$/.test(ten) || kieu.startsWith("image/")) return "anh";
  if (/\.pdf$/.test(ten) || kieu === "application/pdf") return "pdf";
  if (/\.docx$/.test(ten) || kieu.includes("wordprocessingml")) return "docx";
  if (/\.doc$/.test(ten) || kieu === "application/msword") return "doc";
  if (/\.(txt|text)$/.test(ten) || kieu === "text/plain") return "txt";
  return null;
}

export async function docFileCV(file: File): Promise<NoiDungCV> {
  const loai = loaiFile(file);
  if (loai === null) throw new Error("Chưa đọc được loại file này. Hãy chọn file PDF, Word (.docx), TXT hoặc ảnh (JPG, PNG).");
  if (loai === "doc") {
    throw new Error("Chưa đọc được file Word đời cũ (.doc). Hãy mở file bằng Word, chọn Lưu thành (Save As) → định dạng .docx hoặc PDF rồi chọn lại.");
  }
  if (file.size > GIOI_HAN_FILE_MB * 1024 * 1024) throw new Error(`File lớn hơn ${GIOI_HAN_FILE_MB} MB nên không đọc được.`);
  if (file.size === 0) throw new Error("File trống (0 KB).");
  if (loai === "anh") return { loai, text: "", soTrang: 0, laAnh: true, loiPhong: false };
  try {
    if (loai === "pdf") return await docPDF(file);
    if (loai === "docx") return await docDOCX(file);
    const text = await file.text();
    return { loai: "txt", text, soTrang: 0, laAnh: text.trim().length < 30, loiPhong: false };
  } catch (e) {
    if (e instanceof Error && e.message) throw e;
    throw new Error("Không đọc được file này. Hãy thử file khác hoặc nhập tay.");
  }
}

// ---------------------------------------------------------------------------
// Chuẩn bị ảnh gửi AI (CV dạng ảnh chụp / PDF scan): thu nhỏ ở trình duyệt cho nhẹ và nhanh
// ---------------------------------------------------------------------------

function canvasRaJpeg(cv: HTMLCanvasElement, chatLuong: number): Promise<Blob> {
  return new Promise((ok, loi) => cv.toBlob((b) => (b ? ok(b) : loi(new Error("Không tạo được ảnh."))), "image/jpeg", chatLuong));
}

async function nenCanvas(cv: HTMLCanvasElement): Promise<Blob> {
  let b = await canvasRaJpeg(cv, 0.85);
  if (b.size > 1_200_000) b = await canvasRaJpeg(cv, 0.7);
  if (b.size > 1_200_000) b = await canvasRaJpeg(cv, 0.55);
  return b;
}

async function anhThuNho(file: Blob, canhDai = 1600): Promise<Blob> {
  let bm: ImageBitmap;
  try {
    bm = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Không mở được ảnh này. Hãy dùng ảnh JPG hoặc PNG.");
  }
  const k = Math.min(1, canhDai / Math.max(bm.width, bm.height));
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(bm.width * k));
  cv.height = Math.max(1, Math.round(bm.height * k));
  const ctx = cv.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không xử lý được ảnh.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(bm, 0, 0, cv.width, cv.height);
  bm.close();
  return nenCanvas(cv);
}

export async function taoAnhChoAI(file: File): Promise<Blob[]> {
  const loai = loaiFile(file);
  if (loai === "anh") return [await anhThuNho(file)];
  if (loai !== "pdf") throw new Error("Chỉ tạo ảnh được từ file PDF hoặc ảnh.");
  const pdf = await moPdf(file);
  try {
    const kq: Blob[] = [];
    const so = Math.min(pdf.numPages, TRANG_ANH_TOI_DA);
    for (let p = 1; p <= so; p++) {
      const trang = await pdf.getPage(p);
      const goc = trang.getViewport({ scale: 1 });
      const vp = trang.getViewport({ scale: Math.min(3, 1500 / Math.max(goc.width, goc.height)) });
      const cv = document.createElement("canvas");
      cv.width = Math.ceil(vp.width);
      cv.height = Math.ceil(vp.height);
      await trang.render({ canvas: cv, viewport: vp }).promise;
      kq.push(await nenCanvas(cv));
      trang.cleanup();
    }
    return kq;
  } finally {
    await pdf.destroy().catch(() => undefined);
  }
}

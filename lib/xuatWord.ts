import JSZip from "jszip";
import {
  LOAI_TUYEN,
  LOAI_TUYEN_MD,
  LY_DO_TUYEN,
  LY_DO_TUYEN_MD,
  danhGiaGop,
  fmtNgay,
  trinhDoWord,
  type DeXuat,
  type UngVien,
} from "./kieu";
import { danhGiaHienTai } from "./mauDanhGia";

export type AnhThe = { base64: string; rong: number; cao: number };

// Ký tự điều khiển không được phép có trong XML (có trong file là Word báo lỗi)
const KY_TU_CAM = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;

const esc = (s: string) =>
  s
    .replace(KY_TU_CAM, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

// Chuỗi nhiều dòng -> nhiều dòng trong Word
function dongXml(v: string): string {
  return v
    .split(/\r?\n/)
    .map(esc)
    .join('</w:t><w:br/><w:t xml:space="preserve">');
}

// Khung ảnh thẻ trong file mẫu (ô gộp ở góc phải phía trên, cao khoảng 3,7 cm)
const KHUNG_RONG = 1000000; // EMU, ≈ 2,8 cm
const KHUNG_CAO = 1260000; // EMU, ≈ 3,5 cm

function xmlAnh(a: AnhThe): string {
  const ti = Math.min(KHUNG_RONG / a.rong, KHUNG_CAO / a.cao);
  const cx = Math.round(a.rong * ti);
  const cy = Math.round(a.cao * ti);
  return (
    `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">` +
    `<wp:extent cx="${cx}" cy="${cy}"/>` +
    `<wp:docPr id="9001" name="Anh the"/>` +
    `<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
    `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
    `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:nvPicPr><pic:cNvPr id="0" name="anh_the.jpg"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="rIdAnhThe"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>` +
    `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
    `</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`
  );
}

// Những ô mà nếu để trống thì bỏ luôn cả dòng (đoạn văn) chứa nó, tránh để lại dấu "+" lẻ loi
const O_BO_DONG_NEU_TRONG = ["NGUOI_PV_2"];

// Xóa cả đoạn văn <w:p> chứa ô [[khoa]]
function boDoanChua(xml: string, khoa: string): string {
  const dau = xml.indexOf(`[[${khoa}]]`);
  if (dau < 0) return xml;
  const a = Math.max(xml.lastIndexOf("<w:p ", dau), xml.lastIndexOf("<w:p>", dau));
  const cuoi = xml.indexOf("</w:p>", dau);
  if (a < 0 || cuoi < 0) return xml;
  return xml.slice(0, a) + xml.slice(cuoi + "</w:p>".length);
}

// Điền dữ liệu vào file mẫu (dạng byte) và trả về file Word mới
export async function taoFileWord(
  mau: ArrayBuffer | Uint8Array,
  du: Record<string, string>,
  anh: AnhThe | null
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(mau);
  const f = zip.file("word/document.xml");
  if (!f) throw new Error("File mẫu Word không hợp lệ");
  let xml = await f.async("string");

  // 1. Ảnh thẻ
  const oAnh = '<w:r><w:t xml:space="preserve">[[ANH]]</w:t></w:r>';
  if (anh) {
    xml = xml.split(oAnh).join(xmlAnh(anh));
    zip.file("word/media/anh_the.jpg", anh.base64, {
      base64: true,
      createFolders: false,
    });

    const relF = zip.file("word/_rels/document.xml.rels");
    if (!relF) throw new Error("File mẫu Word thiếu document.xml.rels");
    const rel = await relF.async("string");
    zip.file(
      "word/_rels/document.xml.rels",
      rel.replace(
        "</Relationships>",
        '<Relationship Id="rIdAnhThe" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/anh_the.jpg"/></Relationships>'
      ),
      { createFolders: false }
    );

    const ctF = zip.file("[Content_Types].xml");
    if (!ctF) throw new Error("File mẫu Word thiếu [Content_Types].xml");
    const ct = await ctF.async("string");
    if (!/Extension="jpg"/i.test(ct)) {
      zip.file(
        "[Content_Types].xml",
        ct.replace(
          "</Types>",
          '<Default Extension="jpg" ContentType="image/jpeg"/></Types>'
        ),
        { createFolders: false }
      );
    }
  } else {
    xml = xml.split(oAnh).join('<w:r><w:t xml:space="preserve">Ảnh thẻ</w:t></w:r>');
  }

  // 2. Dòng nào thuộc loại "trống thì bỏ cả dòng" thì bỏ trước
  for (const k of O_BO_DONG_NEU_TRONG) {
    if (!(du[k] ?? "").trim()) xml = boDoanChua(xml, k);
  }

  // 3. Các ô chữ: thay tất cả trong một lượt (chữ người dùng nhập có dạng [[...]] cũng không bị thay lần nữa).
  // Ô nào chưa có dữ liệu thì để trống.
  xml = xml.replace(
    /<w:t>([^<]*\[\[[A-Z_0-9]+\]\][^<]*)<\/w:t>/g,
    '<w:t xml:space="preserve">$1</w:t>'
  );
  xml = xml.replace(/\[\[([A-Z_0-9]+)\]\]/g, (_m: string, khoa: string) =>
    dongXml(du[khoa] ?? "")
  );

  zip.file("word/document.xml", xml, { createFolders: false });
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

const ghep = (a: (string | null | undefined)[], noi: string) =>
  a
    .map((x) => (x ?? "").trim())
    .filter(Boolean)
    .join(noi);

const p2 = (n: number) => String(n).padStart(2, "0");

// Thêm dấu đầu dòng ("+ ") cho từng dòng, trừ dòng đã tự có dấu đầu dòng (+, -, •, *); bỏ dòng trống
export function themDauDong(v: string | null | undefined, dau = "+ "): string {
  return (v ?? "")
    .split(/\r?\n/)
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => (/^[+\-•*–—]/.test(d) ? d : dau + d))
    .join("\n");
}

// "…/11/2026": chỉ nhập tháng và năm, ngày để trống cho người ký tự điền
export function ngayThangNam(thang: string | undefined, nam: string | undefined, nay: Date): string {
  const t = (thang ?? "").replace(/\D/g, "");
  const n = (nam ?? "").replace(/\D/g, "");
  const th = t === "" ? "…" : Number(t) >= 1 && Number(t) <= 12 ? p2(Number(t)) : t;
  return `…/${th}/${n || String(nay.getFullYear())}`;
}

// "10.500.000 VNĐ/tháng." — mức lương chữ (ví dụ "Thỏa thuận") thì không ghép đơn vị tính
function luongThang(luong: string | null, donVi: string | null): string {
  const l = (luong ?? "").trim();
  if (!l) return "";
  if (!/\d/.test(l)) return l;
  return `${l} ${(donVi ?? "").trim()}/tháng.`.replace(/\s+\//, "/");
}

function luongDeXuat(luong: string | null, donVi: string | null): string {
  const l = (luong ?? "").trim();
  if (!l) return "";
  if (!/\d/.test(l)) return l;
  return `${l} ${(donVi ?? "").trim()}`.trim();
}

// Gom dữ liệu ứng viên + đề xuất thành các ô của file mẫu
export function duLieuWord(
  uv: UngVien,
  dx: Omit<DeXuat, "id" | "ung_vien_id">,
  nay: Date = new Date()
): Record<string, string> {
  const b = dx.bo_sung ?? {};
  const dg = danhGiaHienTai(b);
  const ban = ghep([dx.phong_ban, dx.don_vi], " - ");
  const ngayNhanViec = ngayThangNam(b.nv_thang, b.nv_nam, nay);
  const ngayLap = `…/${p2(nay.getMonth() + 1)}/${nay.getFullYear()}`;

  const r: Record<string, string> = {
    VI_TRI: (dx.vi_tri ?? "").trim(),
    VI_TRI_BAN: ghep([dx.vi_tri, ban], " - "),
    BAN: ban,
    NGAY_LAP: ngayLap,
    HO_TEN: uv.ho_ten.trim(),
    HO_TEN_HOA: uv.ho_ten.trim().toUpperCase(),
    GIOI_TINH: uv.gioi_tinh || b.gioi_tinh || "",
    NGAY_SINH: fmtNgay(uv.ngay_sinh),
    NOI_SINH: b.noi_sinh ?? "",
    QUE_QUAN: b.que_quan ?? "",
    CCCD_SO: b.cccd_so ?? "",
    CCCD_NGAY: b.cccd_ngay ?? "",
    CCCD_NOI: b.cccd_noi ?? "",
    HKTT: uv.dia_chi ?? "",
    GIA_DINH: b.gia_dinh ?? "",
    SO_CON: b.so_con ?? "",
    DIEN_THOAI: uv.sdt ?? "",
    CHIEU_CAO: b.chieu_cao ?? "",
    CAN_NANG: b.can_nang ?? "",
    CHUYEN_MON: trinhDoWord(uv),
    QUA_TRINH: themDauDong(uv.kinh_nghiem),
    DANH_GIA: themDauDong(danhGiaGop(dx)),
    NGAY_NHAN_VIEC: ngayNhanViec,
    LUONG: luongThang(dx.muc_luong, dx.don_vi_tinh),
    LUONG_DX: luongDeXuat(dx.muc_luong, dx.don_vi_tinh),
    NGUOI_PV_1: (b.nguoi_pv_1 ?? "").trim(),
    NGUOI_PV_2: (b.nguoi_pv_2 ?? "").trim(),
    NOI_O: b.noi_o ?? "",
    NOI_LAM_VIEC: b.noi_lam_viec ?? "",
    NGUOI_DE_XUAT: dx.nguoi_de_xuat ?? "",
    DG_KIEN_THUC: dg.dg_kien_thuc.trim(),
    DG_KY_NANG: dg.dg_ky_nang.trim(),
    DG_THAI_DO: dg.dg_thai_do.trim(),
    DG_LANH_DAO: dg.dg_lanh_dao.trim(),
    DG_QUAN_TRI: dg.dg_quan_tri.trim(),
    DG_CHUYEN_MON: dg.dg_chuyen_mon.trim(),
    DG_MUC_TIEU: dg.dg_muc_tieu.trim(),
    DG_SUC_KHOE: dg.dg_suc_khoe.trim(),
    DG_CHUNG: dg.dg_chung.trim(),
  };

  // Hai nhóm ô đánh dấu đầu phiếu: ☒ = đã chọn, ☐ = chưa chọn
  const ly = b.ly_do_tuyen ?? LY_DO_TUYEN_MD;
  LY_DO_TUYEN.forEach((t, i) => {
    r[`LD_${i + 1}`] = t === ly ? "☒" : "☐";
  });
  const lo = b.loai_tuyen ?? LOAI_TUYEN_MD;
  LOAI_TUYEN.forEach((t, i) => {
    r[`LH_${i + 1}`] = t === lo ? "☒" : "☐";
  });
  return r;
}

function kichThuocAnh(dataUrl: string): Promise<{ rong: number; cao: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ rong: img.naturalWidth, cao: img.naturalHeight });
    img.onerror = () => reject(new Error("Không đọc được ảnh thẻ"));
    img.src = dataUrl;
  });
}

function tenKhongDau(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

// Dùng trong trình duyệt: tải file mẫu và điền dữ liệu, trả về nội dung file Word
export async function taoPhieuDeXuat(
  uv: UngVien,
  dx: Omit<DeXuat, "id" | "ung_vien_id">
): Promise<{ bytes: Uint8Array; tenFile: string }> {
  const res = await fetch("/mau/DXTD-mau.docx");
  if (!res.ok) {
    throw new Error("Không tải được file mẫu Word (public/mau/DXTD-mau.docx)");
  }
  const mau = await res.arrayBuffer();

  let anh: AnhThe | null = null;
  const m = dx.anh_the ? /^data:image\/\w+;base64,(.+)$/.exec(dx.anh_the) : null;
  if (dx.anh_the && m) {
    const kt = await kichThuocAnh(dx.anh_the);
    anh = { base64: m[1], rong: kt.rong, cao: kt.cao };
  }

  const bytes = await taoFileWord(mau, duLieuWord(uv, dx), anh);
  const tenFile = `DXTD_${uv.ma_uv ?? "UV"}_${tenKhongDau(uv.ho_ten)}.docx`;
  return { bytes, tenFile };
}

// Tải file Word về máy
export function taiFileVeMay(bytes: Uint8Array, tenFile: string): void {
  const blob = new Blob([bytes as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = tenFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function xuatPhieuDeXuat(
  uv: UngVien,
  dx: Omit<DeXuat, "id" | "ung_vien_id">
): Promise<void> {
  const { bytes, tenFile } = await taoPhieuDeXuat(uv, dx);
  taiFileVeMay(bytes, tenFile);
}

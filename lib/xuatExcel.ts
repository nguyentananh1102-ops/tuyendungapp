import JSZip from "jszip";
import { LOAI_TUYEN_MD, LY_DO_TUYEN_MD, danhGiaGop, type DeXuat, type UngVien } from "./kieu";

// Ô dữ liệu: chữ, hoặc ngày (YYYY-MM-DD), hoặc ngày giờ (chuỗi ISO), hoặc số (ví dụ số thứ tự), hoặc trống
export type Cell =
  | string
  | null
  | undefined
  | { ngay: string }
  | { ngayGio: string }
  | { so: number };
export type CotExcel = { tieuDe: string; rong: number };

const esc = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "") // ký tự cấm trong XML
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

function tenCot(i: number): string {
  let s = "";
  let n = i;
  while (n >= 0) {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

// Số ngày kiểu Excel (giờ lấy theo giờ trên máy người dùng)
function soExcel(y: number, m: number, d: number, h = 0, mi = 0): number {
  return Date.UTC(y, m - 1, d, h, mi) / 86400000 + 25569;
}

function oXml(c: Cell, ref: string): string {
  if (c === null || c === undefined || c === "") return "";
  if (typeof c === "string") {
    return `<c r="${ref}" s="4" t="inlineStr"><is><t xml:space="preserve">${esc(c)}</t></is></c>`;
  }
  if ("so" in c) {
    if (!isFinite(c.so)) return "";
    return `<c r="${ref}" s="7"><v>${c.so}</v></c>`;
  }
  if ("ngay" in c) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(c.ngay);
    if (!m) return "";
    return `<c r="${ref}" s="2"><v>${soExcel(+m[1], +m[2], +m[3])}</v></c>`;
  }
  const d = new Date(c.ngayGio);
  if (isNaN(d.getTime())) return "";
  return `<c r="${ref}" s="3"><v>${soExcel(
    d.getFullYear(),
    d.getMonth() + 1,
    d.getDate(),
    d.getHours(),
    d.getMinutes()
  )}</v></c>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy\\ hh:mm"/></numFmts>
<fonts count="4"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font><font><sz val="11"/><name val="Arial"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF166534"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFBBBBBB"/></left><right style="thin"><color rgb="FFBBBBBB"/></right><top style="thin"><color rgb="FFBBBBBB"/></top><bottom style="thin"><color rgb="FFBBBBBB"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="8">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

export type TuyChonExcel = {
  // Các dòng tiêu đề đặt phía trên bảng (dòng đầu chữ to in đậm, các dòng sau chữ thường), gộp ô hết chiều ngang
  dongTieuDe?: string[];
  // In khổ A4 nằm ngang, vừa khít chiều rộng trang (dùng khi cần in để trình ký)
  inNgang?: boolean;
};

// Tạo file .xlsx (1 sheet) ngay trong trình duyệt
export async function taoFileExcel(
  tenSheet: string,
  cot: CotExcel[],
  hang: Cell[][],
  tuyChon: TuyChonExcel = {}
): Promise<Uint8Array> {
  const zip = new JSZip();
  const opt = { createFolders: false };
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    opt
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    opt
  );
  zip.file(
    "xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${esc(
      tenSheet
    )}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    opt
  );
  zip.file(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    opt
  );
  zip.file("xl/styles.xml", STYLES, opt);

  const cuoi = tenCot(cot.length - 1);
  const tieuDe = tuyChon.dongTieuDe ?? [];
  // Có dòng tiêu đề: các dòng đó nằm trên cùng, cách 1 dòng trống, rồi mới đến hàng tiêu đề cột
  const dongCot = tieuDe.length > 0 ? tieuDe.length + 2 : 1;
  let rows = "";
  const gop: string[] = [];
  tieuDe.forEach((t, i) => {
    const so = i + 1;
    rows += `<row r="${so}" ht="${i === 0 ? 28 : 18}" customHeight="1"><c r="A${so}" s="${
      i === 0 ? 5 : 6
    }" t="inlineStr"><is><t xml:space="preserve">${esc(t)}</t></is></c></row>`;
    if (cot.length > 1) gop.push(`<mergeCell ref="A${so}:${cuoi}${so}"/>`);
  });
  rows += `<row r="${dongCot}" ht="34" customHeight="1">`;
  cot.forEach((c, i) => {
    rows += `<c r="${tenCot(i)}${dongCot}" s="1" t="inlineStr"><is><t xml:space="preserve">${esc(c.tieuDe)}</t></is></c>`;
  });
  rows += "</row>";
  hang.forEach((h, r) => {
    const so = dongCot + 1 + r;
    rows += `<row r="${so}">`;
    h.forEach((c, i) => {
      rows += oXml(c, tenCot(i) + so);
    });
    rows += "</row>";
  });
  const cols = cot
    .map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.rong}" customWidth="1"/>`)
    .join("");
  const cuoiHang = hang.length + dongCot;
  // Thứ tự các phần tử trong sheet phải đúng chuẩn của Excel: sheetPr, dimension, sheetViews, sheetFormatPr,
  // cols, sheetData, autoFilter, mergeCells, pageMargins, pageSetup
  const dauSheet = tuyChon.inNgang ? `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` : "";
  const cuoiSheet =
    (gop.length > 0 ? `<mergeCells count="${gop.length}">${gop.join("")}</mergeCells>` : "") +
    (tuyChon.inNgang
      ? `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>`
      : "");
  zip.file(
    "xl/worksheets/sheet1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${dauSheet}<dimension ref="A1:${cuoi}${cuoiHang}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="${dongCot}" topLeftCell="A${
      dongCot + 1
    }" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${cols}</cols><sheetData>${rows}</sheetData><autoFilter ref="A${dongCot}:${cuoi}${cuoiHang}"/>${cuoiSheet}</worksheet>`,
    opt
  );
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

export function taiExcelVeMay(bytes: Uint8Array, tenFile: string): void {
  const blob = new Blob([bytes as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = tenFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---- Danh sách ứng viên ở mục Quản lý đề xuất tuyển dụng (đầy đủ các trường dữ liệu) ----
export const COT_DE_XUAT: CotExcel[] = [
  { tieuDe: "Mã UV", rong: 10 },
  { tieuDe: "Thời gian ứng tuyển", rong: 18 },
  { tieuDe: "Họ và tên", rong: 24 },
  { tieuDe: "Giới tính", rong: 10 },
  { tieuDe: "Ngày sinh", rong: 12 },
  { tieuDe: "Số điện thoại", rong: 15 },
  { tieuDe: "Địa chỉ thường trú", rong: 34 },
  { tieuDe: "Trình độ chuyên môn", rong: 18 },
  { tieuDe: "Chuyên ngành", rong: 22 },
  { tieuDe: "Trường", rong: 28 },
  { tieuDe: "Năm tốt nghiệp", rong: 12 },
  { tieuDe: "Xếp loại tốt nghiệp", rong: 14 },
  { tieuDe: "Trình độ học vấn (LĐPT)", rong: 14 },
  { tieuDe: "Kinh nghiệm làm việc", rong: 36 },
  { tieuDe: "Vị trí ứng tuyển", rong: 22 },
  { tieuDe: "Mức lương mong đợi", rong: 18 },
  { tieuDe: "CV ứng viên", rong: 34 },
  { tieuDe: "Nguồn thông tin", rong: 20 },
  { tieuDe: "Kết quả phỏng vấn", rong: 18 },
  { tieuDe: "Vị trí tuyển dụng", rong: 22 },
  { tieuDe: "Phòng ban", rong: 20 },
  { tieuDe: "Đơn vị / Xí nghiệp", rong: 22 },
  { tieuDe: "Nhận xét và đánh giá", rong: 40 },
  { tieuDe: "Mức lương", rong: 14 },
  { tieuDe: "Đơn vị tính", rong: 10 },
  { tieuDe: "Lý do tuyển dụng", rong: 18 },
  { tieuDe: "Tuyển dụng NS", rong: 16 },
  { tieuDe: "Ngày nhận việc dự kiến (tháng/năm)", rong: 16 },
  { tieuDe: "Tình trạng hồ sơ", rong: 16 },
  { tieuDe: "Lý do bị trả hồ sơ", rong: 30 },
  { tieuDe: "Người đề xuất (Giám đốc XN)", rong: 24 },
  { tieuDe: "Nơi sinh", rong: 20 },
  { tieuDe: "Quê quán", rong: 22 },
  { tieuDe: "Số CCCD / Hộ chiếu", rong: 18 },
  { tieuDe: "Ngày cấp", rong: 12 },
  { tieuDe: "Nơi cấp", rong: 20 },
  { tieuDe: "Tình trạng hôn nhân", rong: 16 },
  { tieuDe: "Số con", rong: 8 },
  { tieuDe: "Chiều cao (cm)", rong: 10 },
  { tieuDe: "Cân nặng (kg)", rong: 10 },
  { tieuDe: "Nơi ở", rong: 28 },
  { tieuDe: "Nơi làm việc chính", rong: 24 },
  { tieuDe: "Người phỏng vấn 1", rong: 24 },
  { tieuDe: "Người phỏng vấn 2", rong: 24 },
  { tieuDe: "Có ảnh thẻ", rong: 10 },
];

export function hangDeXuat(u: UngVien, d: DeXuat | null): Cell[] {
  const b = d?.bo_sung ?? {};
  return [
    u.ma_uv,
    u.ngay_ung_tuyen ? { ngayGio: u.ngay_ung_tuyen } : null,
    u.ho_ten,
    u.gioi_tinh || b.gioi_tinh,
    u.ngay_sinh ? { ngay: u.ngay_sinh } : null,
    u.sdt,
    u.dia_chi,
    u.trinh_do,
    u.chuyen_nganh,
    u.truong,
    u.nam_tot_nghiep,
    u.xep_loai,
    u.hoc_van,
    u.kinh_nghiem,
    u.vi_tri_ung_tuyen,
    u.muc_luong_mong_doi,
    u.cv_url,
    u.nguon,
    u.ket_qua_pv,
    d?.vi_tri,
    d?.phong_ban,
    d?.don_vi,
    d ? danhGiaGop(d) : null,
    d?.muc_luong,
    d?.don_vi_tinh,
    d ? b.ly_do_tuyen ?? LY_DO_TUYEN_MD : null,
    d ? b.loai_tuyen ?? LOAI_TUYEN_MD : null,
    b.nv_thang || b.nv_nam
      ? `${(b.nv_thang ?? "").trim() ? String(b.nv_thang).trim().padStart(2, "0") : "…"}/${(b.nv_nam ?? "").trim()}`
      : null,
    d ? d.tinh_trang ?? "Chưa trình" : "Chưa lập đề xuất",
    d?.ly_do_tra,
    d?.nguoi_de_xuat,
    b.noi_sinh,
    b.que_quan,
    b.cccd_so,
    b.cccd_ngay,
    b.cccd_noi,
    b.gia_dinh,
    b.so_con,
    b.chieu_cao,
    b.can_nang,
    b.noi_o,
    b.noi_lam_viec,
    b.nguoi_pv_1,
    b.nguoi_pv_2,
    d ? (d.anh_the ? "Có" : "Không") : null,
  ];
}

export async function taiDanhSachDeXuat(
  ds: { uv: UngVien; dx: DeXuat | null }[]
): Promise<void> {
  const bytes = await taoFileExcel(
    "DeXuatTuyenDung",
    COT_DE_XUAT,
    ds.map((x) => hangDeXuat(x.uv, x.dx))
  );
  const h = new Date();
  const p2 = (n: number) => String(n).padStart(2, "0");
  taiExcelVeMay(
    bytes,
    `DanhSach_DeXuatTuyenDung_${h.getFullYear()}${p2(h.getMonth() + 1)}${p2(h.getDate())}.xlsx`
  );
}

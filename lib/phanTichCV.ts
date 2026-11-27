// Tách thông tin ứng viên từ chữ trong CV (không dùng AI) và chuẩn hóa theo danh sách của chương trình.
// Hàm ở đây chỉ xử lý chuỗi chữ nên chạy được cả trên trình duyệt lẫn khi thử bằng Node.
import { LDPT, TRINH_DO } from "./kieu";
import { timGioiTinh, timTrinhDo } from "./importUV";

// Các ô trên form "Thêm ứng viên" mà chức năng Đọc CV có thể điền
export type TruongCV =
  | "ho_ten"
  | "gioi_tinh"
  | "ngay_sinh"
  | "sdt"
  | "dia_chi"
  | "trinh_do"
  | "hoc_van"
  | "chuyen_nganh"
  | "truong"
  | "nam_tot_nghiep"
  | "xep_loai"
  | "kinh_nghiem"
  | "vi_tri_ung_tuyen"
  | "muc_luong_mong_doi";

export const NHAN_TRUONG_CV: Record<TruongCV, string> = {
  ho_ten: "Họ và tên",
  gioi_tinh: "Giới tính",
  ngay_sinh: "Ngày sinh",
  sdt: "Số điện thoại",
  dia_chi: "Địa chỉ thường trú",
  trinh_do: "Trình độ chuyên môn",
  hoc_van: "Trình độ học vấn",
  chuyen_nganh: "Chuyên ngành",
  truong: "Trường",
  nam_tot_nghiep: "Năm tốt nghiệp",
  xep_loai: "Xếp loại tốt nghiệp",
  kinh_nghiem: "Kinh nghiệm làm việc",
  vi_tri_ung_tuyen: "Vị trí ứng tuyển",
  muc_luong_mong_doi: "Mức lương mong đợi",
};

export const DS_TRUONG_CV = Object.keys(NHAN_TRUONG_CV) as TruongCV[];

export type KetQuaCV = {
  truong: Partial<Record<TruongCV, string>>; // chỉ chứa ô tìm thấy, giá trị đã đúng định dạng của chương trình
  canhBao: string[]; // các lưu ý để người dùng kiểm tra lại
};

const p2 = (n: number) => String(n).padStart(2, "0");

// ---------------------------------------------------------------------------
// Hàm chữ dùng chung
// ---------------------------------------------------------------------------

// Bỏ dấu tiếng Việt + chữ thường, GIỮ NGUYÊN độ dài chuỗi để cắt lại chuỗi gốc theo vị trí
export function ha(s: string): string {
  let r = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const m = c.charCodeAt(0);
    if (m < 128) r += c.toLowerCase();
    else if (c === "đ" || c === "Đ") r += "d";
    else if ((m >= 0xc0 && m <= 0x24f) || (m >= 0x1e00 && m <= 0x1eff)) {
      r += (c.normalize("NFD")[0] ?? c).toLowerCase()[0];
    } else r += c;
  }
  return r;
}

// Dọn chữ lấy từ file: chuẩn Unicode, bỏ ký hiệu biểu tượng, gọn khoảng trắng; giữ dấu tab (ranh giới giữa các ô/cột)
export function lamSachChu(t: string): string {
  return t
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, "")
    .replace(/[\uE000-\uF8FF\uFFFD]/g, " ") // ký hiệu biểu tượng (điện thoại, thư, ...) của phông chữ icon
    .replace(/[\u00A0\u2000-\u200A\u202F\u3000]/g, " ")
    .replace(/：/g, ":")
    .split("\n")
    .map((dong) =>
      dong
        .replace(/\s+[|•●▪]\s+|\s*\|\s*/g, "\t") // "Ngày sinh: ... | Giới tính: ..." -> 2 ô
        .replace(/[ ]{2,}/g, " ")
        .replace(/ ?\t ?/g, "\t")
        .replace(/^[\s•●○◦▪■□◆◇➢➤➔►▶✓✔✦★☎✆✉·]+/, "")
        .replace(/[\s\t]+$/, "")
    )
    .join("\n");
}

const CHU_HOA_VN = (s: string) => s.toLocaleUpperCase("vi");
const CHU_THUONG_VN = (s: string) => s.toLocaleLowerCase("vi");

function vietHoaDauTu(s: string): string {
  return CHU_THUONG_VN(s).replace(/(^|[\s'’\-.])([A-Za-zÀ-ỹ])/g, (_m, a: string, b: string) => a + CHU_HOA_VN(b));
}

// Tên người: nếu CV viết HOA TOÀN BỘ hoặc thường toàn bộ thì đổi thành "Nguyễn Văn An"
export function lamTenNguoi(s: string): string {
  const t = s.replace(/\s+/g, " ").replace(/^[\s\-–:.,]+|[\s\-–:.,]+$/g, "");
  const toanHoa = t === CHU_HOA_VN(t) && t !== CHU_THUONG_VN(t);
  const toanThuong = t === CHU_THUONG_VN(t) && t !== CHU_HOA_VN(t);
  return toanHoa || toanThuong ? vietHoaDauTu(t) : t;
}

function gon(s: string, toiDa: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > toiDa ? t.slice(0, toiDa - 1).trimEnd() + "…" : t;
}

// ---------------------------------------------------------------------------
// Chia CV thành dòng, ô, mục
// ---------------------------------------------------------------------------

type Muc = "dau" | "canhan" | "muctieu" | "hocvan" | "kinhnghiem" | "kynang" | "thamchieu" | "khac";

type Dong = {
  cell: string[]; // các ô trên dòng (cách nhau bởi dấu tab); không có ô rỗng
  ha: string[]; // bản không dấu của từng ô
  muc: Muc;
  laTieuDe: boolean;
};

const DAU_MUC: [Muc, RegExp][] = [
  [
    "canhan",
    /^(thong tin ca nhan|thong tin lien he|thong tin chung|thong tin ung vien|thong tin|ly lich ca nhan|so yeu ly lich|ly lich|personal (information|info|details|data|profile)|contact( info(rmation)?| details)?|lien he|ve toi|about me|profile|gioi thieu ban than|gioi thieu)$/,
  ],
  ["muctieu", /^(muc tieu( nghe nghiep| cong viec)?|dinh huong( nghe nghiep)?|career (objective|goal)s?|objective|summary|professional summary|tom tat)$/],
  [
    "hocvan",
    /^(hoc van|trinh do( hoc van| chuyen mon)?|qua trinh (hoc tap|dao tao)|dao tao|bang cap( va chung chi)?|education( and training| background)?|academic( background| qualifications?)?|qualifications?|hoc van va bang cap|chung chi)$/,
  ],
  [
    "kinhnghiem",
    /^(kinh nghiem( lam viec| nghe nghiep| chuyen mon)?|qua trinh (cong tac|lam viec)|lich su (lam viec|cong tac)|cong tac|work(ing)? (experience|history)|(professional |employment |working )?experience|employment( history)?|career history)$/,
  ],
  ["kynang", /^(ky nang( chuyen mon| mem| cong viec| noi bat| ban than)?|nang luc( ban than)?|skills?|technical skills|key skills|core skills|diem manh|strengths)$/],
  ["thamchieu", /^(nguoi tham chieu|nguoi gioi thieu|tham chieu|references?|referees?)$/],
  [
    "khac",
    /^(so thich|hoat dong( ngoai khoa| xa hoi)?|giai thuong|thanh tich|du an|cac du an|ngoai ngu|tin hoc|ngon ngu|chung chi khac|thong tin them|thong tin khac|interests?|hobbies|activities|awards?|achievements?|projects?|languages?|additional information|others?|cam ket|loi cam doan)$/,
  ],
];

function nhanDangTieuDe(chu: string): Muc | null {
  let t = ha(chu)
    .replace(/^[^a-z0-9]*(?:(?:[ivx]+|\d{1,2}|[a-e])[.)]\s*)?/, "")
    .replace(/[\s:.\-–—_*#]+$/, "")
    .trim();
  if (!t || t.length > 50 || t.split(/\s+/).length > 8) return null;
  t = t.replace(/\s+/g, " ");
  for (const phan of t.split(/\s*[/|]\s*/)) {
    for (const [muc, re] of DAU_MUC) if (re.test(phan)) return muc;
  }
  return null;
}

function chiaDong(text: string): Dong[] {
  const out: Dong[] = [];
  let muc: Muc = "dau";
  for (const raw of lamSachChu(text).split("\n")) {
    const cell = raw
      .split("\t")
      .map((x) => x.trim())
      .filter(Boolean);
    if (!cell.length) continue;
    const td = cell.length === 1 ? nhanDangTieuDe(cell[0]) : null;
    if (td) {
      muc = td;
      out.push({ cell, ha: [ha(cell[0])], muc, laTieuDe: true });
      continue;
    }
    out.push({ cell, ha: cell.map(ha), muc, laTieuDe: false });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Nhãn "Tên trường: giá trị"
// ---------------------------------------------------------------------------

type Nhan = { dau: RegExp; giua: RegExp };

// Mỗi chuỗi trong alts là một mẫu viết trên chữ KHÔNG DẤU, thường
function nhan(...alts: string[]): Nhan {
  const goc = "(?:" + alts.join("|") + ")";
  return {
    // nhãn nằm ở đầu ô; dấu ":" là tùy chọn
    dau: new RegExp("^" + goc + "(?=[\\s:.\\-–/]|$)\\s*(?:\\([^)]*\\))?\\s*[:.\\-–]?\\s*"),
    // nhãn nằm giữa ô (bắt buộc có dấu ":") để cắt giá trị khi 2 thông tin dính chung 1 ô
    giua: new RegExp("\\s" + goc + "\\s*(?:\\([^)]*\\))?\\s*:"),
  };
}

const CO_HAI_CHAM = "(?=\\s*:)"; // chữ tiếng Anh dễ nhầm với câu thường: chỉ coi là nhãn khi có dấu ":"
const CO_HAI_CHAM_HOAC_HET = "(?=\\s*:|\\s*$)"; // hoặc đứng một mình trong ô (ô nhãn của bảng)

const NH = {
  ho_ten: nhan(
    "toi\\s*ten\\s*la",
    "ten\\s*toi\\s*la",
    "ho\\s*(?:va|&|,)?\\s*ten(?:\\s*(?:day\\s*du|ung\\s*vien))?",
    "ten\\s*day\\s*du",
    "ten\\s*ung\\s*vien",
    "full\\s*name",
    "candidate\\s*name",
    "name" + CO_HAI_CHAM,
    "ten" + CO_HAI_CHAM
  ),
  gioi_tinh: nhan("gioi\\s*tinh", "sex", "gender"),
  ngay_sinh: nhan(
    "ngay\\s*[/-]\\s*thang\\s*[/-]\\s*nam\\s*sinh",
    "ngay\\s*thang\\s*nam\\s*sinh",
    "ngay\\s*sinh",
    "sinh\\s*ngay",
    "date\\s*of\\s*birth",
    "birth\\s*date",
    "birthday",
    "d\\.?o\\.?b",
    "nam\\s*sinh",
    "sinh\\s*nam"
  ),
  sdt: nhan(
    "so\\s*dien\\s*thoai(?:\\s*lien\\s*he)?",
    "dien\\s*thoai(?:\\s*di\\s*dong)?",
    "di\\s*dong",
    "sdt",
    "so\\s*dt",
    "phone(?:\\s*number)?",
    "tel" + CO_HAI_CHAM,
    "mobile",
    "hotline",
    "zalo",
    "whatsapp",
    "lien\\s*he",
    "contact(?:\\s*number)?",
    "so\\s*lien\\s*lac"
  ),
  dia_chi: nhan(
    "dia\\s*chi\\s*(?:thuong\\s*tru|lien\\s*he|hien\\s*tai|tam\\s*tru)",
    "dia\\s*chi",
    "ho\\s*khau\\s*thuong\\s*tru",
    "ho\\s*khau",
    "thuong\\s*tru",
    "noi\\s*o(?:\\s*hien\\s*nay)?",
    "cho\\s*o(?:\\s*hien\\s*nay)?",
    "address",
    "residence"
  ),
  trinh_do: nhan(
    "trinh\\s*do(?!\\s*(?:hoc\\s*van|van\\s*hoa))(?:\\s*chuyen\\s*mon)?",
    "bang\\s*cap",
    "hoc\\s*vi",
    "qualification" + CO_HAI_CHAM,
    "degree" + CO_HAI_CHAM,
    "education\\s*level",
    "level\\s*of\\s*education"
  ),
  hoc_van: nhan("trinh\\s*do\\s*(?:hoc\\s*van|van\\s*hoa)", "hoc\\s*van", "van\\s*hoa"),
  chuyen_nganh: nhan("chuyen\\s*nganh", "nganh\\s*hoc", "nganh", "chuyen\\s*mon", "major" + CO_HAI_CHAM, "field\\s*of\\s*study", "speciali[sz]ation", "speciality"),
  truong: nhan(
    "truong\\s*(?:dao\\s*tao|hoc)" + CO_HAI_CHAM_HOAC_HET,
    "truong" + CO_HAI_CHAM_HOAC_HET,
    "noi\\s*dao\\s*tao",
    "co\\s*so\\s*dao\\s*tao",
    "university" + CO_HAI_CHAM,
    "school" + CO_HAI_CHAM,
    "college" + CO_HAI_CHAM,
    "institution" + CO_HAI_CHAM
  ),
  nam_tn: nhan("nam\\s*tot\\s*nghiep", "tot\\s*nghiep", "nam\\s*tn", "graduation\\s*year", "graduat(?:ion|ed)"),
  xep_loai: nhan(
    "xep\\s*loai(?:\\s*tot\\s*nghiep)?",
    "loai\\s*tot\\s*nghiep",
    "hoc\\s*luc",
    "ket\\s*qua\\s*tot\\s*nghiep",
    "degree\\s*classification",
    "classification" + CO_HAI_CHAM,
    "honou?rs?" + CO_HAI_CHAM,
    "grade" + CO_HAI_CHAM
  ),
  kinh_nghiem: nhan("so\\s*nam\\s*kinh\\s*nghiem", "kinh\\s*nghiem(?:\\s*lam\\s*viec|\\s*nghe\\s*nghiep)?", "work\\s*experience" + CO_HAI_CHAM, "experience" + CO_HAI_CHAM),
  // nhãn rõ nghĩa (đúng là "ứng tuyển" / "mong muốn"): dùng được ở mọi mục
  vi_tri_ro: nhan(
    "vi\\s*tri\\s*(?:ung\\s*tuyen|du\\s*tuyen|mong\\s*muon|tuyen\\s*dung|cong\\s*viec\\s*mong\\s*muon)",
    "cong\\s*viec\\s*(?:mong\\s*muon|ung\\s*tuyen)",
    "ung\\s*tuyen\\s*(?:vao\\s*)?(?:vi\\s*tri)?",
    "nguyen\\s*vong",
    "applying\\s*for",
    "apply(?:ing)?\\s*for",
    "position\\s*(?:applied\\s*for|applied)",
    "desired\\s*(?:position|job)",
    "target\\s*position"
  ),
  // nhãn chung chung ("Vị trí:", "Position:"): chỉ dùng ở phần đầu CV, vì trong mục kinh nghiệm là chức vụ cũ
  vi_tri: nhan("vi\\s*tri" + CO_HAI_CHAM, "position" + CO_HAI_CHAM),
  luong_ro: nhan(
    "muc\\s*luong\\s*(?:mong\\s*muon|mong\\s*doi|de\\s*nghi|ky\\s*vong)",
    "luong\\s*(?:mong\\s*muon|mong\\s*doi|de\\s*nghi|ky\\s*vong)",
    "expected\\s*salary",
    "desired\\s*salary",
    "salary\\s*expectation"
  ),
  luong: nhan("muc\\s*luong", "luong" + CO_HAI_CHAM, "salary" + CO_HAI_CHAM),
};

// "Quê quán" chỉ dùng thay địa chỉ khi CV không có địa chỉ nào khác
const NH_QUE = nhan("que\\s*quan", "nguyen\\s*quan");

// Các nhãn khác (không lấy giá trị) nhưng cần nhận ra để không nuốt nhầm giá trị
const NH_KHAC = nhan(
  "e-?mail",
  "mail",
  "quoc\\s*tich",
  "nationality",
  "dan\\s*toc",
  "ton\\s*giao",
  "(?:tinh\\s*trang\\s*)?hon\\s*nhan",
  "marital\\s*status",
  "chieu\\s*cao",
  "can\\s*nang",
  "height",
  "weight",
  "que\\s*quan",
  "noi\\s*sinh",
  "place\\s*of\\s*birth",
  "cmnd|cccd|cmt|can\\s*cuoc(?:\\s*cong\\s*dan)?",
  "passport",
  "ho\\s*chieu",
  "facebook",
  "skype",
  "linkedin",
  "website",
  "web",
  "github",
  "so\\s*thich",
  "hobbies",
  "interests?",
  "ngoai\\s*ngu",
  "languages?",
  "tin\\s*hoc",
  "muc\\s*tieu(?:\\s*nghe\\s*nghiep)?",
  "objective",
  "thoi\\s*gian",
  "tuoi",
  "age"
);

const TAT_CA_NHAN: Nhan[] = [...Object.values(NH), NH_KHAC];
const NHAN_GIUA = new RegExp(TAT_CA_NHAN.map((n) => n.giua.source).join("|"));

// Ô này có phải là một nhãn (để không lấy nhầm làm giá trị của nhãn trước đó)?
function laNhan(h: string): boolean {
  for (const n of TAT_CA_NHAN) {
    const m = n.dau.exec(h);
    if (m && (m[0].length >= h.length || h.slice(0, 40).includes(":"))) return true;
  }
  return /^[a-z][a-z\s/&.]{1,28}:(?:\s|$)/.test(h);
}

function catTaiNhan(v: string): string {
  const m = NHAN_GIUA.exec(ha(v));
  return (m ? v.slice(0, m.index) : v).trim();
}

type Hit = { gt: string; i: number; j: number };

function* cacNhan(dongs: Dong[], re: RegExp, muc: ReadonlySet<Muc> | null): Generator<Hit> {
  for (let i = 0; i < dongs.length; i++) {
    const d = dongs[i];
    if (d.laTieuDe) continue;
    if (muc && !muc.has(d.muc)) continue;
    for (let j = 0; j < d.cell.length; j++) {
      const m = re.exec(d.ha[j]);
      if (!m) continue;
      let gt = d.cell[j].slice(m[0].length).trim();
      if (!gt) {
        // giá trị nằm ở ô bên cạnh hoặc ở dòng kế tiếp
        if (j + 1 < d.cell.length) {
          if (!laNhan(d.ha[j + 1])) gt = d.cell[j + 1];
        } else {
          const k = dongs[i + 1];
          if (k && !k.laTieuDe && k.muc === d.muc && !laNhan(k.ha[0])) gt = k.cell[0];
        }
      }
      if (gt) yield { gt: catTaiNhan(gt), i, j };
    }
  }
}

const MUC_CA_NHAN = new Set<Muc>(["dau", "canhan", "muctieu", "khac", "kynang"]);
const MUC_HOC_VAN = new Set<Muc>(["hocvan", "dau", "canhan", "khac"]);
const MUC_VI_TRI = new Set<Muc>(["dau", "canhan", "muctieu", "khac"]);
const MUC_MOI_NOI = new Set<Muc>(["dau", "canhan", "muctieu", "khac", "kynang", "hocvan", "kinhnghiem"]); // tất cả trừ người tham chiếu

// Tìm nhãn đầu tiên cho giá trị hợp lệ (kiem trả về null/chuỗi rỗng nếu giá trị không dùng được)
function timNhan<T extends string | object>(dongs: Dong[], n: Nhan, muc: ReadonlySet<Muc> | null, kiem: (gt: string, h: Hit) => T | null | undefined): T | undefined {
  for (const h of cacNhan(dongs, n.dau, muc)) {
    const v = kiem(h.gt, h);
    if (v) return v;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Từng loại thông tin
// ---------------------------------------------------------------------------

export function namHopLe(n: number, moc: Date): boolean {
  return Number.isInteger(n) && n >= 1950 && n <= moc.getFullYear() + 1;
}

const THANG_EN: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

function ngaySinhHopLe(y: number, m: number, d: number, moc: Date): boolean {
  if (m < 1 || m > 12 || d < 1 || y < 1940) return false;
  if (d > new Date(y, m, 0).getDate()) return false;
  return y <= moc.getFullYear() - 14;
}

// Trả về "yyyy-mm-dd", hoặc { nam } nếu chỉ có năm sinh, hoặc null
export function docNgaySinh(s: string, moc: Date = new Date()): string | { nam: number } | null {
  const h = ha(s).replace(/,/g, " ");
  let d = 0;
  let m = 0;
  let y = 0;
  let r: RegExpExecArray | null;
  if ((r = /(\d{1,2})\s*thang\s*(\d{1,2})\s*(?:nam)?\s*(\d{4})/.exec(h))) {
    d = +r[1];
    m = +r[2];
    y = +r[3];
  } else if ((r = /(\d{1,2})\s*[/.\-]\s*(\d{1,2})\s*[/.\-]\s*(\d{4})(?!\d)/.exec(h))) {
    d = +r[1];
    m = +r[2];
    y = +r[3];
    if (m > 12 && d <= 12) [d, m] = [m, d]; // dạng tháng/ngày/năm
  } else if ((r = /(?:^|\D)(\d{4})\s*[/.\-]\s*(\d{1,2})\s*[/.\-]\s*(\d{1,2})(?!\d)/.exec(h))) {
    y = +r[1];
    m = +r[2];
    d = +r[3];
  } else if ((r = /(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})\.?\s+(\d{4})/.exec(h)) && THANG_EN[r[2].slice(0, 3)]) {
    d = +r[1];
    m = THANG_EN[r[2].slice(0, 3)];
    y = +r[3];
  } else if ((r = /([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\s+(\d{4})/.exec(h)) && THANG_EN[r[1].slice(0, 3)]) {
    m = THANG_EN[r[1].slice(0, 3)];
    d = +r[2];
    y = +r[3];
  } else if ((r = /(\d{1,2})\s*[/.\-]\s*(\d{1,2})\s*[/.\-]\s*(\d{2})(?!\d)/.exec(h))) {
    d = +r[1];
    m = +r[2];
    const yy = +r[3];
    y = yy <= (moc.getFullYear() % 100) - 14 ? 2000 + yy : 1900 + yy;
  }
  if (y) return ngaySinhHopLe(y, m, d, moc) ? `${y}-${p2(m)}-${p2(d)}` : null;
  const n = /(?:^|\D)((?:19|20)\d{2})(?!\d)/.exec(h);
  if (n && +n[1] >= 1940 && +n[1] <= moc.getFullYear() - 14) return { nam: +n[1] };
  return null;
}

// Số điện thoại: 9–13 chữ số, bỏ qua khoảng năm (2019 - 2022) và ngày tháng
export function timSDT(s: string): string | null {
  const re = /\+?\(?\d[\d\s().\-]{6,22}\d/g;
  for (const m of s.matchAll(re)) {
    const raw = m[0];
    if (/^\d{1,2}[/.]\d{1,2}[/.]\d{2,4}/.test(raw)) continue;
    const nhom = raw.split(/[\s().\-]+/).filter(Boolean);
    for (let b = 0; b < nhom.length; b++) {
      const cand = nhom.slice(b);
      const so = cand.join("").replace(/\D/g, "");
      if (so.length < 9) break;
      if (so.length > 13) continue;
      const dau = cand.join(" ");
      if (/^(?:19|20)\d{2}\s+(?:19|20)\d{2}(?:\s|$)/.test(dau)) break;
      return dau;
    }
  }
  return null;
}

const TU_KHONG_PHAI_TEN =
  /\b(cv|curriculum|vitae|resume|so yeu|ly lich|thong tin|ca nhan|personal|profile|lien he|contact|dia chi|dien thoai|email|ngay sinh|gioi tinh|muc tieu|kinh nghiem|hoc van|ky nang|nhan vien|ky su|ke toan|giam doc|quan ly|truong phong|pho phong|chuyen vien|cong nhan|lap trinh|developer|engineer|manager|assistant|senior|junior|intern|thuc tap|ung tuyen|vi tri|cong ty|dai hoc|cao dang|trung cap|tuyen dung|nhan su|kinh doanh|marketing|sales|thiet ke|bao ve|lai xe|thu ky|ban hang|thu quy|ky thuat|chan nuoi|trang trai|nong nghiep|cong nghe|tai chinh|ngan hang|so thich|hoat dong|giai thuong|ngoai ngu|tin hoc|tham chieu|reference|quoc tich|nationality|hon nhan|doc than|viet nam|cong hoa|xa hoi|chu nghia|doc lap|hanh phuc|don xin|kinh gui|ho so|application|letter|cover|giam sat|tro ly|van hanh|san xuat|dieu duong|bac si|duoc si|giao vien|giang vien|sinh vien|hoc sinh|luat su|kien truc|xay dung|co khi|dien tu|may tinh|phan mem|ho tro|cham soc|khach hang|thuong mai|xuat nhap khau|hanh chinh|van phong|thu mua|kho van|tai xe|phu xe|tap vu|dau bep|phuc vu|le tan|uu diem|muc luong|mong muon|ban than)\b/;

const HO_PHO_BIEN = new Set([
  "nguyen", "tran", "le", "pham", "hoang", "huynh", "phan", "vu", "vo", "dang", "bui", "do", "ho", "ngo", "duong", "ly", "truong", "dinh", "dao", "luong", "mai", "ta", "cao", "lam", "ha", "thai", "to", "chu", "quach", "thach", "phung", "tong", "trinh", "luu", "kieu", "diep", "mac", "khuc", "chau", "chung", "doan", "giang", "lai", "nghiem", "tang", "ninh", "vuong", "bach", "trieu", "ton", "khong", "han", "kim", "lieu", "nong", "quan", "thieu", "vi", "vinh", "ung",
]);

function trongGiongTen(cell: string): boolean {
  const s = cell.replace(/^[\s•\-–*]+/, "").trim();
  if (s.length < 5 || s.length > 45) return false;
  if (/[\d@:/\\|_()[\]{}<>=+#$%^&*~`"]/.test(s)) return false;
  const tu = s.split(/\s+/);
  if (tu.length < 2 || tu.length > 6) return false;
  if (!tu.every((t) => /^[A-Za-zÀ-ỹ][A-Za-zÀ-ỹ'’.-]*$/.test(t))) return false;
  if (TU_KHONG_PHAI_TEN.test(ha(s))) return false;
  return tu.every((t) => t[0] === CHU_HOA_VN(t[0]) && t[0] !== CHU_THUONG_VN(t[0]));
}

function lamHoTenGiaTri(gt: string): string | null {
  const t = gt.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
  if (!t || t.length > 60 || /[\d@:/\\|_]/.test(t)) return null;
  const tu = t.split(" ");
  if (tu.length < 2 || tu.length > 7) return null;
  return lamTenNguoi(t);
}

function timGioiTinhTrongChu(chu: string): string | null {
  const m = /(?:^|[^a-z])(nam|nu|male|female)(?![a-z])/.exec(ha(chu));
  return m ? timGioiTinh(m[1]) : null;
}

// Cắt phần thừa sau tên trường / tên ngành (năm, dấu phẩy, "chuyên ngành", ...)
const DAU_CAT = /\t|\s[-–—|]\s|[,;(|]|\s(?:19|20)\d{2}(?!\d)|\s(?:chuyen nganh|nganh|khoa(?!\s*hoc)|xep loai|gpa|nam tot nghiep|tot nghiep|diem)(?![a-z])/;

function catGiaTri(chu: string, bd = 0): string {
  const h = ha(chu);
  const m = DAU_CAT.exec(h.slice(bd));
  const kq = m ? chu.slice(bd, bd + m.index) : chu.slice(bd);
  return kq.replace(/^[\s:.\-–]+|[\s:.\-–,;]+$/g, "").trim();
}

// Giá trị của ô có nhãn rõ ràng ("Chuyên ngành: Kế toán – Kiểm toán"): dấu gạch nối nằm trong tên thì giữ lại,
// chỉ cắt khi sau dấu gạch là năm / xếp loại / tên trường...
const DAU_CAT_NHAN = /\t|\s[-–—]\s(?=(?:19|20)\d{2}|xep loai|tot nghiep|nam\s|gpa|diem|he\s|khoa\s*\d|dai hoc|cao dang|trung cap|truong|hoc vien|university|college)|[,;(|]|\s(?:19|20)\d{2}(?!\d)|\s(?:chuyen nganh|nganh|khoa(?!\s*hoc)|xep loai|gpa|nam tot nghiep|tot nghiep|diem)(?![a-z])/;
function catGiaTriNhan(chu: string, bd = 0): string {
  const h = ha(chu);
  const m = DAU_CAT_NHAN.exec(h.slice(bd));
  const kq = m ? chu.slice(bd, bd + m.index) : chu.slice(bd);
  return kq.replace(/^[\s:.\-–]+|[\s:.\-–,;]+$/g, "").trim();
}
function layTenTruong(chu: string): string | null {
  const h = ha(chu);
  const vn = /\b(?:truong\s+)?(?:dai\s*hoc|cao\s*dang|trung\s*cap|dh|cd)\s+(?=\S)/.exec(h);
  const hv = /\bhoc\s*vien\s+(?=\S)/.exec(h);
  const hvThat = hv && /học viện/i.test(chu.slice(hv.index, hv.index + 9)) ? hv : null;
  const m = vn && (!hvThat || vn.index <= hvThat.index) ? vn : hvThat;
  if (m) {
    const ten = catGiaTri(chu, m.index);
    if (ten.length >= 6) return ten;
  }
  const en =
    /(?:(?:[A-Z][\w&'.-]*\s+){1,5}(?:University|College|Institute|Academy)\b(?:\s+of\s+[A-Z][\w&'.-]*(?:\s+[A-Z][\w&'.-]*){0,3})?)|(?:(?:University|College|Institute|Academy)\s+of\s+[A-Z][\w&'.-]*(?:\s+[A-Z][\w&'.-]*){0,4})/.exec(
      chu
    );
  return en ? en[0].trim() : null;
}

const CAP_DO: { ten: string; rank: number; re: RegExp }[] = [
  { ten: "Thạc sĩ", rank: 5, re: /\b(thac\s*si|thac\s*sy|cao\s*hoc|master|mba|m\.?sc)\b/ },
  { ten: "Đại học", rank: 4, re: /\b(dai\s*hoc|cu\s*nhan|ky\s*su|bachelor|university|b\.?sc|bac\s*si|duoc\s*si|kien\s*truc\s*su|dh)\b/ },
  { ten: "Cao đẳng", rank: 3, re: /\b(cao\s*dang|college|associate|diploma|cd)\b/ },
  { ten: "Trung cấp", rank: 2, re: /\b(trung\s*cap|trung\s*hoc\s*chuyen\s*nghiep|vocational|intermediate)\b/ },
  { ten: "Sơ cấp", rank: 1, re: /\b(so\s*cap)\b/ },
  {
    ten: LDPT,
    rank: 0,
    re: /\b(thpt|thcs|trung\s*hoc\s*pho\s*thong|trung\s*hoc\s*co\s*so|pho\s*thong|high\s*school|lop\s*(?:9|1[0-2])|tot\s*nghiep\s*(?:12|9)|(?:9|10|11|12)\s*\/\s*12|cap\s*[23]|lao\s*dong\s*pho\s*thong|ldpt)\b/,
  },
];

export function capDo(chu: string): { ten: string; rank: number } | null {
  const h = ha(chu);
  if (/\bhoc\s*vien\b/.test(h) && /học viện/i.test(chu)) return { ten: "Đại học", rank: 4 };
  for (const c of CAP_DO) if (c.re.test(h)) return { ten: c.ten, rank: c.rank };
  return null;
}

function hocVanLDPT(chu: string): string | null {
  const h = ha(chu);
  const m = /(\d{1,2})\s*\/\s*12/.exec(h);
  if (m && +m[1] >= 1 && +m[1] <= 12) return `${+m[1]}/12`;
  if (/thpt|trung hoc pho thong|high school|cap 3|lop 12|tot nghiep 12/.test(h)) return "12/12";
  if (/thcs|trung hoc co so|cap 2|lop 9|tot nghiep 9/.test(h)) return "9/12";
  return null;
}

// Xếp loại tốt nghiệp. Chữ có dấu thì xét đúng dấu (để "giới tính" không bị nhầm thành "giỏi"); chữ không dấu thì xét theo chữ không dấu.
export function chuanXepLoai(chu: string): string | null {
  const t = " " + chu.normalize("NFC").toLowerCase() + " ";
  const ran = "[\\s:,.;()\\-–]";
  const tu = (w: string) => new RegExp("(?:^|" + ran + ")" + w + "(?=$|" + ran + ")").test(t);
  if (/[À-ỹ]/.test(chu)) {
    if (tu("xuất sắc") || tu("excellent") || tu("first class")) return "Xuất sắc";
    if (tu("giỏi") || tu("very good") || tu("distinction")) return "Giỏi";
    if (tu("trung bình khá")) return "Trung bình khá";
    if (tu("khá") || tu("good") || tu("credit")) return "Khá";
    if (tu("trung bình") || tu("average") || tu("pass")) return "Trung bình";
    return null;
  }
  const h = ha(chu);
  const khong = (w: string) => new RegExp("(?:^|" + ran + ")" + w + "(?=$|" + ran + ")").test(" " + h + " ");
  if (khong("xuat sac") || khong("excellent") || khong("first class")) return "Xuất sắc";
  if (khong("gioi") || khong("very good") || khong("distinction")) return "Giỏi";
  if (khong("trung binh kha")) return "Trung bình khá";
  if (khong("kha") || khong("good") || khong("credit")) return "Khá";
  if (khong("trung binh") || khong("average") || khong("pass")) return "Trung bình";
  return null;
}

function dangHoc(chu: string): boolean {
  return /(dang\s*hoc|du\s*kien\s*tot\s*nghiep|expected|(?:19|20)\d{2}\s*[-–—~]\s*(?:nay|present|hien\s*tai|now)(?![a-z]))/.test(ha(chu));
}

// Dòng chỉ có ngày tháng, ví dụ "2015 - 2019" hoặc "09/2015 – 06/2019"
function laDongNgay(chu: string): boolean {
  const t = ha(chu).replace(/\b(thang|nam|den|from|to)\b/g, " ");
  return /^[\d\s/.\-–—~]+(?:nay|present|now|hien\s*tai)?\s*$/.test(t) && /\d{4}/.test(t);
}

function namTuKhoang(chu: string, moc: Date): number | null {
  const h = ha(chu);
  const r =
    /((?:19|20)\d{2})\s*(?:[-–—~]|den|to)\s*((?:19|20)\d{2})(?!\d)/.exec(h) ??
    /\d{1,2}\s*\/\s*((?:19|20)\d{2})\s*(?:[-–—~]|den|to)\s*\d{1,2}\s*\/\s*((?:19|20)\d{2})(?!\d)/.exec(h);
  if (r) {
    const n = +r[2];
    if (namHopLe(n, moc)) return n;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Học vấn
// ---------------------------------------------------------------------------

type CapDo = { ten: string; rank: number };

function phanTichHocVan(dongs: Dong[], moc: Date, canhBao: string[]): Partial<Record<TruongCV, string>> {
  const kq: Partial<Record<TruongCV, string>> = {};

  // 1) Thông tin có nhãn rõ ràng ("Trình độ: Đại học", "Chuyên ngành: ...")
  let chuTrinhDo = ""; // chữ ghi sau nhãn "Trình độ:" (để lấy "12/12" nếu là lao động phổ thông)
  const docNhan: CapDo | undefined =
    timNhan<CapDo>(dongs, NH.trinh_do, MUC_HOC_VAN, (gt) => {
      const c = capDo(gt);
      if (c) chuTrinhDo = gt;
      return c;
    }) ?? timNhan<CapDo>(dongs, NH.hoc_van, MUC_HOC_VAN, (gt) => (capDo(gt)?.rank ?? -1) > 0 ? capDo(gt) : null);
  const nganhNhan = timNhan(dongs, NH.chuyen_nganh, MUC_HOC_VAN, (gt) => catGiaTriNhan(gt));
  const truongNhan = timNhan(dongs, NH.truong, MUC_HOC_VAN, (gt) => catGiaTriNhan(gt));
  const namNhan = timNhan(dongs, NH.nam_tn, MUC_HOC_VAN, (gt) => {
    const m = /(?:^|\D)((?:19|20)\d{2})(?!\d)/.exec(gt);
    return m && namHopLe(+m[1], moc) ? m[1] : null;
  });
  const xepNhan = timNhan(dongs, NH.xep_loai, MUC_HOC_VAN, (gt) => chuanXepLoai(gt));
  const hocVanNhan = timNhan(dongs, NH.hoc_van, MUC_HOC_VAN, (gt) => {
    const m = /(\d{1,2})\s*\/\s*12/.exec(gt);
    return m && +m[1] >= 1 && +m[1] <= 12 ? `${+m[1]}/12` : hocVanLDPT(gt);
  });

  // 2) Mục "Học vấn" (hoặc cả CV nếu không có mục): chọn dòng có bằng cấp cao nhất
  const loai = new Set<Muc>(["kinhnghiem", "thamchieu"]);
  let ds = dongs.filter((d) => d.muc === "hocvan" && !d.laTieuDe);
  const coMuc = ds.length > 0;
  if (!coMuc) ds = dongs.filter((d) => !d.laTieuDe && !loai.has(d.muc) && d.muc !== "kynang" && d.muc !== "khac");
  const TU_KHOA = /\b(truong|dai\s*hoc|cao\s*dang|trung\s*cap|hoc\s*vien|university|college|institute|thpt|thcs|trung\s*hoc|bachelor|master|cu\s*nhan|ky\s*su|thac\s*si|so\s*cap)\b/;
  // dòng có nhãn (Chuyên ngành: ..., Xếp loại: ...) không phải là dòng bằng cấp, trừ dòng "Trường: ..."
  const laDongPhu = (d: Dong) => laNhan(d.ha[0]) && !NH.truong.dau.test(d.ha[0]);

  let tot: { i: number; ten: string; rank: number } | null = null;
  let boQuaDangHoc = "";
  for (let i = 0; i < ds.length; i++) {
    const chu = ds[i].cell.join(" ");
    if (laDongPhu(ds[i])) continue;
    if (!coMuc && !TU_KHOA.test(ha(chu))) continue;
    const cap = capDo(chu);
    if (!cap) continue;
    const dongSau = i + 1 < ds.length ? ds[i + 1].cell.join(" ") : "";
    if (dangHoc(chu) || (laDongNgay(dongSau) && dangHoc(dongSau))) {
      boQuaDangHoc = layTenTruong(chu) ?? chu;
      continue;
    }
    if (!tot || cap.rank > tot.rank) tot = { i, ten: cap.ten, rank: cap.rank };
  }

  let trinhDo = docNhan?.ten ?? tot?.ten;
  if (!trinhDo && hocVanNhan) trinhDo = LDPT;
  if (trinhDo) kq.trinh_do = trinhDo;
  if (boQuaDangHoc) {
    canhBao.push(`Ứng viên có vẻ đang học "${gon(boQuaDangHoc, 60)}" (chưa tốt nghiệp) nên không tính là trình độ chuyên môn — hãy kiểm tra lại.`);
  }

  // vùng chữ của mục bằng cấp đã chọn. Dòng chỉ có ngày tháng nằm TRƯỚC mục (kiểu "2013 - 2018" rồi tên trường)
  // hoặc SAU mục; xác định theo dòng đầu tiên của phần học vấn.
  let vung: Dong[] = [];
  if (tot) {
    const ngayTruoc = ds.length > 0 && laDongNgay(ds[0].cell.join(" "));
    const bd = ngayTruoc && tot.i > 0 && laDongNgay(ds[tot.i - 1].cell.join(" ")) ? tot.i - 1 : tot.i;
    let kt = tot.i;
    for (let k = tot.i + 1; k < ds.length && k <= tot.i + 5; k++) {
      const c = ds[k].cell.join(" ");
      if (!laDongPhu(ds[k]) && (capDo(c) || layTenTruong(c))) {
        if (ngayTruoc && k - 1 > tot.i && laDongNgay(ds[k - 1].cell.join(" "))) kt = k - 2; // dòng ngày ngay trước mục kế tiếp thuộc mục đó
        break;
      }
      kt = k;
    }
    vung = ds.slice(bd, Math.max(kt, tot.i) + 1);
  }
  const chuVung = vung.map((d) => d.cell.join(" "));

  if (trinhDo === LDPT) {
    const hv = hocVanNhan ?? (chuTrinhDo ? hocVanLDPT(chuTrinhDo) : null) ?? (tot ? hocVanLDPT(ds[tot.i].cell.join(" ")) : null);
    if (hv) kq.hoc_van = hv;
    return kq;
  }
  if (!trinhDo && (truongNhan || nganhNhan)) {
    canhBao.push("Có đọc được trường/chuyên ngành nhưng chưa xác định được Trình độ chuyên môn — hãy chọn trình độ để các ô này hiện ra.");
  }

  // Trường
  let truong: string | null = truongNhan ?? null;
  if (!truong) {
    for (const c of chuVung) {
      truong = layTenTruong(c);
      if (truong) break;
    }
  }
  if (truong) kq.truong = truong;

  // Chuyên ngành
  let nganh: string | null = nganhNhan ?? null;
  if (!nganh) {
    for (const c of chuVung) {
      const m = /(?:chuyen\s*nganh|nganh(?:\s*hoc)?|major|speciali[sz]ation|field\s*of\s*study)\s*[:\-]?\s*/.exec(ha(c));
      if (m) {
        nganh = catGiaTriNhan(c, m.index + m[0].length) || null;
        if (nganh) break;
      }
    }
  }
  if (nganh) kq.chuyen_nganh = nganh;

  // Năm tốt nghiệp
  let nam: string | null = namNhan ?? null;
  if (!nam) {
    for (const c of chuVung) {
      const n = namTuKhoang(c, moc);
      if (n) {
        nam = String(n);
        break;
      }
    }
  }
  if (!nam) {
    for (const c of chuVung) {
      const m = /(?:tot\s*nghiep|graduat\w*)\D{0,20}((?:19|20)\d{2})(?!\d)/.exec(ha(c));
      if (m && namHopLe(+m[1], moc)) {
        nam = m[1];
        break;
      }
    }
  }
  if (!nam && vung.length) {
    const nams = new Set<string>();
    for (const c of chuVung) for (const m of ha(c).matchAll(/(?:^|\D)((?:19|20)\d{2})(?!\d)/g)) if (namHopLe(+m[1], moc)) nams.add(m[1]);
    if (nams.size === 1) nam = [...nams][0];
  }
  if (nam) kq.nam_tot_nghiep = nam;

  // Xếp loại
  let xep: string | null = xepNhan ?? null;
  if (!xep) {
    for (const c of chuVung) {
      const m = /(?:xep\s*loai|loai|hoc\s*luc|bang|ket\s*qua|classification|honou?rs?|grade|degree)\s*[:\-]?\s*(.{0,30})/.exec(ha(c));
      if (m) {
        xep = chuanXepLoai(c.slice(m.index + m[0].length - m[1].length));
        if (xep) break;
      }
    }
  }
  if (xep) kq.xep_loai = xep;

  return kq;
}

// ---------------------------------------------------------------------------
// Kinh nghiệm, vị trí, lương
// ---------------------------------------------------------------------------

// Dòng bắt đầu bằng khoảng thời gian làm việc: "2015 – 2020: ...", "03/2021 - nay ..."
const DONG_VIEC = /^(?:(?:0?[1-9]|1[0-2])\s*[\/.-]\s*)?(?:19|20)\d{2}\s*(?:[-–—~]|den|to)\s*(?:(?:0?[1-9]|1[0-2])\s*[\/.-]\s*)?(?:(?:19|20)\d{2}|nay|hien tai|present|now)/;
function layKinhNghiem(dongs: Dong[]): string | undefined {
  const ds = dongs.filter((d) => d.muc === "kinhnghiem" && !d.laTieuDe);
  if (ds.length) {
    const dong: string[] = [];
    let tong = 0;
    for (const d of ds) {
      const s = d.cell.join(" – ").replace(/\s+/g, " ").replace(/^[-–—•*]+\s*/, "").trim();
      if (s.length < 3) continue;
      if (tong + s.length > 1200 || dong.length >= 25) {
        dong.push("…");
        break;
      }
      dong.push(s);
      tong += s.length + 1;
    }
    if (dong.length) return dong.join("\n");
  }
  // không có mục riêng: lấy câu "Kinh nghiệm: 3 năm làm kế toán" nếu có, kèm các dòng việc làm ("2015 – 2020: ...") ngay sau đó
  return timNhan(dongs, NH.kinh_nghiem, MUC_CA_NHAN, (gt, h) => {
    if (gt.length < 3) return null;
    const cac = [gon(gt, 300)];
    const tren = dongs[h.i].cell.join(" ");
    for (let k = tren.includes(gt.slice(0, 20)) ? h.i + 1 : h.i + 2; k < dongs.length && cac.length < 9; k++) {
      const d = dongs[k];
      const t = d.cell.join(" – ").replace(/\s+/g, " ").replace(/^[-–—•*]+\s*/, "").trim();
      if (d.laTieuDe || !DONG_VIEC.test(ha(t))) break;
      cac.push(gon(t, 300));
    }
    return cac.join("\n");
  });
}

const TU_CHUC_DANH =
  /\b(nhan vien|ky su|ke toan|giam doc|quan ly|truong phong|chuyen vien|cong nhan|lap trinh|developer|engineer|manager|assistant|thu ky|ban hang|thu quy|ky thuat|thu y|bac si|giao vien|tai xe|bao ve|marketing|sales|designer|accountant|specialist|supervisor|officer|executive|director|technician|veterinar\w*|chan nuoi|nong nghiep|van hanh|giam sat|tro ly|le tan|dieu duong|duoc si|tap vu|dau bep|phuc vu|thu mua|hanh chinh|nhan su|tho|kcs|qa|qc)\b/;

function layViTri(dongs: Dong[], tenIdx: number, canhBao: string[]): string | undefined {
  const lay = (gt: string) => {
    const t = gon(gt, 80);
    return t.length >= 2 && !/@/.test(t) ? t : null;
  };
  const v = timNhan(dongs, NH.vi_tri_ro, MUC_MOI_NOI, lay) ?? timNhan(dongs, NH.vi_tri, MUC_VI_TRI, lay);
  if (v) return v;
  // câu kiểu "Tôi xin ứng tuyển vị trí Kế toán tại Quý công ty"
  for (const d of dongs) {
    if (d.laTieuDe || !MUC_VI_TRI.has(d.muc)) continue;
    for (let j = 0; j < d.cell.length; j++) {
      const m = /ung\s*tuyen\s*(?:vao\s*)?vi\s*tri\s*[:\-]?\s*/.exec(d.ha[j]);
      if (m) {
        const gt = d.cell[j].slice(m.index + m[0].length);
        const kt = /\s(?:tai|o|cua|cho)\s|[.,;]|$/i.exec(ha(gt));
        const t = gon(gt.slice(0, kt ? kt.index : gt.length), 80).replace(/^[\s:–-]+|[\s:–-]+$/g, "");
        if (t.length >= 2) return t;
      }
    }
  }
  // dòng ngay dưới tên (kiểu "NGUYỄN VĂN A / Kế toán tổng hợp")
  if (tenIdx >= 0) {
    const k = dongs[tenIdx + 1];
    if (k && !k.laTieuDe && k.muc === dongs[tenIdx].muc) {
      const c = k.cell[0];
      const h = k.ha[0];
      if (c.length <= 60 && !/[\d@:]/.test(c) && c.split(/\s+/).length <= 8 && TU_CHUC_DANH.test(h) && !/\b(duong|pho|phuong|quan|huyen|tinh|thanh pho|ban|muang|khet)\b/.test(h)) {
        canhBao.push(`Vị trí ứng tuyển "${gon(c, 60)}" được lấy từ dòng nằm dưới tên ứng viên — hãy kiểm tra lại.`);
        return c;
      }
    }
  }
  return undefined;
}

function layLuong(dongs: Dong[]): string | undefined {
  const lay = (gt: string) => {
    const t = gon(gt, 60);
    return /\d|thoa\s*thuan|negotiable|tuy|theo\s*quy\s*dinh/.test(ha(t)) ? t : null;
  };
  return timNhan(dongs, NH.luong_ro, MUC_MOI_NOI, lay) ?? timNhan(dongs, NH.luong, MUC_VI_TRI, lay);
}

// ---------------------------------------------------------------------------
// Phân tích cả CV
// ---------------------------------------------------------------------------

// Địa chỉ đứng riêng một dòng, không có nhãn (thường gặp ở cột "Liên hệ" của CV 2 cột)
const CUE_DIA_CHI = /(?:^|[\s,.])(?:so\s*\d|to\s*\d|ap\s+\S|thon\s+\S|xom\s+\S|khu\s*pho|duong\s+\S|pho\s+\S|ngo\s*\d|ngach\s*\d|hem\s*\d|phuong\s+\S|xa\s+\S|quan\s+\S|huyen\s+\S|thi\s*xa|thi\s*tran|tinh\s+\S|tp\.?\s*\S|thanh\s*pho)/;
function timDiaChiKhongNhan(dongs: Dong[]): string | undefined {
  for (let i = 0; i < dongs.length; i++) {
    const d = dongs[i];
    if (d.laTieuDe || (d.muc !== "dau" && d.muc !== "canhan") || d.cell.length !== 1) continue;
    const t = d.cell[0];
    const h = d.ha[0];
    if (t.length < 12 || t.length > 160 || !t.includes(",") || /@|https?:|www\./.test(t)) continue;
    if (laNhan(h) || !CUE_DIA_CHI.test(h)) continue;
    if (/\b(?:cong\s*ty|truong|dai\s*hoc|university|co\.|ltd|jsc)\b/.test(h) || DONG_VIEC.test(h)) continue;
    let kq = t;
    const k = dongs[i + 1];
    // địa chỉ dài bị xuống dòng ở giữa: nối dòng kế tiếp nếu nó ngắn và cũng có dấu phẩy
    if (k && !k.laTieuDe && k.muc === d.muc && k.cell.length === 1 && k.cell[0].length <= 45 && k.cell[0].includes(",") && !laNhan(k.ha[0]) && !/@|\d{4,}/.test(k.cell[0])) {
      kq += " " + k.cell[0];
    }
    return gon(kq.replace(/[\s,;–-]+$/, ""), 220);
  }
  return undefined;
}

export function phanTichCV(text: string, moc: Date = new Date()): KetQuaCV {
  const dongs = chiaDong(text);
  const kq: Partial<Record<TruongCV, string>> = {};
  const canhBao: string[] = [];
  if (!dongs.length) return { truong: kq, canhBao: ["File không có chữ để đọc."] };

  // --- Họ tên ---
  let tenIdx = -1;
  let hoTen = timNhan(dongs, NH.ho_ten, MUC_CA_NHAN, (gt, h) => {
    const v = lamHoTenGiaTri(catGiaTri(gt) || gt);
    if (v) tenIdx = h.i;
    return v;
  });
  if (!hoTen) {
    // không có nhãn: lấy dòng đầu CV trông giống tên người (ưu tiên dòng bắt đầu bằng họ thông dụng)
    const ungVien: { i: number; ten: string; hoQuen: boolean; dauCV: boolean }[] = [];
    for (let i = 0; i < dongs.length && i < 40; i++) {
      const d = dongs[i];
      if (d.muc === "kinhnghiem" || d.muc === "hocvan" || d.muc === "thamchieu") break;
      if (d.laTieuDe) continue;
      const cs = d.cell.find((c) => trongGiongTen(c));
      if (cs) {
        ungVien.push({
          i,
          ten: cs,
          hoQuen: HO_PHO_BIEN.has(ha(cs.replace(/^[\s•\-–*]+/, "").split(/\s+/)[0])),
          dauCV: i < 8 && (d.muc === "dau" || d.muc === "canhan"),
        });
      }
    }
    const chon = ungVien.find((u) => u.hoQuen) ?? ungVien.find((u) => u.dauCV);
    if (chon) {
      hoTen = lamTenNguoi(chon.ten.replace(/^[\s•\-–*]+/, ""));
      tenIdx = chon.i;
    }
  }
  if (hoTen) kq.ho_ten = hoTen;

  // --- Giới tính ---
  const gt = timNhan(dongs, NH.gioi_tinh, MUC_CA_NHAN, (v) => timGioiTinhTrongChu(v));
  if (gt) kq.gioi_tinh = gt;

  // --- Ngày sinh ---
  let namSinh = 0;
  const ns = timNhan(dongs, NH.ngay_sinh, MUC_CA_NHAN, (v) => {
    const r = docNgaySinh(v, moc);
    if (r === null) return null;
    if (typeof r === "string") return r;
    namSinh = namSinh || r.nam;
    return null;
  });
  if (ns) kq.ngay_sinh = ns;
  else if (namSinh) canhBao.push(`CV chỉ ghi năm sinh (${namSinh}) nên chưa điền Ngày sinh — hãy nhập ngày đầy đủ nếu có.`);

  // --- Số điện thoại ---
  let sdt: string | undefined = timNhan(dongs, NH.sdt, MUC_CA_NHAN, (v) => timSDT(v));
  if (!sdt) {
    for (const d of dongs) {
      if (d.laTieuDe || !(d.muc === "dau" || d.muc === "canhan")) continue;
      for (let j = 0; j < d.cell.length; j++) {
        const truocDo = j > 0 ? d.ha[j - 1] : "";
        if (/(cccd|cmnd|cmt|passport|ho chieu|can cuoc|ma so thue|mst|tai khoan|stk)/.test(d.ha[j] + " " + truocDo)) continue;
        const s = timSDT(d.cell[j]);
        if (s) {
          sdt = s;
          break;
        }
      }
      if (sdt) break;
    }
  }
  if (sdt) kq.sdt = sdt;

  // --- Địa chỉ ---
  const diaChi = timNhan(dongs, NH.dia_chi, MUC_CA_NHAN, (v, h) => {
    if (/@|^https?:/.test(v)) return null;
    let t = v;
    // địa chỉ dài xuống dòng: ghép dòng kế tiếp nếu dòng này kết thúc bằng dấu phẩy
    const k = dongs[h.i + 1];
    if (/[,\-–]$/.test(t) && k && !k.laTieuDe && k.muc === dongs[h.i].muc && !laNhan(k.ha[0]) && k.cell.length === 1) t = t + " " + k.cell[0];
    t = t.replace(/[\s,;–-]+$/, "").trim();
    return t.length >= 4 ? gon(t, 220) : null;
  });
  if (diaChi) kq.dia_chi = diaChi;
  else {
    const kqDiaChi = timDiaChiKhongNhan(dongs) ?? timNhan(dongs, NH_QUE, MUC_CA_NHAN, (v) => (/@|^https?:/.test(v) || v.length < 4 ? null : gon(v.replace(/[\s,;–-]+$/, ""), 220)));
    if (kqDiaChi) kq.dia_chi = kqDiaChi;
  }

  // --- Học vấn ---
  Object.assign(kq, phanTichHocVan(dongs, moc, canhBao));

  // --- Kinh nghiệm ---
  const kn = layKinhNghiem(dongs);
  if (kn) kq.kinh_nghiem = kn;

  // --- Vị trí ứng tuyển, mức lương ---
  const vt = layViTri(dongs, tenIdx, canhBao);
  if (vt) kq.vi_tri_ung_tuyen = vt;
  const luong = layLuong(dongs);
  if (luong) kq.muc_luong_mong_doi = luong;

  return { truong: kq, canhBao };
}

// ---------------------------------------------------------------------------
// Chuẩn hóa kết quả do AI trả về (AI chỉ trả chuỗi/số; ở đây ép về đúng danh sách và định dạng của chương trình)
// ---------------------------------------------------------------------------

function chuoiAI(v: unknown, toiDa: number): string {
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  if (typeof v !== "string") return "";
  const t = v.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").trim();
  if (!t || /^(null|n\/a|none|không có|khong co|-|—)$/i.test(t)) return "";
  return t.length > toiDa ? t.slice(0, toiDa - 1).trimEnd() + "…" : t;
}

export function chuanHoaKetQuaAI(raw: unknown, moc: Date = new Date()): KetQuaCV {
  const kq: Partial<Record<TruongCV, string>> = {};
  const canhBao: string[] = [];
  if (!raw || typeof raw !== "object") return { truong: kq, canhBao: ["AI không trả về dữ liệu đọc được."] };
  const r = raw as Record<string, unknown>;

  const ten = chuoiAI(r.ho_ten, 80);
  if (ten) kq.ho_ten = lamTenNguoi(ten);

  const gt = chuoiAI(r.gioi_tinh, 20);
  const gioi = gt ? timGioiTinh(gt) : null;
  if (gioi) kq.gioi_tinh = gioi;

  const ns = chuoiAI(r.ngay_sinh, 40);
  const d = ns ? docNgaySinh(ns, moc) : null;
  if (typeof d === "string") kq.ngay_sinh = d;
  else {
    const n = Number(chuoiAI(r.nam_sinh, 6) || (typeof d === "object" && d ? String(d.nam) : "") || (/^\d{4}$/.test(ns) ? ns : ""));
    if (Number.isInteger(n) && n >= 1940 && n <= moc.getFullYear() - 14) canhBao.push(`CV chỉ ghi năm sinh (${n}) nên chưa điền Ngày sinh — hãy nhập ngày đầy đủ nếu có.`);
  }

  const dt = chuoiAI(r.sdt, 40);
  const so = dt.replace(/\D/g, "");
  if (so.length >= 8 && so.length <= 15) kq.sdt = timSDT(dt) ?? dt.replace(/[^\d+\s]/g, " ").replace(/\s+/g, " ").trim();

  const dc = chuoiAI(r.dia_chi, 220);
  if (dc) kq.dia_chi = dc;

  const td = chuoiAI(r.trinh_do, 40);
  const cap = td ? (timTrinhDo(td) ?? capDo(td)?.ten ?? null) : null;
  if (cap && TRINH_DO.includes(cap)) kq.trinh_do = cap;
  else if (td) canhBao.push(`AI đọc được trình độ "${gon(td, 40)}" nhưng không nằm trong danh sách của chương trình — hãy chọn thủ công.`);

  if (cap === LDPT) {
    const hv = chuoiAI(r.hoc_van, 20);
    const m = /(\d{1,2})\s*\/\s*12/.exec(hv);
    if (m && +m[1] >= 1 && +m[1] <= 12) kq.hoc_van = `${+m[1]}/12`;
    else if (hv) kq.hoc_van = hv;
  } else {
    const nganh = chuoiAI(r.chuyen_nganh, 120);
    if (nganh) kq.chuyen_nganh = nganh;
    const truong = chuoiAI(r.truong, 140);
    if (truong) kq.truong = truong;
    const n = Number(chuoiAI(r.nam_tot_nghiep, 6));
    if (namHopLe(n, moc)) kq.nam_tot_nghiep = String(n);
    const xl = chuoiAI(r.xep_loai, 30);
    const xep = xl ? chuanXepLoai(xl) : null;
    if (xep) kq.xep_loai = xep;
    // chưa rõ trình độ nên các ô trường/ngành đang bị ẩn trên form: vẫn giữ lại để khi chọn trình độ sẽ hiện ra
    if (!cap && (nganh || truong)) canhBao.push("Có đọc được trường/chuyên ngành nhưng chưa xác định được Trình độ chuyên môn — hãy chọn trình độ để các ô này hiện ra.");
  }

  const kn = chuoiAI(r.kinh_nghiem, 1500);
  if (kn) kq.kinh_nghiem = kn;
  const vt = chuoiAI(r.vi_tri_ung_tuyen, 100);
  if (vt) kq.vi_tri_ung_tuyen = vt;
  const luong = chuoiAI(r.muc_luong_mong_doi, 80);
  if (luong) kq.muc_luong_mong_doi = luong;

  return { truong: kq, canhBao };
}

// ---------------------------------------------------------------------------
// Ghép kết quả vào form: chỉ ghi vào ô đang trống hoặc ô do lần đọc trước điền mà người dùng chưa sửa
// ---------------------------------------------------------------------------

export type KetQuaGhep<T> = {
  form: T;
  daDien: Set<string>; // các ô đang được tô vàng (tự điền, chưa sửa)
  dien: TruongCV[]; // ô vừa được điền
  giu: TruongCV[]; // ô tìm thấy nhưng giữ nguyên vì người dùng đã tự nhập
  chuaThay: TruongCV[]; // ô quan trọng còn trống mà CV không có
};

// Các ô được coi là "cần có" khi liệt kê "chưa tìm thấy" (chỉ tính ô đang hiện trên form)
function oCanCo(form: Record<string, string>): TruongCV[] {
  const ds: TruongCV[] = ["ho_ten", "gioi_tinh", "ngay_sinh", "sdt", "dia_chi", "trinh_do"];
  const td = form.trinh_do;
  if (td === LDPT) ds.push("hoc_van");
  else if (td) ds.push("chuyen_nganh", "truong", "nam_tot_nghiep");
  ds.push("kinh_nghiem", "vi_tri_ung_tuyen", "muc_luong_mong_doi");
  return ds;
}

export function ghepKetQua<T extends Record<string, string>>(hien: T, daDienCu: ReadonlySet<string>, kq: KetQuaCV): KetQuaGhep<T> {
  const form: Record<string, string> = { ...hien };
  const daDien = new Set(daDienCu);
  const dien: TruongCV[] = [];
  const giu: TruongCV[] = [];
  for (const k of DS_TRUONG_CV) {
    const v = kq.truong[k];
    if (v === undefined || v === "") continue;
    const cu = (form[k] ?? "").trim();
    if (cu === v) continue; // người dùng đã nhập đúng giá trị này
    if (cu === "" || daDienCu.has(k)) {
      form[k] = v;
      daDien.add(k);
      dien.push(k);
    } else giu.push(k);
  }
  const chuaThay = oCanCo(form).filter((k) => (form[k] ?? "").trim() === "" && !dien.includes(k));
  return { form: form as T, daDien, dien, giu, chuaThay };
}

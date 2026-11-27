"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { homNay, khoangISO } from "@/lib/lichPV";
import { nutChinh, nutPhu } from "@/lib/ui";
import DangNhap from "./DangNhap";

// Thứ tự và tên các mục trên menu bên trái
const MUC = [
  { href: "/dashboard", ten: "Dashboard" },
  { href: "/ung-vien", ten: "Quản lý ứng viên" },
  { href: "/lich-phong-van", ten: "Lịch phỏng vấn ứng viên" },
  { href: "/de-xuat", ten: "Quản lý đề xuất tuyển dụng" },
  { href: "/ho-so-da-duyet", ten: "Hồ sơ đã duyệt" },
  { href: "/ung-vien-bi-loai", ten: "Danh sách ứng viên bị Loại" },
  { href: "/cau-hinh", ten: "Cấu hình cài đặt" },
];

const LINK_LICH = "/lich-phong-van";

// Cứ sau chừng này mili giây thì đếm lại số cuộc phỏng vấn hôm nay (5 phút)
const DEM_LAI_SAU = 5 * 60 * 1000;

// Thời gian tối đa chờ kiểm tra đăng nhập (mili giây)
const HET_GIO = 10000;

// Xóa phiên đăng nhập cũ lưu trong trình duyệt (các khóa bắt đầu bằng "sb-")
function xoaPhienCu() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith("sb-"))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* bỏ qua */
  }
}

function diaChiSupabase(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").host;
  } catch {
    return "(không đọc được)";
  }
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [dangTai, setDangTai] = useState(true);
  const [loiKetNoi, setLoiKetNoi] = useState("");
  const [vanDangNhap, setVanDangNhap] = useState(false);
  const [moMenu, setMoMenu] = useState(false);
  const [soHomNay, setSoHomNay] = useState(0); // số cuộc phỏng vấn trong hôm nay (hiện trên menu)
  const pathname = usePathname() ?? "";
  const daDangNhap = Boolean(session);

  useEffect(() => {
    // Nếu kiểm tra đăng nhập quá lâu thì báo lỗi thay vì "Đang tải" mãi mãi
    const hetGio = setTimeout(() => {
      setLoiKetNoi("Kiểm tra đăng nhập quá " + HET_GIO / 1000 + " giây mà chưa có phản hồi.");
      setDangTai(false);
    }, HET_GIO);

    supabase.auth
      .getSession()
      .then(({ data }) => {
        clearTimeout(hetGio);
        setSession(data.session);
        setLoiKetNoi("");
        setDangTai(false);
      })
      .catch((e: unknown) => {
        clearTimeout(hetGio);
        console.error("Lỗi kiểm tra đăng nhập:", e);
        setLoiKetNoi(e instanceof Error ? e.message : "Lỗi không rõ");
        setDangTai(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => {
      clearTimeout(hetGio);
      sub.subscription.unsubscribe();
    };
  }, []);

  // Đếm số cuộc phỏng vấn hôm nay để hiện huy hiệu "thông báo" trên menu.
  // Chỉ đếm (không tải dữ liệu) nên rất nhẹ; tự đếm lại khi đổi trang, khi quay lại tab và mỗi 5 phút.
  useEffect(() => {
    if (!daDangNhap) return;
    let huy = false;
    const dem = async () => {
      try {
        const k = khoangISO(homNay(), homNay());
        const { count, error } = await supabase
          .from("phong_van")
          .select("id", { count: "exact", head: true })
          .gte("ngay", k.tu)
          .lt("ngay", k.den);
        if (!huy && !error && typeof count === "number") setSoHomNay(count);
      } catch {
        /* huy hiệu chỉ là phần phụ, lỗi thì bỏ qua */
      }
    };
    dem();
    const hen = setInterval(dem, DEM_LAI_SAU);
    const khiQuayLai = () => {
      if (document.visibilityState === "visible") dem();
    };
    document.addEventListener("visibilitychange", khiQuayLai);
    return () => {
      huy = true;
      clearInterval(hen);
      document.removeEventListener("visibilitychange", khiQuayLai);
    };
  }, [daDangNhap, pathname]);

  if (dangTai) return <p className="p-6 text-gray-900">Đang tải... (đang kiểm tra đăng nhập)</p>;

  if (!session && loiKetNoi && !vanDangNhap) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 p-4 text-gray-900">
        <div className="w-full max-w-lg space-y-4 rounded-xl bg-white p-6 shadow">
          <h1 className="text-lg font-bold text-red-700">Chưa kiểm tra được đăng nhập</h1>
          <p className="text-sm">{loiKetNoi}</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-700">
            <li>Kiểm tra kết nối mạng, tắt VPN hoặc tiện ích chặn quảng cáo rồi thử lại.</li>
            <li>Đóng các tab khác đang mở trang này.</li>
            <li>Nếu vẫn lỗi, bấm “Xóa phiên đăng nhập cũ và thử lại”.</li>
          </ol>
          <p className="break-all rounded bg-gray-100 p-2 text-xs text-gray-600">
            Máy chủ dữ liệu đang cấu hình: {diaChiSupabase()}
          </p>
          <div className="flex flex-wrap gap-2">
            <button className={nutChinh} onClick={() => location.reload()}>
              Thử lại
            </button>
            <button
              className={nutPhu}
              onClick={() => {
                xoaPhienCu();
                location.reload();
              }}
            >
              Xóa phiên đăng nhập cũ và thử lại
            </button>
            <button className={nutPhu} onClick={() => setVanDangNhap(true)}>
              Vẫn mở màn hình đăng nhập
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!session) return <DangNhap />;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 lg:flex">
      {/* Thanh trên cùng (chỉ hiện trên điện thoại) */}
      <div className="sticky top-0 z-40 flex items-center justify-between bg-green-800 px-4 py-3 text-white lg:hidden">
        <button
          onClick={() => setMoMenu(!moMenu)}
          className="text-2xl leading-none"
          aria-label="Mở menu"
        >
          ☰
        </button>
        <span className="font-semibold">Quản lý tuyển dụng</span>
        {soHomNay > 0 ? (
          <Link
            href={LINK_LICH}
            onClick={() => setMoMenu(false)}
            className="rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-bold text-green-950"
            aria-label={"Hôm nay có " + soHomNay + " cuộc phỏng vấn. Bấm để xem lịch"}
          >
            PV hôm nay: {soHomNay}
          </Link>
        ) : (
          <span className="w-6" />
        )}
      </div>

      {/* Menu bên trái */}
      <aside
        className={
          (moMenu ? "block" : "hidden") +
          " bg-green-900 text-white lg:sticky lg:top-0 lg:block lg:h-screen lg:w-64 lg:shrink-0"
        }
      >
        <div className="hidden px-5 py-5 text-lg font-bold lg:block">
          Quản lý tuyển dụng
        </div>
        <nav className="space-y-1 px-3 py-2">
          {MUC.map((m) => {
            const dang = pathname === m.href || pathname.startsWith(m.href + "/");
            return (
              <Link
                key={m.href}
                href={m.href}
                onClick={() => setMoMenu(false)}
                className={
                  "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm " +
                  (dang
                    ? "bg-white font-semibold text-green-900"
                    : "hover:bg-green-800")
                }
              >
                <span>{m.ten}</span>
                {m.href === LINK_LICH && soHomNay > 0 && (
                  <span
                    className="shrink-0 rounded-full bg-amber-400 px-2 text-xs leading-5 font-bold text-green-950"
                    title={"Hôm nay có " + soHomNay + " cuộc phỏng vấn"}
                  >
                    {soHomNay}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-green-800 px-5 py-3 text-xs text-green-100">
          <p className="truncate">{session.user.email}</p>
          <button onClick={() => supabase.auth.signOut()} className="mt-2 underline">
            Đăng xuất
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 lg:p-6">{children}</main>
    </div>
  );
}

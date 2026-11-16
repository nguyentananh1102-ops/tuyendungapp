"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { nutChinh, o } from "@/lib/ui";

export default function DangNhap() {
  const [email, setEmail] = useState("");
  const [matKhau, setMatKhau] = useState("");
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);

  async function dangNhap(e: React.FormEvent) {
    e.preventDefault();
    setLoi("");
    setDang(true);
    try {
      // Không để nút "đang đăng nhập" quay mãi: tối đa 15 giây
      const kq = await Promise.race([
        supabase.auth.signInWithPassword({ email, password: matKhau }),
        new Promise<never>((_, tuChoi) =>
          setTimeout(() => tuChoi(new Error("HET_GIO")), 15000)
        ),
      ]);
      if (kq.error) {
        const m = kq.error.message;
        if (/Invalid login/i.test(m)) setLoi("Sai email hoặc mật khẩu");
        else if (/fetch|network/i.test(m))
          setLoi(
            "Không kết nối được tới máy chủ dữ liệu. Hãy kiểm tra mạng rồi thử lại. (Chi tiết: " +
              m +
              ")"
          );
        else setLoi(m);
      }
    } catch (err) {
      if (err instanceof Error && err.message === "HET_GIO") {
        setLoi("Đăng nhập quá lâu. Hãy thử lại; nếu vẫn lỗi, tải lại trang (Ctrl+F5).");
      } else {
        setLoi(err instanceof Error ? err.message : "Lỗi không rõ");
      }
    }
    setDang(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-4 text-gray-900">
      <form
        onSubmit={dangNhap}
        className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 shadow"
      >
        <h1 className="text-center text-xl font-bold">Quản lý tuyển dụng</h1>
        <input
          className={o}
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className={o}
          type="password"
          placeholder="Mật khẩu"
          value={matKhau}
          onChange={(e) => setMatKhau(e.target.value)}
          required
        />
        {loi && <p className="text-sm text-red-600">{loi}</p>}
        <button disabled={dang} className={nutChinh + " w-full"}>
          {dang ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>
      </form>
    </main>
  );
}

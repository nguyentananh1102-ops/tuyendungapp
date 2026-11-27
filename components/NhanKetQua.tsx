import { DAT_PV, XEM_XET, laBiLoai } from "@/lib/kieu";

// Nhãn nhỏ hiển thị kết quả một lần phỏng vấn: màu theo ý nghĩa (đạt / bị loại / xem xét / chưa có kết quả).
// canNhap: lần phỏng vấn đã qua giờ mà chưa có kết quả -> nhãn màu vàng "Cần nhập kết quả" để dễ thấy.
export default function NhanKetQua({
  kq,
  canNhap = false,
}: {
  kq: string | null | undefined;
  canNhap?: boolean;
}) {
  const chu = (kq ?? "").trim();
  const mau = !chu
    ? canNhap
      ? "bg-amber-100 text-amber-800"
      : "bg-gray-100 text-gray-700"
    : chu === DAT_PV
      ? "bg-green-100 text-green-800"
      : laBiLoai(chu)
        ? "bg-red-100 text-red-800"
        : chu === XEM_XET
          ? "bg-amber-100 text-amber-800"
          : "bg-blue-100 text-blue-800";
  return (
    <span
      className={"inline-block rounded-full px-2 text-[11px] leading-5 font-semibold align-middle " + mau}
    >
      {chu || (canNhap ? "Cần nhập kết quả" : "Chưa có kết quả")}
    </span>
  );
}

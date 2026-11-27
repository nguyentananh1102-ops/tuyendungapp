// Các đường link trong ô CV: hiện thành chữ "Xem CV" bấm được (chỉ nhận http/https).
// Dùng chung cho mục Quản lý ứng viên và mục Lịch phỏng vấn ứng viên.
export default function LinkCV({ cv }: { cv: string | null }) {
  const s = (cv ?? "").trim();
  if (!s) return null;
  const links = s.match(/https?:\/\/[^\s,;"'<>]+/g) ?? [];
  if (links.length === 0) return <p>CV: {s}</p>;
  return (
    <p>
      CV:{" "}
      {links.map((l, i) => (
        <a
          key={i}
          href={l}
          target="_blank"
          rel="noopener noreferrer"
          className="mr-2 text-green-700 underline"
        >
          {links.length > 1 ? "Xem CV " + (i + 1) : "Xem CV"}
        </a>
      ))}
    </p>
  );
}

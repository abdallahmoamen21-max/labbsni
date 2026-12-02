import Link from "next/link";

export default function NotFound() {
  return (
    <div className="notfound">
      <p className="code">404</p>
      <h1>الصفحة اللي بتدور عليها مش موجودة</h1>
      <p style={{ color: "var(--muted)" }}>ممكن تكون اتنقلت أو اللينك غلط — ارجع للرئيسية وكمّل تسوق</p>
      <Link href="/" className="btn-primary" style={{ display: "inline-block", marginTop: 14 }}>
        ارجع للرئيسية
      </Link>
    </div>
  );
}

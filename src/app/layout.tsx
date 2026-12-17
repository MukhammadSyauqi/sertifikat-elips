import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Elips Academy — Generator Sertifikat & Transkrip Otomatis",
  description:
    "Website pembuatan sertifikat dan transkrip nilai otomatis 2 sisi (300 DPI) dari file Excel multi-worksheet.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

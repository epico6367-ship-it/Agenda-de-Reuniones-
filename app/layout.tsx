import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Billease | Agenda de reuniones",
  description: "Encuentra el momento ideal para reunirte con Billease.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}

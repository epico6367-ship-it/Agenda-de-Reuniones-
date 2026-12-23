import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Agenda | Reuniones",
  description: "Organiza y administra tus reuniones.",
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

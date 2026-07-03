import type { Metadata } from "next";
import "./globals.css";
import Sidebar from "@/components/Sidebar";

export const metadata: Metadata = {
  title: "Gestão Executiva - Check Financeiro",
  description: "Controle e conferência de faturas de cartão de crédito",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex">
        <Sidebar />
        <main className="flex-1 min-h-screen">
          <div className="max-w-7xl mx-auto px-6 py-6">{children}</div>
        </main>
      </body>
    </html>
  );
}

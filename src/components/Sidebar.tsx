"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/pessoas", label: "Pessoas" },
  { href: "/cartoes", label: "Cartões" },
  { href: "/categorias", label: "Categorias" },
  { href: "/lancamentos", label: "Lançamentos" },
  { href: "/importar-print", label: "Importar Print" },
  { href: "/conferencia", label: "Conferência" },
  { href: "/relatorios", label: "Relatórios" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-60 shrink-0 border-r border-gray-200 bg-white min-h-screen flex flex-col">
      <div className="px-5 py-5 border-b border-gray-200">
        <p className="text-lg font-semibold text-gray-900">Gestão Executiva</p>
        <p className="text-xs text-gray-500">Check Financeiro</p>
      </div>
      <nav className="flex-1 py-3">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname?.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`block px-5 py-2.5 text-sm font-medium border-l-2 transition-colors ${
                active
                  ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                  : "border-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

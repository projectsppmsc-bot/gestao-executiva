import { LancamentoComRelacoes } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { statusInfo } from "@/lib/types";

const HEADERS = [
  "Data",
  "Pessoa",
  "Cartão",
  "Final do cartão",
  "Descrição",
  "Categoria",
  "Valor",
  "Status",
  "Parcela",
  "Observação",
  "Origem",
];

function escapeCsvField(value: string): string {
  if (value.includes(";") || value.includes("\n") || value.includes('"')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function lancamentosToCsv(lancamentos: LancamentoComRelacoes[]): string {
  const linhas = lancamentos.map((l) => {
    const parcela =
      l.parcela_atual && l.total_parcelas ? `${l.parcela_atual}/${l.total_parcelas}` : "";
    const campos = [
      formatDate(l.data_compra),
      l.pessoa?.nome ?? "",
      l.cartao?.nome ?? "",
      l.cartao?.final_cartao ?? "",
      l.descricao,
      l.categoria?.nome ?? "",
      l.valor.toFixed(2).replace(".", ","),
      statusInfo(l.status).label,
      parcela,
      l.observacao ?? "",
      l.origem,
    ];
    return campos.map((c) => escapeCsvField(String(c))).join(";");
  });

  return [HEADERS.join(";"), ...linhas].join("\n");
}

export function downloadCsv(filename: string, content: string) {
  const blob = new Blob(["﻿" + content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

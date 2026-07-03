export interface ParsedLancamento {
  data_compra: string;
  descricao: string;
  valor: number;
  parcela_atual: number | null;
  total_parcelas: number | null;
  raw: string;
}

const DATE_RE = /(\d{2})\/(\d{2})(?:\/(\d{2,4}))?/;
const VALUE_RE = /(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})\s*-?\s*$/;
const INSTALLMENT_RE = /\b(?:parc(?:ela)?\.?\s*)?(\d{1,2})\s*[\/de]{1,2}\s*(\d{1,2})\b/i;
const IGNORE_LINE_RE = /(saldo\s*anterior|limite\s*(dispon|total)|pagamento\s*efetuado|total\s*(da\s*)?fatura|encargos|vencimento\s*d[ao]\s*fatura)/i;

function parseValor(raw: string): number {
  const normalized = raw.replace(/\./g, "").replace(",", ".");
  return Number.parseFloat(normalized);
}

function expandYear(year: string | undefined, referenceYear: number): number {
  if (!year) return referenceYear;
  if (year.length === 4) return Number.parseInt(year, 10);
  return 2000 + Number.parseInt(year, 10);
}

export function parseOcrText(text: string, anoReferencia: number): ParsedLancamento[] {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 3);

  const results: ParsedLancamento[] = [];

  for (const line of lines) {
    if (IGNORE_LINE_RE.test(line)) continue;

    const dateMatch = line.match(DATE_RE);
    const valueMatch = line.match(VALUE_RE);
    if (!dateMatch || !valueMatch) continue;

    const day = dateMatch[1];
    const month = dateMatch[2];
    const year = expandYear(dateMatch[3], anoReferencia);
    if (Number(month) > 12 || Number(day) > 31) continue;

    const dataCompra = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    const valor = parseValor(valueMatch[1]);
    if (Number.isNaN(valor)) continue;

    let middle = line
      .slice((dateMatch.index ?? 0) + dateMatch[0].length, valueMatch.index ?? line.length)
      .trim();

    let parcelaAtual: number | null = null;
    let totalParcelas: number | null = null;
    const installmentMatch = middle.match(INSTALLMENT_RE);
    if (installmentMatch) {
      const a = Number.parseInt(installmentMatch[1], 10);
      const b = Number.parseInt(installmentMatch[2], 10);
      if (a > 0 && b > 0 && a <= b && b <= 60) {
        parcelaAtual = a;
        totalParcelas = b;
        middle = middle.replace(installmentMatch[0], "").trim();
      }
    }

    middle = middle.replace(/[-–—]+$/, "").replace(/\s{2,}/g, " ").trim();

    results.push({
      data_compra: dataCompra,
      descricao: middle || "(descrição não identificada)",
      valor,
      parcela_atual: parcelaAtual,
      total_parcelas: totalParcelas,
      raw: line,
    });
  }

  return results;
}

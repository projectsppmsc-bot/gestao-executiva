export type TipoPessoa = "chefe" | "familiar" | "empresa" | "outro";

export type StatusLancamento =
  | "pendente"
  | "conferido"
  | "reembolso"
  | "pessoal"
  | "empresa"
  | "parcelado"
  | "ignorar";

export type OrigemLancamento = "manual" | "print" | "importacao";

export interface Pessoa {
  id: string;
  nome: string;
  tipo: TipoPessoa;
  observacoes: string | null;
  ativo: boolean;
  created_at: string;
}

export interface Cartao {
  id: string;
  nome: string;
  banco: string;
  final_cartao: string;
  pessoa_id: string | null;
  dia_fechamento: number;
  dia_vencimento: number;
  ativo: boolean;
  created_at: string;
}

export interface Categoria {
  id: string;
  nome: string;
  ativo: boolean;
  created_at: string;
}

export interface Lancamento {
  id: string;
  data_compra: string;
  descricao: string;
  valor: number;
  pessoa_id: string | null;
  cartao_id: string | null;
  categoria_id: string | null;
  status: StatusLancamento;
  parcela_atual: number | null;
  total_parcelas: number | null;
  observacao: string | null;
  origem: OrigemLancamento;
  print_url: string | null;
  created_at: string;
}

export interface LancamentoComRelacoes extends Lancamento {
  pessoa?: Pessoa | null;
  cartao?: Cartao | null;
  categoria?: Categoria | null;
}

export interface ImportacaoPrint {
  id: string;
  arquivo_url: string | null;
  texto_ocr: string | null;
  status: string;
  created_at: string;
}

export const TIPOS_PESSOA: { value: TipoPessoa; label: string }[] = [
  { value: "chefe", label: "Chefe" },
  { value: "familiar", label: "Familiar" },
  { value: "empresa", label: "Empresa" },
  { value: "outro", label: "Outro" },
];

export const STATUS_LANCAMENTO: { value: StatusLancamento; label: string; color: string }[] = [
  { value: "pendente", label: "Pendente", color: "bg-amber-100 text-amber-800" },
  { value: "conferido", label: "Conferido", color: "bg-emerald-100 text-emerald-800" },
  { value: "reembolso", label: "Reembolso", color: "bg-sky-100 text-sky-800" },
  { value: "pessoal", label: "Pessoal", color: "bg-violet-100 text-violet-800" },
  { value: "empresa", label: "Empresa", color: "bg-indigo-100 text-indigo-800" },
  { value: "parcelado", label: "Parcelado", color: "bg-orange-100 text-orange-800" },
  { value: "ignorar", label: "Ignorar", color: "bg-gray-100 text-gray-500" },
];

export const ORIGENS_LANCAMENTO: { value: OrigemLancamento; label: string }[] = [
  { value: "manual", label: "Manual" },
  { value: "print", label: "Print (OCR)" },
  { value: "importacao", label: "Importação" },
];

export const CATEGORIAS_INICIAIS = [
  "Alimentação",
  "Mercado",
  "Farmácia",
  "Carro",
  "Combustível",
  "Viagem",
  "Casa",
  "Escola/Filhos",
  "Empréstimo",
  "Reembolso",
  "Assinaturas",
  "Saúde",
  "Presente",
  "Empresa",
  "Outros",
];

export function statusInfo(status: StatusLancamento) {
  return STATUS_LANCAMENTO.find((s) => s.value === status) ?? STATUS_LANCAMENTO[0];
}

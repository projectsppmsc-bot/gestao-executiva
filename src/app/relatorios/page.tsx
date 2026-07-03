"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Cartao, LancamentoComRelacoes, Pessoa } from "@/lib/types";
import { currentMonthRef, formatCurrency, formatDate, monthLabel } from "@/lib/format";
import { downloadCsv, lancamentosToCsv } from "@/lib/csv";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import StatusBadge from "@/components/StatusBadge";

interface Grupo {
  chave: string;
  nome: string;
  total: number;
}

function agrupar(
  lista: LancamentoComRelacoes[],
  getId: (l: LancamentoComRelacoes) => string | null,
  getNome: (l: LancamentoComRelacoes) => string
): Grupo[] {
  const mapa = new Map<string, Grupo>();
  for (const l of lista) {
    const id = getId(l) ?? "sem";
    const nome = getId(l) ? getNome(l) : "Sem vínculo";
    const atual = mapa.get(id) ?? { chave: id, nome, total: 0 };
    atual.total += l.valor;
    mapa.set(id, atual);
  }
  return Array.from(mapa.values()).sort((a, b) => b.total - a.total);
}

function ListaLancamentos({ titulo, lista }: { titulo: string; lista: LancamentoComRelacoes[] }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <p className="text-sm font-medium text-gray-700">{titulo}</p>
        <span className="text-xs text-gray-400">{lista.length} lançamento(s)</span>
      </div>
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
          <tr>
            <th className="text-left px-4 py-2">Data</th>
            <th className="text-left px-4 py-2">Descrição</th>
            <th className="text-left px-4 py-2">Pessoa</th>
            <th className="text-right px-4 py-2">Valor</th>
            <th className="text-left px-4 py-2">Status</th>
          </tr>
        </thead>
        <tbody>
          {lista.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-4 text-center text-gray-400">Nenhum lançamento</td>
            </tr>
          )}
          {lista.map((l) => (
            <tr key={l.id} className="border-t border-gray-100">
              <td className="px-4 py-2 whitespace-nowrap">{formatDate(l.data_compra)}</td>
              <td className="px-4 py-2 text-gray-900">{l.descricao}</td>
              <td className="px-4 py-2 text-gray-600">{l.pessoa?.nome ?? "-"}</td>
              <td className="px-4 py-2 text-right font-medium">{formatCurrency(l.valor)}</td>
              <td className="px-4 py-2"><StatusBadge status={l.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function RelatoriosPage() {
  const [lancamentos, setLancamentos] = useState<LancamentoComRelacoes[]>([]);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filtroMes, setFiltroMes] = useState(currentMonthRef());
  const [filtroPessoa, setFiltroPessoa] = useState("");
  const [filtroCartao, setFiltroCartao] = useState("");

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [lancRes, pessoasRes, cartoesRes] = await Promise.all([
          supabase
            .from("lancamentos")
            .select("*, pessoa:pessoas(*), cartao:cartoes(*), categoria:categorias(*)")
            .order("data_compra", { ascending: false }),
          supabase.from("pessoas").select("*").order("nome"),
          supabase.from("cartoes").select("*").order("nome"),
        ]);
        if (lancRes.error) setError(lancRes.error.message);
        else setLancamentos(lancRes.data as LancamentoComRelacoes[]);
        if (pessoasRes.data) setPessoas(pessoasRes.data as Pessoa[]);
        if (cartoesRes.data) setCartoes(cartoesRes.data as Cartao[]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível conectar ao Supabase.");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const filtrados = useMemo(() => {
    return lancamentos.filter((l) => {
      if (filtroMes && !l.data_compra.startsWith(filtroMes)) return false;
      if (filtroPessoa && l.pessoa_id !== filtroPessoa) return false;
      if (filtroCartao && l.cartao_id !== filtroCartao) return false;
      return true;
    });
  }, [lancamentos, filtroMes, filtroPessoa, filtroCartao]);

  const totalGeral = filtrados.reduce((s, l) => s + l.valor, 0);
  const porPessoa = useMemo(
    () => agrupar(filtrados, (l) => l.pessoa_id, (l) => l.pessoa?.nome ?? "-"),
    [filtrados]
  );
  const porCartao = useMemo(
    () => agrupar(filtrados, (l) => l.cartao_id, (l) => l.cartao?.nome ?? "-"),
    [filtrados]
  );
  const porCategoria = useMemo(
    () => agrupar(filtrados, (l) => l.categoria_id, (l) => l.categoria?.nome ?? "-"),
    [filtrados]
  );

  const reembolsos = filtrados.filter((l) => l.status === "reembolso");
  const emprestimos = filtrados.filter((l) => l.categoria?.nome === "Empréstimo");
  const parcelados = filtrados.filter((l) => l.status === "parcelado");
  const pendencias = filtrados.filter((l) => l.status === "pendente");

  function exportarCsv() {
    const csv = lancamentosToCsv(filtrados);
    const nomeArquivo = `lancamentos_${filtroMes || "todos"}.csv`;
    downloadCsv(nomeArquivo, csv);
  }

  return (
    <div>
      <PageHeader
        title="Relatórios"
        subtitle={filtroMes ? `Referência: ${monthLabel(filtroMes)}` : "Todos os períodos"}
        action={
          <button
            onClick={exportarCsv}
            disabled={filtrados.length === 0}
            className="bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-md hover:bg-indigo-700 disabled:opacity-50"
          >
            Exportar CSV
          </button>
        }
      />

      {error && <div className="mb-4 bg-red-50 text-red-700 text-sm px-4 py-2 rounded-md">{error}</div>}

      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 flex flex-wrap gap-3">
        <input
          type="month"
          className="border border-gray-300 rounded-md px-3 py-2 text-sm"
          value={filtroMes}
          onChange={(e) => setFiltroMes(e.target.value)}
        />
        <select className="border border-gray-300 rounded-md px-3 py-2 text-sm" value={filtroPessoa} onChange={(e) => setFiltroPessoa(e.target.value)}>
          <option value="">Todas as pessoas</option>
          {pessoas.map((p) => (
            <option key={p.id} value={p.id}>{p.nome}</option>
          ))}
        </select>
        <select className="border border-gray-300 rounded-md px-3 py-2 text-sm" value={filtroCartao} onChange={(e) => setFiltroCartao(e.target.value)}>
          <option value="">Todos os cartões</option>
          {cartoes.map((c) => (
            <option key={c.id} value={c.id}>{c.nome}</option>
          ))}
        </select>
        <button
          onClick={() => setFiltroMes("")}
          className="text-xs font-medium text-gray-500 hover:text-gray-700 self-center"
        >
          Limpar período
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-gray-400">Carregando...</p>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <StatCard label="Total geral do período" value={formatCurrency(totalGeral)} hint={`${filtrados.length} lançamento(s)`} />
            <StatCard label="Reembolsos" value={formatCurrency(reembolsos.reduce((s, l) => s + l.valor, 0))} tone="info" />
            <StatCard label="Empréstimos" value={formatCurrency(emprestimos.reduce((s, l) => s + l.valor, 0))} tone="warning" />
            <StatCard label="Parcelados" value={formatCurrency(parcelados.reduce((s, l) => s + l.valor, 0))} tone="success" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Total por pessoa</p>
              <div className="space-y-1">
                {porPessoa.map((g) => (
                  <div key={g.chave} className="flex justify-between text-sm">
                    <span className="text-gray-600">{g.nome}</span>
                    <span className="font-medium text-gray-900">{formatCurrency(g.total)}</span>
                  </div>
                ))}
                {porPessoa.length === 0 && <p className="text-sm text-gray-400">Sem dados</p>}
              </div>
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Total por cartão</p>
              <div className="space-y-1">
                {porCartao.map((g) => (
                  <div key={g.chave} className="flex justify-between text-sm">
                    <span className="text-gray-600">{g.nome}</span>
                    <span className="font-medium text-gray-900">{formatCurrency(g.total)}</span>
                  </div>
                ))}
                {porCartao.length === 0 && <p className="text-sm text-gray-400">Sem dados</p>}
              </div>
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Total por categoria</p>
              <div className="space-y-1">
                {porCategoria.map((g) => (
                  <div key={g.chave} className="flex justify-between text-sm">
                    <span className="text-gray-600">{g.nome}</span>
                    <span className="font-medium text-gray-900">{formatCurrency(g.total)}</span>
                  </div>
                ))}
                {porCategoria.length === 0 && <p className="text-sm text-gray-400">Sem dados</p>}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <ListaLancamentos titulo="Reembolsos" lista={reembolsos} />
            <ListaLancamentos titulo="Empréstimos" lista={emprestimos} />
            <ListaLancamentos titulo="Parcelados" lista={parcelados} />
            <ListaLancamentos titulo="Pendências" lista={pendencias} />
          </div>
        </>
      )}
    </div>
  );
}

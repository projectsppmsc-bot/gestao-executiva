"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import {
  Cartao,
  Categoria,
  LancamentoComRelacoes,
  Pessoa,
  STATUS_LANCAMENTO,
} from "@/lib/types";
import { currentMonthRef, formatCurrency, formatDate, monthLabel } from "@/lib/format";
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

function BarraGrupo({ grupos }: { grupos: Grupo[] }) {
  const max = Math.max(...grupos.map((g) => g.total), 1);
  if (grupos.length === 0) {
    return <p className="text-sm text-gray-400">Sem dados no período</p>;
  }
  return (
    <div className="space-y-2">
      {grupos.slice(0, 8).map((g) => (
        <div key={g.chave}>
          <div className="flex justify-between text-xs text-gray-600 mb-0.5">
            <span>{g.nome}</span>
            <span className="font-medium text-gray-900">{formatCurrency(g.total)}</span>
          </div>
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-500 rounded-full"
              style={{ width: `${(g.total / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const [lancamentos, setLancamentos] = useState<LancamentoComRelacoes[]>([]);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filtroMes, setFiltroMes] = useState(currentMonthRef());
  const [filtroPessoa, setFiltroPessoa] = useState("");
  const [filtroCartao, setFiltroCartao] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("");

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [lancRes, pessoasRes, cartoesRes, categoriasRes] = await Promise.all([
          supabase
            .from("lancamentos")
            .select("*, pessoa:pessoas(*), cartao:cartoes(*), categoria:categorias(*)")
            .order("data_compra", { ascending: false }),
          supabase.from("pessoas").select("*").order("nome"),
          supabase.from("cartoes").select("*").order("nome"),
          supabase.from("categorias").select("*").order("nome"),
        ]);
        if (lancRes.error) setError(lancRes.error.message);
        else setLancamentos(lancRes.data as LancamentoComRelacoes[]);
        if (pessoasRes.data) setPessoas(pessoasRes.data as Pessoa[]);
        if (cartoesRes.data) setCartoes(cartoesRes.data as Cartao[]);
        if (categoriasRes.data) setCategorias(categoriasRes.data as Categoria[]);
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
      if (filtroCategoria && l.categoria_id !== filtroCategoria) return false;
      if (filtroStatus && l.status !== filtroStatus) return false;
      return true;
    });
  }, [lancamentos, filtroMes, filtroPessoa, filtroCartao, filtroCategoria, filtroStatus]);

  const totalPeriodo = filtrados.reduce((sum, l) => sum + l.valor, 0);
  const totalPendente = filtrados.filter((l) => l.status === "pendente").reduce((s, l) => s + l.valor, 0);
  const totalReembolso = filtrados.filter((l) => l.status === "reembolso").reduce((s, l) => s + l.valor, 0);
  const totalParcelado = filtrados.filter((l) => l.status === "parcelado").reduce((s, l) => s + l.valor, 0);

  const porCartao = useMemo(
    () => agrupar(filtrados, (l) => l.cartao_id, (l) => l.cartao?.nome ?? "-"),
    [filtrados]
  );
  const porPessoa = useMemo(
    () => agrupar(filtrados, (l) => l.pessoa_id, (l) => l.pessoa?.nome ?? "-"),
    [filtrados]
  );
  const porCategoria = useMemo(
    () => agrupar(filtrados, (l) => l.categoria_id, (l) => l.categoria?.nome ?? "-"),
    [filtrados]
  );

  const recentes = filtrados.slice(0, 8);

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={filtroMes ? `Referência: ${monthLabel(filtroMes)}` : "Todos os períodos"}
        action={
          <Link
            href="/importar-print"
            className="bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-md hover:bg-indigo-700"
          >
            Importar Print
          </Link>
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
        <select className="border border-gray-300 rounded-md px-3 py-2 text-sm" value={filtroCategoria} onChange={(e) => setFiltroCategoria(e.target.value)}>
          <option value="">Todas as categorias</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>{c.nome}</option>
          ))}
        </select>
        <select className="border border-gray-300 rounded-md px-3 py-2 text-sm" value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)}>
          <option value="">Todos os status</option>
          {STATUS_LANCAMENTO.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-gray-400">Carregando...</p>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <StatCard label="Total do período" value={formatCurrency(totalPeriodo)} hint={`${filtrados.length} lançamento(s)`} />
            <StatCard label="Pendente de conferência" value={formatCurrency(totalPendente)} tone="warning" />
            <StatCard label="Reembolso" value={formatCurrency(totalReembolso)} tone="info" />
            <StatCard label="Parcelado" value={formatCurrency(totalParcelado)} tone="success" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Total por cartão</p>
              <BarraGrupo grupos={porCartao} />
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Total por pessoa</p>
              <BarraGrupo grupos={porPessoa} />
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Total por categoria</p>
              <BarraGrupo grupos={porCategoria} />
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <p className="text-sm font-medium text-gray-700">Lançamentos recentes</p>
              <Link href="/lancamentos" className="text-xs font-medium text-indigo-600 hover:underline">
                Ver todos
              </Link>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                <tr>
                  <th className="text-left px-4 py-2">Data</th>
                  <th className="text-left px-4 py-2">Descrição</th>
                  <th className="text-left px-4 py-2">Pessoa</th>
                  <th className="text-left px-4 py-2">Cartão</th>
                  <th className="text-right px-4 py-2">Valor</th>
                  <th className="text-left px-4 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentes.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-gray-400">
                      Nenhum lançamento no período
                    </td>
                  </tr>
                )}
                {recentes.map((l) => (
                  <tr key={l.id} className="border-t border-gray-100">
                    <td className="px-4 py-2 whitespace-nowrap">{formatDate(l.data_compra)}</td>
                    <td className="px-4 py-2 text-gray-900">{l.descricao}</td>
                    <td className="px-4 py-2 text-gray-600">{l.pessoa?.nome ?? "-"}</td>
                    <td className="px-4 py-2 text-gray-600">{l.cartao?.nome ?? "-"}</td>
                    <td className="px-4 py-2 text-right font-medium">{formatCurrency(l.valor)}</td>
                    <td className="px-4 py-2"><StatusBadge status={l.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

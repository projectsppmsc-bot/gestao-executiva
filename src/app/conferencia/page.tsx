"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Cartao, Categoria, LancamentoComRelacoes, Pessoa } from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import PageHeader from "@/components/PageHeader";

export default function ConferenciaPage() {
  const [lancamentos, setLancamentos] = useState<LancamentoComRelacoes[]>([]);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [filtroMes, setFiltroMes] = useState("");
  const [filtroPessoa, setFiltroPessoa] = useState("");
  const [filtroCartao, setFiltroCartao] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");

  async function loadData() {
    setLoading(true);
    try {
      const [lancRes, pessoasRes, cartoesRes, categoriasRes] = await Promise.all([
        supabase
          .from("lancamentos")
          .select("*, pessoa:pessoas(*), cartao:cartoes(*), categoria:categorias(*)")
          .eq("status", "pendente")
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

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount, function is reused after inline edits
    loadData();
  }, []);

  const filtrados = useMemo(() => {
    return lancamentos.filter((l) => {
      if (filtroMes && !l.data_compra.startsWith(filtroMes)) return false;
      if (filtroPessoa && l.pessoa_id !== filtroPessoa) return false;
      if (filtroCartao && l.cartao_id !== filtroCartao) return false;
      if (filtroCategoria && l.categoria_id !== filtroCategoria) return false;
      return true;
    });
  }, [lancamentos, filtroMes, filtroPessoa, filtroCartao, filtroCategoria]);

  async function updateField(id: string, field: string, value: string | null) {
    setSavingId(id);
    setLancamentos((prev) =>
      prev.map((l) => (l.id === id ? { ...l, [field]: value } as LancamentoComRelacoes : l))
    );
    const { error } = await supabase.from("lancamentos").update({ [field]: value }).eq("id", id);
    if (error) setError(error.message);
    setSavingId(null);
  }

  async function marcarConferido(id: string) {
    setSavingId(id);
    const { error } = await supabase.from("lancamentos").update({ status: "conferido" }).eq("id", id);
    setSavingId(null);
    if (error) {
      setError(error.message);
      return;
    }
    setLancamentos((prev) => prev.filter((l) => l.id !== id));
  }

  const totalPendente = filtrados.reduce((sum, l) => sum + l.valor, 0);

  return (
    <div>
      <PageHeader
        title="Conferência"
        subtitle={`${filtrados.length} lançamento(s) pendente(s) · ${formatCurrency(totalPendente)}`}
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
      </div>

      <div className="bg-white border border-gray-200 rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
            <tr>
              <th className="text-left px-2 py-2">Data</th>
              <th className="text-left px-2 py-2">Descrição</th>
              <th className="text-right px-2 py-2">Valor</th>
              <th className="text-left px-2 py-2">Pessoa</th>
              <th className="text-left px-2 py-2">Cartão</th>
              <th className="text-left px-2 py-2">Categoria</th>
              <th className="text-left px-2 py-2">Origem</th>
              <th className="text-right px-2 py-2">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-gray-400">Carregando...</td>
              </tr>
            )}
            {!loading && filtrados.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-gray-400">Nenhum lançamento pendente 🎉</td>
              </tr>
            )}
            {filtrados.map((l) => {
              const semCategoria = !l.categoria_id;
              const dePrint = l.origem === "print";
              return (
                <tr
                  key={l.id}
                  className={`border-t border-gray-100 ${semCategoria ? "bg-red-50/60" : ""} ${
                    dePrint ? "border-l-4 border-l-sky-400" : ""
                  }`}
                >
                  <td className="px-2 py-1">
                    <input
                      type="date"
                      className="border border-gray-300 rounded px-1 py-1 text-xs w-32"
                      value={l.data_compra}
                      onChange={(e) => updateField(l.id, "data_compra", e.target.value)}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <input
                      className="border border-gray-300 rounded px-1 py-1 text-xs w-48"
                      value={l.descricao}
                      onChange={(e) => updateField(l.id, "descricao", e.target.value)}
                    />
                  </td>
                  <td className="px-2 py-1 text-right font-medium whitespace-nowrap">
                    {formatCurrency(l.valor)}
                  </td>
                  <td className="px-2 py-1">
                    <select
                      className="border border-gray-300 rounded px-1 py-1 text-xs w-28"
                      value={l.pessoa_id ?? ""}
                      onChange={(e) => updateField(l.id, "pessoa_id", e.target.value || null)}
                    >
                      <option value="">-</option>
                      {pessoas.map((p) => (
                        <option key={p.id} value={p.id}>{p.nome}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-1">
                    <select
                      className="border border-gray-300 rounded px-1 py-1 text-xs w-28"
                      value={l.cartao_id ?? ""}
                      onChange={(e) => updateField(l.id, "cartao_id", e.target.value || null)}
                    >
                      <option value="">-</option>
                      {cartoes.map((c) => (
                        <option key={c.id} value={c.id}>{c.nome}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-1">
                    <select
                      className={`border rounded px-1 py-1 text-xs w-32 ${
                        semCategoria ? "border-red-300 text-red-700" : "border-gray-300"
                      }`}
                      value={l.categoria_id ?? ""}
                      onChange={(e) => updateField(l.id, "categoria_id", e.target.value || null)}
                    >
                      <option value="">Sem categoria</option>
                      {categorias.map((c) => (
                        <option key={c.id} value={c.id}>{c.nome}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-1">
                    {dePrint ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-sky-100 text-sky-800">
                        Print
                      </span>
                    ) : (
                      <span className="text-xs text-gray-500 capitalize">{l.origem}</span>
                    )}
                  </td>
                  <td className="px-2 py-1 text-right whitespace-nowrap">
                    <button
                      onClick={() => marcarConferido(l.id)}
                      disabled={savingId === l.id}
                      className="text-xs font-medium text-emerald-600 hover:underline disabled:opacity-50"
                    >
                      Marcar como conferido
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  Cartao,
  Categoria,
  LancamentoComRelacoes,
  Pessoa,
  STATUS_LANCAMENTO,
  StatusLancamento,
} from "@/lib/types";
import { formatCurrency, formatDate, todayIso } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";

const EMPTY_FORM = {
  id: "",
  data_compra: todayIso(),
  descricao: "",
  valor: "",
  pessoa_id: "",
  cartao_id: "",
  categoria_id: "",
  status: "pendente" as StatusLancamento,
  parcela_atual: "",
  total_parcelas: "",
  observacao: "",
};

export default function LancamentosPage() {
  const [lancamentos, setLancamentos] = useState<LancamentoComRelacoes[]>([]);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [filtroMes, setFiltroMes] = useState("");
  const [filtroPessoa, setFiltroPessoa] = useState("");
  const [filtroCartao, setFiltroCartao] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("");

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

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount, function is reused after create/edit/delete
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

  function startCreate() {
    setForm(EMPTY_FORM);
    setShowForm(true);
  }

  function startEdit(l: LancamentoComRelacoes) {
    setForm({
      id: l.id,
      data_compra: l.data_compra,
      descricao: l.descricao,
      valor: String(l.valor),
      pessoa_id: l.pessoa_id ?? "",
      cartao_id: l.cartao_id ?? "",
      categoria_id: l.categoria_id ?? "",
      status: l.status,
      parcela_atual: l.parcela_atual ? String(l.parcela_atual) : "",
      total_parcelas: l.total_parcelas ? String(l.total_parcelas) : "",
      observacao: l.observacao ?? "",
    });
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.descricao.trim() || !form.valor) return;
    setSaving(true);

    const payload = {
      data_compra: form.data_compra,
      descricao: form.descricao.trim(),
      valor: Number(form.valor.replace(",", ".")),
      pessoa_id: form.pessoa_id || null,
      cartao_id: form.cartao_id || null,
      categoria_id: form.categoria_id || null,
      status: form.status,
      parcela_atual: form.parcela_atual ? Number(form.parcela_atual) : null,
      total_parcelas: form.total_parcelas ? Number(form.total_parcelas) : null,
      observacao: form.observacao.trim() || null,
    };

    const { error } = form.id
      ? await supabase.from("lancamentos").update(payload).eq("id", form.id)
      : await supabase.from("lancamentos").insert({ ...payload, origem: "manual" });

    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setShowForm(false);
    setForm(EMPTY_FORM);
    loadData();
  }

  async function handleDelete(id: string) {
    if (!confirm("Excluir este lançamento?")) return;
    const { error } = await supabase.from("lancamentos").delete().eq("id", id);
    if (error) setError(error.message);
    else loadData();
  }

  async function marcarConferido(id: string) {
    const { error } = await supabase.from("lancamentos").update({ status: "conferido" }).eq("id", id);
    if (error) setError(error.message);
    else loadData();
  }

  return (
    <div>
      <PageHeader
        title="Lançamentos"
        subtitle="Todos os gastos lançados manualmente ou importados"
        action={
          <button
            onClick={startCreate}
            className="bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-md hover:bg-indigo-700"
          >
            + Novo lançamento
          </button>
        }
      />

      {error && (
        <div className="mb-4 bg-red-50 text-red-700 text-sm px-4 py-2 rounded-md">{error}</div>
      )}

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

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-lg p-4 mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Data da compra</label>
            <input
              type="date"
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.data_compra}
              onChange={(e) => setForm({ ...form, data_compra: e.target.value })}
              required
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-gray-600 mb-1">Descrição</label>
            <input
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Valor</label>
            <input
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.valor}
              onChange={(e) => setForm({ ...form, valor: e.target.value })}
              placeholder="0,00"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Pessoa</label>
            <select
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.pessoa_id}
              onChange={(e) => setForm({ ...form, pessoa_id: e.target.value })}
            >
              <option value="">Selecione...</option>
              {pessoas.map((p) => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Cartão</label>
            <select
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.cartao_id}
              onChange={(e) => setForm({ ...form, cartao_id: e.target.value })}
            >
              <option value="">Selecione...</option>
              {cartoes.map((c) => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Categoria</label>
            <select
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.categoria_id}
              onChange={(e) => setForm({ ...form, categoria_id: e.target.value })}
            >
              <option value="">Selecione...</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
            <select
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as StatusLancamento })}
            >
              {STATUS_LANCAMENTO.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Parcela atual</label>
            <input
              type="number"
              min={1}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.parcela_atual}
              onChange={(e) => setForm({ ...form, parcela_atual: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Total de parcelas</label>
            <input
              type="number"
              min={1}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.total_parcelas}
              onChange={(e) => setForm({ ...form, total_parcelas: e.target.value })}
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-gray-600 mb-1">Observação</label>
            <textarea
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              rows={2}
              value={form.observacao}
              onChange={(e) => setForm({ ...form, observacao: e.target.value })}
            />
          </div>
          <div className="md:col-span-3 flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm rounded-md bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-gray-200 rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-2">Data</th>
              <th className="text-left px-4 py-2">Descrição</th>
              <th className="text-left px-4 py-2">Pessoa</th>
              <th className="text-left px-4 py-2">Cartão</th>
              <th className="text-left px-4 py-2">Categoria</th>
              <th className="text-right px-4 py-2">Valor</th>
              <th className="text-left px-4 py-2">Parcela</th>
              <th className="text-left px-4 py-2">Status</th>
              <th className="text-left px-4 py-2">Origem</th>
              <th className="text-right px-4 py-2">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={10} className="px-4 py-6 text-center text-gray-400">Carregando...</td>
              </tr>
            )}
            {!loading && filtrados.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-6 text-center text-gray-400">Nenhum lançamento encontrado</td>
              </tr>
            )}
            {filtrados.map((l) => (
              <tr key={l.id} className="border-t border-gray-100">
                <td className="px-4 py-2 whitespace-nowrap">{formatDate(l.data_compra)}</td>
                <td className="px-4 py-2 text-gray-900">{l.descricao}</td>
                <td className="px-4 py-2 text-gray-600">{l.pessoa?.nome ?? "-"}</td>
                <td className="px-4 py-2 text-gray-600">{l.cartao?.nome ?? "-"}</td>
                <td className="px-4 py-2 text-gray-600">{l.categoria?.nome ?? "-"}</td>
                <td className="px-4 py-2 text-right font-medium">{formatCurrency(l.valor)}</td>
                <td className="px-4 py-2 text-gray-600">
                  {l.parcela_atual && l.total_parcelas ? `${l.parcela_atual}/${l.total_parcelas}` : "-"}
                </td>
                <td className="px-4 py-2"><StatusBadge status={l.status} /></td>
                <td className="px-4 py-2 text-gray-500 text-xs capitalize">{l.origem}</td>
                <td className="px-4 py-2 text-right space-x-3 whitespace-nowrap">
                  {l.status === "pendente" && (
                    <button onClick={() => marcarConferido(l.id)} className="text-emerald-600 hover:underline text-xs font-medium">
                      Conferir
                    </button>
                  )}
                  <button onClick={() => startEdit(l)} className="text-indigo-600 hover:underline text-xs font-medium">
                    Editar
                  </button>
                  <button onClick={() => handleDelete(l.id)} className="text-red-600 hover:underline text-xs font-medium">
                    Excluir
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

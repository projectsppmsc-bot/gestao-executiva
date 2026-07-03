"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Cartao, Pessoa } from "@/lib/types";
import PageHeader from "@/components/PageHeader";

const EMPTY_FORM = {
  id: "",
  nome: "",
  banco: "",
  final_cartao: "",
  pessoa_id: "",
  dia_fechamento: 1,
  dia_vencimento: 10,
  ativo: true,
};

export default function CartoesPage() {
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    try {
      const [cartoesRes, pessoasRes] = await Promise.all([
        supabase.from("cartoes").select("*").order("nome", { ascending: true }),
        supabase.from("pessoas").select("*").order("nome", { ascending: true }),
      ]);
      if (cartoesRes.error) setError(cartoesRes.error.message);
      else setCartoes(cartoesRes.data as Cartao[]);
      if (pessoasRes.data) setPessoas(pessoasRes.data as Pessoa[]);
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

  function pessoaNome(id: string | null) {
    return pessoas.find((p) => p.id === id)?.nome ?? "-";
  }

  function startCreate() {
    setForm(EMPTY_FORM);
    setShowForm(true);
  }

  function startEdit(cartao: Cartao) {
    setForm({
      id: cartao.id,
      nome: cartao.nome,
      banco: cartao.banco,
      final_cartao: cartao.final_cartao,
      pessoa_id: cartao.pessoa_id ?? "",
      dia_fechamento: cartao.dia_fechamento,
      dia_vencimento: cartao.dia_vencimento,
      ativo: cartao.ativo,
    });
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.nome.trim() || !form.banco.trim()) return;
    setSaving(true);

    const payload = {
      nome: form.nome.trim(),
      banco: form.banco.trim(),
      final_cartao: form.final_cartao.trim(),
      pessoa_id: form.pessoa_id || null,
      dia_fechamento: Number(form.dia_fechamento),
      dia_vencimento: Number(form.dia_vencimento),
      ativo: form.ativo,
    };

    const { error } = form.id
      ? await supabase.from("cartoes").update(payload).eq("id", form.id)
      : await supabase.from("cartoes").insert(payload);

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
    if (!confirm("Excluir este cartão?")) return;
    const { error } = await supabase.from("cartoes").delete().eq("id", id);
    if (error) setError(error.message);
    else loadData();
  }

  return (
    <div>
      <PageHeader
        title="Cartões"
        subtitle="Cartões de crédito vinculados a cada pessoa"
        action={
          <button
            onClick={startCreate}
            className="bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-md hover:bg-indigo-700"
          >
            + Novo cartão
          </button>
        }
      />

      {error && (
        <div className="mb-4 bg-red-50 text-red-700 text-sm px-4 py-2 rounded-md">{error}</div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-lg p-4 mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Nome do cartão</label>
            <input
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Banco/Instituição</label>
            <input
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.banco}
              onChange={(e) => setForm({ ...form, banco: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Final do cartão</label>
            <input
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              maxLength={4}
              value={form.final_cartao}
              onChange={(e) => setForm({ ...form, final_cartao: e.target.value })}
              placeholder="1234"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Pessoa vinculada</label>
            <select
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.pessoa_id}
              onChange={(e) => setForm({ ...form, pessoa_id: e.target.value })}
            >
              <option value="">Selecione...</option>
              {pessoas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Dia de fechamento</label>
            <input
              type="number"
              min={1}
              max={31}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.dia_fechamento}
              onChange={(e) => setForm({ ...form, dia_fechamento: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Dia de vencimento</label>
            <input
              type="number"
              min={1}
              max={31}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.dia_vencimento}
              onChange={(e) => setForm({ ...form, dia_vencimento: Number(e.target.value) })}
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              id="ativo"
              type="checkbox"
              checked={form.ativo}
              onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
            />
            <label htmlFor="ativo" className="text-sm text-gray-700">
              Ativo
            </label>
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

      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-2">Cartão</th>
              <th className="text-left px-4 py-2">Banco</th>
              <th className="text-left px-4 py-2">Final</th>
              <th className="text-left px-4 py-2">Pessoa</th>
              <th className="text-left px-4 py-2">Fecha/Vence</th>
              <th className="text-left px-4 py-2">Status</th>
              <th className="text-right px-4 py-2">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-gray-400">
                  Carregando...
                </td>
              </tr>
            )}
            {!loading && cartoes.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-gray-400">
                  Nenhum cartão cadastrado
                </td>
              </tr>
            )}
            {cartoes.map((c) => (
              <tr key={c.id} className="border-t border-gray-100">
                <td className="px-4 py-2 font-medium text-gray-900">{c.nome}</td>
                <td className="px-4 py-2 text-gray-600">{c.banco}</td>
                <td className="px-4 py-2 text-gray-600">**** {c.final_cartao}</td>
                <td className="px-4 py-2 text-gray-600">{pessoaNome(c.pessoa_id)}</td>
                <td className="px-4 py-2 text-gray-600">
                  {c.dia_fechamento} / {c.dia_vencimento}
                </td>
                <td className="px-4 py-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      c.ativo ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {c.ativo ? "Ativo" : "Inativo"}
                  </span>
                </td>
                <td className="px-4 py-2 text-right space-x-3">
                  <button onClick={() => startEdit(c)} className="text-indigo-600 hover:underline text-xs font-medium">
                    Editar
                  </button>
                  <button onClick={() => handleDelete(c.id)} className="text-red-600 hover:underline text-xs font-medium">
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

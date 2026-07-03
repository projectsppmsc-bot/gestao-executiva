"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Pessoa, TIPOS_PESSOA, TipoPessoa } from "@/lib/types";
import PageHeader from "@/components/PageHeader";

const EMPTY_FORM = {
  id: "",
  nome: "",
  tipo: "chefe" as TipoPessoa,
  observacoes: "",
  ativo: true,
};

export default function PessoasPage() {
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function loadPessoas() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("pessoas")
        .select("*")
        .order("nome", { ascending: true });
      if (error) setError(error.message);
      else setPessoas(data as Pessoa[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível conectar ao Supabase.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount, function is reused after create/edit/delete
    loadPessoas();
  }, []);

  function startCreate() {
    setForm(EMPTY_FORM);
    setShowForm(true);
  }

  function startEdit(pessoa: Pessoa) {
    setForm({
      id: pessoa.id,
      nome: pessoa.nome,
      tipo: pessoa.tipo,
      observacoes: pessoa.observacoes ?? "",
      ativo: pessoa.ativo,
    });
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.nome.trim()) return;
    setSaving(true);

    const payload = {
      nome: form.nome.trim(),
      tipo: form.tipo,
      observacoes: form.observacoes.trim() || null,
      ativo: form.ativo,
    };

    const { error } = form.id
      ? await supabase.from("pessoas").update(payload).eq("id", form.id)
      : await supabase.from("pessoas").insert(payload);

    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setShowForm(false);
    setForm(EMPTY_FORM);
    loadPessoas();
  }

  async function handleDelete(id: string) {
    if (!confirm("Excluir esta pessoa?")) return;
    const { error } = await supabase.from("pessoas").delete().eq("id", id);
    if (error) setError(error.message);
    else loadPessoas();
  }

  return (
    <div>
      <PageHeader
        title="Pessoas"
        subtitle="Chefes, familiares e empresas relacionados aos cartões"
        action={
          <button
            onClick={startCreate}
            className="bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-md hover:bg-indigo-700"
          >
            + Nova pessoa
          </button>
        }
      />

      {error && (
        <div className="mb-4 bg-red-50 text-red-700 text-sm px-4 py-2 rounded-md">{error}</div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-lg p-4 mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Nome</label>
            <input
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Tipo</label>
            <select
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              value={form.tipo}
              onChange={(e) => setForm({ ...form, tipo: e.target.value as TipoPessoa })}
            >
              {TIPOS_PESSOA.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-gray-600 mb-1">Observações</label>
            <textarea
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              rows={2}
              value={form.observacoes}
              onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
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
          <div className="md:col-span-2 flex gap-2 justify-end">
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
              <th className="text-left px-4 py-2">Nome</th>
              <th className="text-left px-4 py-2">Tipo</th>
              <th className="text-left px-4 py-2">Observações</th>
              <th className="text-left px-4 py-2">Status</th>
              <th className="text-right px-4 py-2">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
                  Carregando...
                </td>
              </tr>
            )}
            {!loading && pessoas.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
                  Nenhuma pessoa cadastrada
                </td>
              </tr>
            )}
            {pessoas.map((p) => (
              <tr key={p.id} className="border-t border-gray-100">
                <td className="px-4 py-2 font-medium text-gray-900">{p.nome}</td>
                <td className="px-4 py-2 text-gray-600 capitalize">{p.tipo}</td>
                <td className="px-4 py-2 text-gray-500">{p.observacoes || "-"}</td>
                <td className="px-4 py-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      p.ativo ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {p.ativo ? "Ativo" : "Inativo"}
                  </span>
                </td>
                <td className="px-4 py-2 text-right space-x-3">
                  <button onClick={() => startEdit(p)} className="text-indigo-600 hover:underline text-xs font-medium">
                    Editar
                  </button>
                  <button onClick={() => handleDelete(p.id)} className="text-red-600 hover:underline text-xs font-medium">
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

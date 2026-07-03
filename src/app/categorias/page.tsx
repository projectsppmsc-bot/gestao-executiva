"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Categoria } from "@/lib/types";
import PageHeader from "@/components/PageHeader";

export default function CategoriasPage() {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [novoNome, setNovoNome] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadCategorias() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("categorias")
        .select("*")
        .order("nome", { ascending: true });
      if (error) setError(error.message);
      else setCategorias(data as Categoria[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível conectar ao Supabase.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount, function is reused after create/toggle/delete
    loadCategorias();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!novoNome.trim()) return;
    setSaving(true);
    const { error } = await supabase.from("categorias").insert({ nome: novoNome.trim() });
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setNovoNome("");
    loadCategorias();
  }

  async function toggleAtivo(categoria: Categoria) {
    const { error } = await supabase
      .from("categorias")
      .update({ ativo: !categoria.ativo })
      .eq("id", categoria.id);
    if (error) setError(error.message);
    else loadCategorias();
  }

  async function handleDelete(id: string) {
    if (!confirm("Excluir esta categoria?")) return;
    const { error } = await supabase.from("categorias").delete().eq("id", id);
    if (error) setError(error.message);
    else loadCategorias();
  }

  return (
    <div>
      <PageHeader title="Categorias" subtitle="Categorias usadas para classificar os lançamentos" />

      {error && (
        <div className="mb-4 bg-red-50 text-red-700 text-sm px-4 py-2 rounded-md">{error}</div>
      )}

      <form onSubmit={handleCreate} className="bg-white border border-gray-200 rounded-lg p-4 mb-6 flex gap-3">
        <input
          className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm"
          placeholder="Nome da nova categoria"
          value={novoNome}
          onChange={(e) => setNovoNome(e.target.value)}
        />
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 text-sm rounded-md bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          Adicionar
        </button>
      </form>

      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-2">Categoria</th>
              <th className="text-left px-4 py-2">Status</th>
              <th className="text-right px-4 py-2">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-gray-400">
                  Carregando...
                </td>
              </tr>
            )}
            {categorias.map((c) => (
              <tr key={c.id} className="border-t border-gray-100">
                <td className="px-4 py-2 font-medium text-gray-900">{c.nome}</td>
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
                  <button onClick={() => toggleAtivo(c)} className="text-indigo-600 hover:underline text-xs font-medium">
                    {c.ativo ? "Desativar" : "Ativar"}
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

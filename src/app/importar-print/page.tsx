"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { parseOcrText } from "@/lib/ocr-parser";
import { Cartao, Categoria, Pessoa, StatusLancamento } from "@/lib/types";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";

interface DraftRow {
  localId: string;
  data_compra: string;
  descricao: string;
  valor: string;
  pessoa_id: string;
  cartao_id: string;
  categoria_id: string;
  parcela_atual: string;
  total_parcelas: string;
  observacao: string;
}

function newDraft(): DraftRow {
  return {
    localId: crypto.randomUUID(),
    data_compra: new Date().toISOString().slice(0, 10),
    descricao: "",
    valor: "",
    pessoa_id: "",
    cartao_id: "",
    categoria_id: "",
    parcela_atual: "",
    total_parcelas: "",
    observacao: "",
  };
}

export default function ImportarPrintPage() {
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ano, setAno] = useState(new Date().getFullYear());

  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [rawText, setRawText] = useState("");

  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadRefs() {
      try {
        const [pessoasRes, cartoesRes, categoriasRes] = await Promise.all([
          supabase.from("pessoas").select("*").eq("ativo", true).order("nome"),
          supabase.from("cartoes").select("*").eq("ativo", true).order("nome"),
          supabase.from("categorias").select("*").eq("ativo", true).order("nome"),
        ]);
        if (pessoasRes.data) setPessoas(pessoasRes.data as Pessoa[]);
        if (cartoesRes.data) setCartoes(cartoesRes.data as Cartao[]);
        if (categoriasRes.data) setCategorias(categoriasRes.data as Categoria[]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível conectar ao Supabase.");
      }
    }
    loadRefs();
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setRawText("");
    setDrafts([]);
    setSuccessMsg(null);
  }

  async function runOcr() {
    if (!file) return;
    setError(null);
    setOcrRunning(true);
    setOcrProgress(0);
    try {
      const Tesseract = await import("tesseract.js");
      const result = await Tesseract.recognize(file, "por", {
        logger: (m) => {
          if (m.status === "recognizing text") {
            setOcrProgress(Math.round((m.progress ?? 0) * 100));
          }
        },
      });
      setRawText(result.data.text);
    } catch (err) {
      setError("Falha ao rodar o OCR. Tente novamente ou digite o texto manualmente. " + String(err));
    } finally {
      setOcrRunning(false);
    }
  }

  function interpretarLancamentos() {
    const parsed = parseOcrText(rawText, ano);
    if (parsed.length === 0) {
      setError(
        "Não foi possível identificar nenhum lançamento no texto. Verifique se cada linha tem um valor no formato R$ 0,00 e se há uma data (dd/mm) na mesma linha ou em uma linha própria acima."
      );
      setDrafts([]);
      return;
    }
    setError(null);
    const novosDrafts: DraftRow[] = parsed.map((p) => ({
      localId: crypto.randomUUID(),
      data_compra: p.data_compra,
      descricao: p.descricao,
      valor: String(p.valor),
      pessoa_id: "",
      cartao_id: "",
      categoria_id: "",
      parcela_atual: p.parcela_atual ? String(p.parcela_atual) : "",
      total_parcelas: p.total_parcelas ? String(p.total_parcelas) : "",
      observacao: "",
    }));
    setDrafts(novosDrafts);
    setSuccessMsg(null);
  }

  function updateDraft(localId: string, field: keyof DraftRow, value: string) {
    setDrafts((prev) => prev.map((d) => (d.localId === localId ? { ...d, [field]: value } : d)));
  }

  function removeDraft(localId: string) {
    setDrafts((prev) => prev.filter((d) => d.localId !== localId));
  }

  function addManualDraft() {
    setDrafts((prev) => [...prev, newDraft()]);
  }

  async function confirmarImportacao() {
    if (drafts.length === 0) return;
    setSaving(true);
    setError(null);

    let arquivoUrl: string | null = null;
    try {
      if (file) {
        const path = `${Date.now()}-${file.name}`.replace(/\s+/g, "_");
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("prints")
          .upload(path, file, { upsert: false });
        if (!uploadError && uploadData) {
          const { data: publicUrl } = supabase.storage.from("prints").getPublicUrl(uploadData.path);
          arquivoUrl = publicUrl.publicUrl;
        }
      }

      await supabase.from("importacoes_prints").insert({
        arquivo_url: arquivoUrl,
        texto_ocr: rawText,
        status: "processado",
      });

      const payload = drafts.map((d) => ({
        data_compra: d.data_compra,
        descricao: d.descricao.trim() || "(sem descrição)",
        valor: Number(d.valor.replace(",", ".")) || 0,
        pessoa_id: d.pessoa_id || null,
        cartao_id: d.cartao_id || null,
        categoria_id: d.categoria_id || null,
        status: "pendente" as StatusLancamento,
        parcela_atual: d.parcela_atual ? Number(d.parcela_atual) : null,
        total_parcelas: d.total_parcelas ? Number(d.total_parcelas) : null,
        observacao: d.observacao.trim() || null,
        origem: "print",
        print_url: arquivoUrl,
      }));

      const { error: insertError } = await supabase.from("lancamentos").insert(payload);
      if (insertError) throw insertError;

      setSuccessMsg(`${payload.length} lançamento(s) importado(s) como pendente. Revise em Conferência.`);
      setDrafts([]);
      setRawText("");
      setFile(null);
      setPreviewUrl(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Importar Print"
        subtitle="Envie o print da fatura, rode o OCR e revise tudo antes de salvar"
      />

      {error && <div className="mb-4 bg-red-50 text-red-700 text-sm px-4 py-2 rounded-md">{error}</div>}
      {successMsg && (
        <div className="mb-4 bg-emerald-50 text-emerald-700 text-sm px-4 py-2 rounded-md">{successMsg}</div>
      )}

      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6">
        <p className="text-sm font-medium text-gray-700 mb-3">1. Upload do print da fatura</p>
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex-1 min-w-[240px]">
            <input type="file" accept="image/*" onChange={handleFileChange} className="text-sm" />
            <div className="mt-3 flex items-center gap-3">
              <label className="text-xs font-medium text-gray-600">Ano de referência</label>
              <input
                type="number"
                className="w-24 border border-gray-300 rounded-md px-2 py-1 text-sm"
                value={ano}
                onChange={(e) => setAno(Number(e.target.value))}
              />
            </div>
            <button
              onClick={runOcr}
              disabled={!file || ocrRunning}
              className="mt-4 px-4 py-2 text-sm rounded-md bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {ocrRunning ? `Lendo imagem... ${ocrProgress}%` : "Rodar OCR"}
            </button>
          </div>
          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="Preview da fatura" className="max-h-64 rounded-md border border-gray-200" />
          )}
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6">
        <p className="text-sm font-medium text-gray-700 mb-3">2. Texto extraído (revise/corrija antes de interpretar)</p>
        <textarea
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm font-mono"
          rows={10}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="O texto extraído do print aparecerá aqui. Você também pode colar/editar manualmente."
        />
        <button
          onClick={interpretarLancamentos}
          disabled={!rawText.trim()}
          className="mt-3 px-4 py-2 text-sm rounded-md bg-gray-800 text-white hover:bg-gray-900 disabled:opacity-50"
        >
          Interpretar lançamentos
        </button>
      </div>

      {drafts.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium text-gray-700">
              3. Revise cada lançamento antes de salvar ({drafts.length})
            </p>
            <button onClick={addManualDraft} className="text-xs font-medium text-indigo-600 hover:underline">
              + Adicionar linha manual
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                <tr>
                  <th className="text-left px-2 py-2">Data</th>
                  <th className="text-left px-2 py-2">Descrição</th>
                  <th className="text-left px-2 py-2">Valor</th>
                  <th className="text-left px-2 py-2">Pessoa</th>
                  <th className="text-left px-2 py-2">Cartão</th>
                  <th className="text-left px-2 py-2">Categoria</th>
                  <th className="text-left px-2 py-2">Status</th>
                  <th className="text-left px-2 py-2">Parc. atual</th>
                  <th className="text-left px-2 py-2">Total parc.</th>
                  <th className="text-left px-2 py-2">Observação</th>
                  <th className="px-2 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {drafts.map((d) => (
                  <tr key={d.localId} className="border-t border-gray-100">
                    <td className="px-2 py-1">
                      <input
                        type="date"
                        className="border border-gray-300 rounded px-1 py-1 text-xs w-32"
                        value={d.data_compra}
                        onChange={(e) => updateDraft(d.localId, "data_compra", e.target.value)}
                      />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        className="border border-gray-300 rounded px-1 py-1 text-xs w-40"
                        value={d.descricao}
                        onChange={(e) => updateDraft(d.localId, "descricao", e.target.value)}
                      />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        className="border border-gray-300 rounded px-1 py-1 text-xs w-20"
                        value={d.valor}
                        onChange={(e) => updateDraft(d.localId, "valor", e.target.value)}
                      />
                    </td>
                    <td className="px-2 py-1">
                      <select
                        className="border border-gray-300 rounded px-1 py-1 text-xs w-28"
                        value={d.pessoa_id}
                        onChange={(e) => updateDraft(d.localId, "pessoa_id", e.target.value)}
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
                        value={d.cartao_id}
                        onChange={(e) => updateDraft(d.localId, "cartao_id", e.target.value)}
                      >
                        <option value="">-</option>
                        {cartoes.map((c) => (
                          <option key={c.id} value={c.id}>{c.nome}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-1">
                      <select
                        className="border border-gray-300 rounded px-1 py-1 text-xs w-28"
                        value={d.categoria_id}
                        onChange={(e) => updateDraft(d.localId, "categoria_id", e.target.value)}
                      >
                        <option value="">-</option>
                        {categorias.map((c) => (
                          <option key={c.id} value={c.id}>{c.nome}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-1">
                      <StatusBadge status="pendente" />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        className="border border-gray-300 rounded px-1 py-1 text-xs w-14"
                        value={d.parcela_atual}
                        onChange={(e) => updateDraft(d.localId, "parcela_atual", e.target.value)}
                      />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        className="border border-gray-300 rounded px-1 py-1 text-xs w-14"
                        value={d.total_parcelas}
                        onChange={(e) => updateDraft(d.localId, "total_parcelas", e.target.value)}
                      />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        className="border border-gray-300 rounded px-1 py-1 text-xs w-32"
                        value={d.observacao}
                        onChange={(e) => updateDraft(d.localId, "observacao", e.target.value)}
                      />
                    </td>
                    <td className="px-2 py-1">
                      <button onClick={() => removeDraft(d.localId)} className="text-red-600 hover:underline text-xs">
                        Remover
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end mt-4">
            <button
              onClick={confirmarImportacao}
              disabled={saving}
              className="px-5 py-2 text-sm rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Confirmar importação"}
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-2">
            Todos os lançamentos entram com status &quot;pendente&quot; e origem &quot;print&quot;. A classificação final
            (conferido, reembolso, pessoal, empresa, parcelado, ignorar) é feita depois na tela de Conferência ou Lançamentos.
          </p>
        </div>
      )}
    </div>
  );
}

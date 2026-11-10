import { useState, useEffect } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Trash2,
  Save,
  Play,
  Edit3,
  Check,
  Plus,
  GripVertical,
} from "lucide-react";
import { TipTapEditor } from "./TipTapEditor";
import { createProduto, fetchProdutos } from "../services/scriptsApi";

export const ScriptEditorView = ({
  script,
  onSave,
  onDelete,
  onCancel,
  onStartPresentation,
  leaveRequest,
  onConfirmLeave,
  onDiscardLeave,
  onCancelLeave,
  onDirtyChange,
}) => {
  const [produtos, setProdutos] = useState([]);
  const [isSavedFeedback, setIsSavedFeedback] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);
  const [productCode, setProductCode] = useState("");
  const [productName, setProductName] = useState("");
  const [productError, setProductError] = useState("");
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);

  // Estados dos Campos do Roteiro (Mapeados para o Schema do Mongoose)
  const [titulo, setTitulo] = useState(script?.titulo || script?.title || "");
  const [produtoId, setProdutoId] = useState(
    script?.produto?._id || script?.produto || "",
  );
  const [status, setStatus] = useState(script?.status || "Rascunho");
  const [dataEdicao, setDataEdicao] = useState(
    script?.edicao?.data
      ? new Date(script?.edicao?.data).toISOString().split("T")[0]
      : "",
  );
  const [turno, setTurno] = useState(script?.edicao?.turno || "");

  // Estado dos Blocos (Retranca + Lauda)
  const [blocos, setBlocos] = useState(() => {
    if (script?.blocos && script.blocos.length > 0) {
      return script.blocos.map((b) => ({
        ...b,
        localId: b._id || Math.random().toString(),
      }));
    }
    // Bloco inicial vazio se for um roteiro novo
    return [{ localId: Math.random().toString(), retranca: "", lauda: "" }];
  });

  // Carrega produtos para o Dropdown
  useEffect(() => {
    fetchProdutos().then(setProdutos);
  }, []);

  const handleCreateProduto = async (event) => {
    event.preventDefault();
    setProductError("");

    if (!productCode.trim() || !productName.trim()) {
      setProductError("Informe o código e o nome do produto.");
      return;
    }

    setIsCreatingProduct(true);

    try {
      const created = await createProduto({
        code: productCode,
        name: productName,
      });
      const produto = created.produto || created;

      if (!produto?._id) {
        throw new Error("O backend não retornou o produto criado.");
      }

      setProdutos((current) => [...current, produto]);
      setProdutoId(produto._id);
      onDirtyChange(true);
      setProductCode("");
      setProductName("");
      setIsProductFormOpen(false);
    } catch (error) {
      setProductError(`Não foi possível cadastrar o produto: ${error.message}`);
    } finally {
      setIsCreatingProduct(false);
    }
  };

  const calculateWordCount = (htmlText) => {
    const clean = (htmlText || "").replace(/<[^>]*>/g, " ").trim();
    if (!clean) return 0;
    return clean.split(/\s+/).filter(Boolean).length;
  };

  const totalWords = blocos.reduce(
    (acc, bloco) => acc + calculateWordCount(bloco.lauda),
    0,
  );
  const estimatedMinutes = Math.max(1, Math.ceil(totalWords / 130));

  const handleAddBloco = () => {
    onDirtyChange(true);
    setBlocos([
      ...blocos,
      { localId: Math.random().toString(), retranca: "", lauda: "" },
    ]);
  };

  const handleRemoveBloco = (localId) => {
    if (blocos.length === 1) return; // Impede remover o último bloco
    if (window.confirm("Excluir este bloco de notícia?")) {
      onDirtyChange(true);
      setBlocos(blocos.filter((b) => b.localId !== localId));
    }
  };

  const handleUpdateBloco = (localId, field, value) => {
    onDirtyChange(true);
    setBlocos(
      blocos.map((b) => (b.localId === localId ? { ...b, [field]: value } : b)),
    );
  };

  const mountPayload = () => {
    // Removemos o localId que era só pro React renderizar as keys corretamente
    const blocosLimpos = blocos.map((b) => ({
      _id: b._id,
      retranca: b.retranca || "Sem Retranca",
      lauda: b.lauda,
    }));
    const isComplete =
      titulo.trim() &&
      produtoId &&
      dataEdicao &&
      turno.trim() &&
      blocos.length > 0 &&
      blocos.every(
        (bloco) =>
          (bloco.retranca || "").trim() && (bloco.lauda || "").trim(),
      );

    return {
      id: script?.id || script?._id, // Mantém compatibilidade com o update
      titulo: titulo.trim() || "Roteiro Sem Título",
      blocos: blocosLimpos,
      produtoId: produtoId || null,
      status: isComplete ? status : "Rascunho",
      edicao:
        dataEdicao || turno
          ? {
              data: dataEdicao || null,
              turno: turno || null,
            }
          : null,
      wordCount: totalWords,
      estimatedMinutes: estimatedMinutes,
    };
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError("");

    try {
      const payload = mountPayload();
      const saved = await onSave(payload);
      if (!saved) return false;

      onDirtyChange(false);
      setIsSavedFeedback(true);
      setTimeout(() => setIsSavedFeedback(false), 2000);
      return true;
    } catch (error) {
      setSaveError(`Não foi possível salvar as alterações: ${error.message}`);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestReturn = () => {
    onCancel();
  };

  const handleSaveAndReturn = async () => {
    if (await handleSave()) {
      onConfirmLeave();
    }
  };

  const handleDiscardAndReturn = () => {
    setSaveError("");
    onDiscardLeave();
  };

  const handleLaunch = () => {
    const payload = mountPayload();
    onStartPresentation(payload);
  };

  return (
    <div className="flex flex-col w-full max-w-5xl mx-auto pb-16 space-y-5">
      {/* BARRA SUPERIOR DE AÇÕES */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-[#151821] rounded-3xl border border-[#282E3E] shadow-2xl backdrop-blur-xl">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-fg-muted text-label font-semibold  ">
            <span>Produtos</span>
            <ChevronRight className="w-3 h-3 text-fg-muted" />
            <span className="text-fg-accent">Editor de Espelho</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-fg-primary ">
              Redação de Notícias
            </h1>
            <span className="text-fg-secondary font-mono text-xs font-bold bg-[#181C26] px-2 py-0.5 rounded-md border border-[#282E3E]">
              {totalWords} palavras | ~{estimatedMinutes} min
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {script?._id && (
            <button
              onClick={() => onDelete(script._id || script.id)}
              className="px-3 py-1.5 rounded-xl text-fg-accent hover:bg-[#EF4444]/15 transition-colors flex items-center gap-1.5 text-xs font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Excluir</span>
            </button>
          )}

          <button
            onClick={handleRequestReturn}
            className="px-3.5 py-1.5 rounded-xl bg-[#181C26] text-fg-secondary text-xs font-medium hover:bg-[#1F2432] hover:text-fg-primary transition-colors border border-[#282E3E]"
          >
            Cancelar
          </button>

          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-4 py-1.5 rounded-xl bg-[#1F2432] text-fg-primary text-xs font-semibold hover:bg-[#282E3E] transition-colors flex items-center gap-1.5 border border-[#2D3546] shadow-sm"
          >
            {isSavedFeedback ? (
              <>
                <Check className="w-3.5 h-3.5 text-fg-accent-warm" />
                <span className="text-fg-accent-warm font-bold">Salvo!</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 text-fg-secondary" />
                <span>Salvar</span>
              </>
            )}
          </button>

          <button
            onClick={handleLaunch}
            className="px-4 py-1.5 rounded-xl bg-[#FACC15] text-fg-on-accent text-xs font-bold hover:bg-[#EAB308] transition-all flex items-center gap-1.5 shadow-md shadow-[#FACC15]/20 active:scale-95"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Teleprompter</span>
          </button>
        </div>
      </div>

      {/* METADADOS DO ROTEIRO */}
      <div className="p-5 rounded-3xl bg-[#151821] border border-[#282E3E] shadow-xl flex flex-col gap-4">
        <div>
          <button
            onClick={handleRequestReturn}
            className="mb-3 flex items-center gap-1.5 rounded-lg border border-[#FACC15]/60 bg-[#FACC15] px-3 py-1.5 text-xs font-bold text-[#12151D] shadow-md shadow-[#FACC15]/15 hover:bg-[#EAB308] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar para produtos</span>
          </button>
          <label className="block text-micro text-fg-muted   font-bold mb-1.5">
            Título do Roteiro (Geral)
          </label>
          <div className="relative flex items-center">
            <input
              type="text"
              value={titulo}
              onChange={(e) => {
                setTitulo(e.target.value);
                onDirtyChange(true);
              }}
              placeholder="Ex: NETV 1ª Edição - Completo..."
              className="w-full bg-[#12151D] text-fg-primary text-lg px-4 py-2.5 rounded-2xl border border-[#282E3E]  focus:border-[#EF4444] transition-colors font-bold shadow-inner"
            />
            <Edit3 className="w-4 h-4 absolute right-4 text-fg-muted pointer-events-none" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-micro text-fg-muted font-bold  ml-1">
              Produto
            </label>
            <select
              value={produtoId}
              onChange={(e) => {
                setProdutoId(e.target.value);
                onDirtyChange(true);
              }}
              className="w-full bg-[#12151D] text-fg-primary text-xs px-3 py-2.5 rounded-xl border border-[#282E3E]  focus:border-[#EF4444]"
            >
              <option value="">Sem Produto Vinculado</option>
              {produtos.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.code} - {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setProductError("");
                setIsProductFormOpen((isOpen) => !isOpen);
              }}
              className="self-start text-label font-semibold text-fg-accent-warm hover:text-fg-accent-warm"
            >
              + Cadastrar produto
            </button>
            {isProductFormOpen && (
              <form
                onSubmit={handleCreateProduto}
                className="flex flex-col gap-2 rounded-xl border border-[#282E3E] bg-[#12151D] p-3"
              >
                <input
                  type="text"
                  value={productCode}
                  onChange={(event) => setProductCode(event.target.value)}
                  placeholder="Código"
                  aria-label="Código do produto"
                  required
                  className="w-full rounded-lg border border-[#282E3E] bg-[#151821] px-3 py-2 text-xs text-fg-primary  focus:border-[#EF4444]"
                />
                <input
                  type="text"
                  value={productName}
                  onChange={(event) => setProductName(event.target.value)}
                  placeholder="Nome do produto"
                  aria-label="Nome do produto"
                  required
                  className="w-full rounded-lg border border-[#282E3E] bg-[#151821] px-3 py-2 text-xs text-fg-primary  focus:border-[#EF4444]"
                />
                {productError && (
                  <p role="alert" className="text-label text-fg-accent">
                    {productError}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsProductFormOpen(false)}
                    disabled={isCreatingProduct}
                    className="rounded-lg px-3 py-1.5 text-xs text-fg-secondary hover:bg-[#1F2432] disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingProduct}
                    className="rounded-lg bg-[#FACC15] px-3 py-1.5 text-xs font-bold text-fg-on-accent hover:bg-[#EAB308] disabled:opacity-50"
                  >
                    {isCreatingProduct ? "Cadastrando..." : "Cadastrar"}
                  </button>
                </div>
              </form>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-micro text-fg-muted font-bold  ml-1">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                onDirtyChange(true);
              }}
              className="w-full bg-[#12151D] text-fg-primary text-xs px-3 py-2.5 rounded-xl border border-[#282E3E]  focus:border-[#EF4444]"
            >
              <option value="Rascunho">Rascunho</option>
              <option value="Em Teste">Em Teste</option>
              <option value="Aprovado">Aprovado</option>
              <option value="Finalizado">Finalizado</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-micro text-fg-muted font-bold  ml-1">
              Data da Edição
            </label>
            <input
              type="date"
              value={dataEdicao}
              onChange={(e) => {
                setDataEdicao(e.target.value);
                onDirtyChange(true);
              }}
              className="w-full bg-[#12151D] text-fg-primary text-xs px-3 py-2.5 rounded-xl border border-[#282E3E]  focus:border-[#EF4444] [color-scheme:dark]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-micro text-fg-muted font-bold  ml-1">
              Turno
            </label>
            <input
              type="text"
              value={turno}
              onChange={(e) => {
                setTurno(e.target.value);
                onDirtyChange(true);
              }}
              placeholder="Ex: Manhã, Tarde..."
              className="w-full bg-[#12151D] text-fg-primary text-xs px-3 py-2.5 rounded-xl border border-[#282E3E]  focus:border-[#EF4444]"
            />
          </div>
        </div>
      </div>

      {/* BLOCOS DINÂMICOS (RETRANCA + LAUDA) */}
      <div className="space-y-6">
        {blocos.map((bloco, index) => (
          <div
            key={bloco.localId}
            className="rounded-3xl bg-[#151821] border border-[#282E3E] shadow-xl overflow-hidden flex flex-col transition-all focus-within:border-[#EF4444]/50"
          >
            <div className="flex items-center justify-between px-4 py-3 bg-[#181C26] border-b border-[#282E3E]">
              <div className="flex items-center gap-2">
                <GripVertical className="w-4 h-4 text-fg-muted cursor-grab" />
                <span className="text-xs font-bold text-fg-secondary  ">
                  Bloco {index + 1}
                </span>
              </div>
              <button
                onClick={() => handleRemoveBloco(bloco.localId)}
                className={`p-1.5 rounded-lg transition-colors ${blocos.length === 1 ? "text-fg-muted cursor-not-allowed" : "text-fg-secondary hover:text-fg-accent hover:bg-[#1F2432]"}`}
                title="Excluir Bloco"
                disabled={blocos.length === 1}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              <div>
                <label className="block text-micro text-fg-muted   font-bold mb-1.5">
                  Retranca (Slug)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={bloco.retranca}
                  onChange={(e) =>
                    handleUpdateBloco(bloco.localId, "retranca", e.target.value)
                  }
                  placeholder="Ex: Escalação do Jogo, Previsão do Tempo..."
                  className="w-full bg-[#12151D] text-fg-accent-warm text-sm px-4 py-2 rounded-xl border border-[#282E3E]  focus:border-[#FACC15] transition-colors font-bold "
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="block text-micro text-fg-muted   font-bold">
                  Lauda (Texto para o Prompter)
                </label>
                <div className="border border-[#282E3E] rounded-xl overflow-hidden">
                  <TipTapEditor
                    value={bloco.lauda}
                    onChange={(html) =>
                      handleUpdateBloco(bloco.localId, "lauda", html)
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* BOTÃO ADICIONAR BLOCO */}
      <button
        onClick={handleAddBloco}
        className="w-full py-4 rounded-3xl bg-[#12151D] text-fg-secondary hover:text-fg-primary border-2 border-dashed border-[#282E3E] hover:border-[#EF4444] transition-all flex items-center justify-center gap-2 font-bold text-sm group"
      >
        <div className="p-1 rounded-full bg-[#1F2432] group-hover:bg-[#EF4444] group-hover:text-fg-on-accent transition-colors">
          <Plus className="w-4 h-4 stroke-[3]" />
        </div>
        Adicionar Novo Bloco de Notícia
      </button>

      {leaveRequest && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="discard-changes-title"
            className="w-full max-w-md rounded-2xl border border-[#2D3546] bg-[#151821] p-6 shadow-2xl"
          >
            <h2
              id="discard-changes-title"
              className="text-lg font-bold text-fg-primary"
            >
              Deseja descartar as alterações?
            </h2>
            <p className="mt-2 text-sm text-fg-secondary">
              Você pode salvar o roteiro antes de voltar para Produtos ou
              descartar as alterações feitas.
            </p>
            {saveError && (
              <p role="alert" className="mt-3 text-sm text-fg-accent">
                {saveError}
              </p>
            )}
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                onClick={() => {
                  setSaveError("");
                  onCancelLeave();
                }}
                disabled={isSaving}
                className="rounded-xl border border-[#282E3E] px-3 py-2 text-xs font-semibold text-fg-secondary hover:bg-[#1F2432] disabled:opacity-50"
              >
                Continuar editando
              </button>
              <button
                onClick={handleDiscardAndReturn}
                disabled={isSaving}
                className="rounded-xl border border-[#EF4444]/50 bg-[#EF4444]/15 px-3 py-2 text-xs font-bold text-[#F87171] hover:bg-[#EF4444]/25 disabled:opacity-50"
              >
                Descartar alterações
              </button>
              <button
                onClick={handleSaveAndReturn}
                disabled={isSaving}
                className="rounded-xl bg-[#FACC15] px-3 py-2 text-xs font-bold text-[#12151D] hover:bg-[#EAB308] disabled:opacity-50"
              >
                {isSaving ? "Salvando..." : "Salvar alterações"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

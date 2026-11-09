import { useState, useEffect, useCallback, useRef } from "react";
import {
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
import { parseScriptToBlocks } from "../utils/scriptParser";

export const ScriptEditorView = ({
  script,
  onSave,
  onDelete,
  onCancel,
  onStartPresentation,
}) => {
  const [produtos, setProdutos] = useState([]);
  const [isSavedFeedback, setIsSavedFeedback] = useState(false);
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);
  const [productCode, setProductCode] = useState("");
  const [productName, setProductName] = useState("");
  const [productError, setProductError] = useState("");
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);

  // Estados dos Campos do Roteiro (Mapeados para o Schema do Mongoose)
  const [currentId, setCurrentId] = useState(script?._id || script?.id || null);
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

  // Observação: os campos acima são inicializados a partir de `script` e o
  // App remonta este componente (via `key={activeScript._id}`) quando outro
  // roteiro é selecionado. Não reaplicamos `script` em um efeito para não
  // sobrescrever as formatações do TipTap com a resposta do backend após
  // salvar (o que acontecia anteriormente).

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
    setBlocos([
      ...blocos,
      { localId: Math.random().toString(), retranca: "", lauda: "" },
    ]);
  };

  const handleRemoveBloco = (localId) => {
    if (blocos.length === 1) return; // Impede remover o último bloco
    if (window.confirm("Excluir este bloco de notícia?")) {
      setBlocos(blocos.filter((b) => b.localId !== localId));
    }
  };

  const handleUpdateBloco = (localId, field, value) => {
    setBlocos(
      blocos.map((b) => (b.localId === localId ? { ...b, [field]: value } : b)),
    );
  };

  const mountPayload = useCallback(() => {
    // Removemos o localId que era só pro React renderizar as keys corretamente
    const blocosLimpos = blocos.map((b) => ({
      _id: b._id,
      retranca: b.retranca || "Sem Retranca",
      lauda: b.lauda,
    }));

    const effectiveId = currentId || script?._id || script?.id;

    return {
      _id: effectiveId,
      id: effectiveId, // Mantém compatibilidade com o update
      titulo: titulo.trim() || "Roteiro Sem Título",
      blocos: blocosLimpos,
      produtoId: produtoId || null,
      status: status,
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
  }, [
    blocos,
    currentId,
    script,
    titulo,
    produtoId,
    status,
    dataEdicao,
    turno,
    totalWords,
    estimatedMinutes,
  ]);

  /**
   * Transmite o roteiro e os blocos formatados para a Segunda Tela em tempo real.
   *
   * `resetProgress` é usado apenas ao iniciar uma apresentação (Play). Durante a
   * edição enviamos somente `script` e `blocks`, para que a 2ª tela atualize as
   * formatações sem perder o bloco/palavra em que está rolando.
   */
  // Canal persistente: mantê-lo aberto evita perder mensagens por fechá-lo
  // logo após o postMessage (alguns navegadores descartam a entrega nesse caso).
  const secondScreenChannelRef = useRef(null);
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return undefined;
    const channel = new BroadcastChannel("orato_hdmi_sync");
    secondScreenChannelRef.current = channel;
    return () => {
      secondScreenChannelRef.current = null;
      channel.close();
    };
  }, []);

  const broadcastToSecondScreen = useCallback((currentScript, { resetProgress = false } = {}) => {
    try {
      const parsedBlocks = parseScriptToBlocks(currentScript);
      const initialState = {
        script: currentScript,
        blocks: parsedBlocks,
        activeBlockIndex: 0,
        activeWordIndex: 0,
        isPlaying: false,
      };
      const updatePayload = {
        type: "script-update",
        script: currentScript,
        blocks: parsedBlocks,
        updatedAt: Date.now(),
      };

      // Mensagem do canal: durante a edição é um patch (sem índices), e o
      // receptor faz merge preservando a posição atual.
      const message = resetProgress ? initialState : updatePayload;

      if (secondScreenChannelRef.current) {
        secondScreenChannelRef.current.postMessage(message);
      } else if (typeof BroadcastChannel !== "undefined") {
        // Fallback caso o canal persistente ainda não tenha sido criado.
        const channel = new BroadcastChannel("orato_hdmi_sync");
        channel.postMessage(message);
        channel.close();
      }

      // Fallback via localStorage: dispara o evento `storage` em outras
      // janelas/abas da mesma origem, mesmo que o BroadcastChannel falhe.
      localStorage.setItem(
        "orato_hdmi_script_update",
        JSON.stringify(updatePayload),
      );
      // Estado completo para quando a 2ª tela for aberta em uma nova janela.
      localStorage.setItem(
        "orato_hdmi_initial_state",
        JSON.stringify(initialState),
      );
      localStorage.setItem(
        "orato_active_presenter_script",
        JSON.stringify(currentScript),
      );
    } catch (err) {
      console.warn("Erro ao transmitir para a 2ª tela:", err);
    }
  }, []);

  // Transmite para a 2ª Tela em tempo real enquanto edita (com debounce de 250ms).
  // Inclui todas as propriedades que compõem o roteiro para que alterações de
  // formatação no TipTap cheguem imediatamente à segunda tela.
  useEffect(() => {
    const timer = setTimeout(() => {
      broadcastToSecondScreen(mountPayload());
    }, 250);

    return () => clearTimeout(timer);
    // `mountPayload` muda sempre que algum campo do roteiro/blocos mudar
    // (inclusive a lauda HTML alterada pelo TipTap).
  }, [mountPayload, broadcastToSecondScreen]);

  const handleSave = async () => {
    const payload = mountPayload();
    const saved = await onSave(payload);
    setIsSavedFeedback(true);
    setTimeout(() => setIsSavedFeedback(false), 2000);

    const effectiveId = saved?._id || saved?.id || payload._id || currentId;
    if (effectiveId) {
      setCurrentId(effectiveId);
    }

    // [FIX TIPTAP] O backend pode devolver o HTML normalizado (sem classes ou
    // com whitespace diferente). Não sobrescrevemos a lauda local: adotamos
    // apenas os `_id` dos blocos salvos. Assim as formatações do editor são
    // preservadas e continuam sendo transmitidas para a segunda tela.
    const savedBlockIds = Array.isArray(saved?.blocos) ? saved.blocos : [];
    if (savedBlockIds.length > 0) {
      setBlocos((prev) =>
        prev.map((bloco, index) => ({
          ...bloco,
          _id: savedBlockIds[index]?._id || bloco._id,
        })),
      );
    }

    // Transmite o conteúdo LOCAL (com a formatação do TipTap), enriquecido
    // com os dados oficiais do backend.
    const mergedScript = {
      ...payload,
      ...(saved || {}),
      _id: effectiveId,
      id: effectiveId,
      blocos: payload.blocos.map((bloco, index) => ({
        ...bloco,
        _id: savedBlockIds[index]?._id || bloco._id,
      })),
    };

    broadcastToSecondScreen(mergedScript);
  };

  const handleLaunch = () => {
    const payload = mountPayload();
    broadcastToSecondScreen(payload, { resetProgress: true });
    onStartPresentation(payload);
  };

  return (
    <div className="flex flex-col w-full max-w-5xl mx-auto pb-16 space-y-5">
      {/* BARRA SUPERIOR DE AÇÕES */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-[#151821] rounded-3xl border border-[#282E3E] shadow-2xl backdrop-blur-xl">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-[#64748B] text-[11px] font-semibold uppercase tracking-wider">
            <button
              onClick={onCancel}
              className="hover:text-[#F8FAFC] transition-colors"
            >
              Produtos
            </button>
            <ChevronRight className="w-3 h-3 text-[#64748B]" />
            <span className="text-[#EF4444]">Editor de Espelho</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-[#F8FAFC] tracking-tight">
              Redação de Notícias
            </h1>
            <span className="text-[#94A3B8] font-mono text-xs font-bold bg-[#181C26] px-2 py-0.5 rounded-md border border-[#282E3E]">
              {totalWords} palavras | ~{estimatedMinutes} min
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {script?._id && (
            <button
              onClick={() => onDelete(script._id || script.id)}
              className="px-3 py-1.5 rounded-xl text-[#EF4444] hover:bg-[#EF4444]/15 transition-colors flex items-center gap-1.5 text-xs font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Excluir</span>
            </button>
          )}

          <button
            onClick={onCancel}
            className="px-3.5 py-1.5 rounded-xl bg-[#181C26] text-[#94A3B8] text-xs font-medium hover:bg-[#1F2432] hover:text-[#FFFFFF] transition-colors border border-[#282E3E]"
          >
            Cancelar
          </button>

          <button
            onClick={handleSave}
            className="px-4 py-1.5 rounded-xl bg-[#1F2432] text-[#F8FAFC] text-xs font-semibold hover:bg-[#282E3E] transition-colors flex items-center gap-1.5 border border-[#2D3546] shadow-sm"
          >
            {isSavedFeedback ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#FACC15]" />
                <span className="text-[#FACC15] font-bold">Salvo!</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 text-[#94A3B8]" />
                <span>Salvar</span>
              </>
            )}
          </button>

          <button
            onClick={handleLaunch}
            className="px-4 py-1.5 rounded-xl bg-[#FACC15] text-[#0C0E14] text-xs font-bold hover:bg-[#EAB308] transition-all flex items-center gap-1.5 shadow-md shadow-[#FACC15]/20 active:scale-95"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Teleprompter</span>
          </button>
        </div>
      </div>

      {/* METADADOS DO ROTEIRO */}
      <div className="p-5 rounded-3xl bg-[#151821] border border-[#282E3E] shadow-xl flex flex-col gap-4">
        <div>
          <label className="block text-[10px] text-[#64748B] uppercase tracking-wider font-bold mb-1.5">
            Título do Roteiro (Geral)
          </label>
          <div className="relative flex items-center">
            <input
              type="text"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex: NETV 1ª Edição - Completo..."
              className="w-full bg-[#12151D] text-[#F8FAFC] text-lg px-4 py-2.5 rounded-2xl border border-[#282E3E] outline-none focus:border-[#EF4444] transition-colors font-bold shadow-inner"
            />
            <Edit3 className="w-4 h-4 absolute right-4 text-[#64748B] pointer-events-none" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] text-[#64748B] font-bold uppercase ml-1">
              Produto
            </label>
            <select
              value={produtoId}
              onChange={(e) => setProdutoId(e.target.value)}
              className="w-full bg-[#12151D] text-[#F8FAFC] text-xs px-3 py-2.5 rounded-xl border border-[#282E3E] outline-none focus:border-[#EF4444]"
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
              className="self-start text-[11px] font-semibold text-[#FACC15] hover:text-[#EAB308]"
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
                  className="w-full rounded-lg border border-[#282E3E] bg-[#151821] px-3 py-2 text-xs text-[#F8FAFC] outline-none focus:border-[#EF4444]"
                />
                <input
                  type="text"
                  value={productName}
                  onChange={(event) => setProductName(event.target.value)}
                  placeholder="Nome do produto"
                  aria-label="Nome do produto"
                  required
                  className="w-full rounded-lg border border-[#282E3E] bg-[#151821] px-3 py-2 text-xs text-[#F8FAFC] outline-none focus:border-[#EF4444]"
                />
                {productError && (
                  <p role="alert" className="text-[11px] text-[#EF4444]">
                    {productError}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsProductFormOpen(false)}
                    disabled={isCreatingProduct}
                    className="rounded-lg px-3 py-1.5 text-xs text-[#94A3B8] hover:bg-[#1F2432] disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingProduct}
                    className="rounded-lg bg-[#FACC15] px-3 py-1.5 text-xs font-bold text-[#0C0E14] hover:bg-[#EAB308] disabled:opacity-50"
                  >
                    {isCreatingProduct ? "Cadastrando..." : "Cadastrar"}
                  </button>
                </div>
              </form>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] text-[#64748B] font-bold uppercase ml-1">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full bg-[#12151D] text-[#F8FAFC] text-xs px-3 py-2.5 rounded-xl border border-[#282E3E] outline-none focus:border-[#EF4444]"
            >
              <option value="Rascunho">Rascunho</option>
              <option value="Em Teste">Em Teste</option>
              <option value="Aprovado">Aprovado</option>
              <option value="Finalizado">Finalizado</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] text-[#64748B] font-bold uppercase ml-1">
              Data da Edição
            </label>
            <input
              type="date"
              value={dataEdicao}
              onChange={(e) => setDataEdicao(e.target.value)}
              className="w-full bg-[#12151D] text-[#F8FAFC] text-xs px-3 py-2.5 rounded-xl border border-[#282E3E] outline-none focus:border-[#EF4444] [color-scheme:dark]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] text-[#64748B] font-bold uppercase ml-1">
              Turno
            </label>
            <input
              type="text"
              value={turno}
              onChange={(e) => setTurno(e.target.value)}
              placeholder="Ex: Manhã, Tarde..."
              className="w-full bg-[#12151D] text-[#F8FAFC] text-xs px-3 py-2.5 rounded-xl border border-[#282E3E] outline-none focus:border-[#EF4444]"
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
                <GripVertical className="w-4 h-4 text-[#64748B] cursor-grab" />
                <span className="text-xs font-bold text-[#94A3B8] uppercase tracking-wider">
                  Bloco {index + 1}
                </span>
              </div>
              <button
                onClick={() => handleRemoveBloco(bloco.localId)}
                className={`p-1.5 rounded-lg transition-colors ${blocos.length === 1 ? "text-[#64748B] cursor-not-allowed" : "text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#1F2432]"}`}
                title="Excluir Bloco"
                disabled={blocos.length === 1}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              <div>
                <label className="block text-[10px] text-[#64748B] uppercase tracking-wider font-bold mb-1.5">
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
                  className="w-full bg-[#12151D] text-[#FACC15] text-sm px-4 py-2 rounded-xl border border-[#282E3E] outline-none focus:border-[#FACC15] transition-colors font-bold uppercase"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="block text-[10px] text-[#64748B] uppercase tracking-wider font-bold">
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
        className="w-full py-4 rounded-3xl bg-[#12151D] text-[#94A3B8] hover:text-[#FFFFFF] border-2 border-dashed border-[#282E3E] hover:border-[#EF4444] transition-all flex items-center justify-center gap-2 font-bold text-sm group"
      >
        <div className="p-1 rounded-full bg-[#1F2432] group-hover:bg-[#EF4444] group-hover:text-white transition-colors">
          <Plus className="w-4 h-4 stroke-[3]" />
        </div>
        Adicionar Novo Bloco de Notícia
      </button>
    </div>
  );
};

import { useState, useEffect } from "react";
import {
  Search,
  Plus,
  FileText,
  Play,
  Edit2,
  Trash2,
  Filter,
} from "lucide-react";
import { fetchProdutos, fetchScripts } from "../services/scriptsApi";

export const ScriptsListView = ({
  onSelectScriptToPresent,
  onEditScript,
  onDeleteScript,
  onNewScript,
  showToast,
}) => {
  const [produtos, setProdutos] = useState([]);
  const [scripts, setScripts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Estados dos Filtros
  const [selectedProdutoId, setSelectedProdutoId] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("Finalizado"); // Default conforme regra
  const [selectedData, setSelectedData] = useState(""); // Vazio = Todas as datas
  const [searchTitle, setSearchTitle] = useState("");

  // 1. Carrega os produtos ao montar a tela
  useEffect(() => {
    fetchProdutos().then((data) => {
      setProdutos(data);
      if (data.length > 0 && !selectedProdutoId) {
        setSelectedProdutoId(data[0]._id);
      }
    });
  }, []);

  // 2. Busca os roteiros sempre que um filtro mudar e um produto estiver selecionado
  useEffect(() => {
    if (!selectedProdutoId) return;

    const delayDebounceFn = setTimeout(() => {
      // [LINT] O setState saiu do corpo do efeito: chamá-lo de forma síncrona
      // dispara renders em cascata (regra react-hooks/set-state-in-effect).
      setIsLoading(true);
      fetchScripts({
        produtoId: selectedProdutoId,
        status: selectedStatus || undefined,
        titulo: searchTitle || undefined,
        data: selectedData || undefined,
      }).then((data) => {
        setScripts(data);
        setIsLoading(false);
      });
    }, 300); // Debounce para não floodar o backend enquanto digita no input

    return () => clearTimeout(delayDebounceFn);
  }, [selectedProdutoId, selectedStatus, selectedData, searchTitle]);

  const handleDelete = (id, title) => {
    if (window.confirm(`Deseja realmente excluir o roteiro "${title}"?`)) {
      onDeleteScript(id);
      setScripts((prev) => prev.filter((s) => s._id !== id));
      if (showToast) showToast(`Roteiro "${title}" excluído`, "trash");
    }
  };

  return (
    <div className="flex flex-col w-full max-w-7xl mx-auto space-y-6 pb-16">
      {/* BARRA DE FILTROS SUPERIOR */}
      <div className="p-5 rounded-3xl bg-[#151821] border border-[#282E3E] shadow-xl flex flex-col space-y-4">
        <div className="flex items-center gap-2 text-[#94A3B8] text-sm font-bold uppercase tracking-wider mb-2">
          <Filter className="w-4 h-4 text-[#EF4444]" />
          Filtros de Produto e Roteiro
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Dropdown Produto */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] text-[#64748B] font-bold uppercase ml-1">
              Produto
            </label>
            <select
              value={selectedProdutoId}
              onChange={(e) => setSelectedProdutoId(e.target.value)}
              className="w-full bg-[#12151D] text-[#F8FAFC] text-xs px-3 py-2.5 rounded-xl border border-[#282E3E] outline-none focus:border-[#EF4444] transition-colors appearance-none cursor-pointer"
            >
              <option value="" disabled>
                Selecione um produto
              </option>
              {produtos.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.code} - {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Dropdown Status */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] text-[#64748B] font-bold uppercase ml-1">
              Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full bg-[#12151D] text-[#F8FAFC] text-xs px-3 py-2.5 rounded-xl border border-[#282E3E] outline-none focus:border-[#EF4444] transition-colors appearance-none cursor-pointer"
            >
              <option value="">Todos os Status</option>
              <option value="Rascunho">Rascunho</option>
              <option value="Aprovado">Aprovado</option>
              <option value="Em Teste">Em Teste</option>
              <option value="Finalizado">Finalizado</option>
            </select>
          </div>

          {/* Dropdown/Input Data */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] text-[#64748B] font-bold uppercase ml-1">
              Data da Edição
            </label>
            <input
              type="date"
              value={selectedData}
              onChange={(e) => setSelectedData(e.target.value)}
              className="w-full bg-[#12151D] text-[#F8FAFC] text-xs px-3 py-2.5 rounded-xl border border-[#282E3E] outline-none focus:border-[#EF4444] transition-colors cursor-pointer [color-scheme:dark]"
            />
          </div>

          {/* Input Busca */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] text-[#64748B] font-bold uppercase ml-1">
              Buscar Roteiro
            </label>
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchTitle}
                onChange={(e) => setSearchTitle(e.target.value)}
                placeholder="Título ou retranca..."
                className="w-full bg-[#12151D] text-[#F8FAFC] placeholder:text-[#64748B] text-xs pl-9 pr-3 py-2.5 rounded-xl border border-[#282E3E] focus:outline-none focus:border-[#EF4444] transition-colors"
              />
            </div>
          </div>
        </div>
      </div>

      {/* CABEÇALHO DA LISTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-[#F8FAFC]">
            {isLoading
              ? "Buscando..."
              : `${scripts.length} Roteiro(s) Encontrado(s)`}
          </span>
        </div>
        <button
          onClick={onNewScript}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#FACC15] text-[#0C0E14] text-xs font-bold hover:bg-[#EAB308] transition-all shadow-md shadow-[#FACC15]/20 active:scale-95"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Novo Roteiro</span>
        </button>
      </div>

      {/* GRID DE CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {scripts.length === 0 && !isLoading ? (
          <div className="col-span-full p-12 text-center text-[#64748B] bg-[#151821] rounded-3xl border border-[#282E3E]">
            <FileText className="w-10 h-10 mx-auto mb-2 text-[#64748B]/40" />
            <p className="text-sm">
              Nenhum roteiro encontrado para os filtros selecionados.
            </p>
          </div>
        ) : (
          scripts.map((script) => (
            <div
              key={script._id}
              className="group p-5 rounded-3xl bg-[#151821] border border-[#282E3E] hover:border-[#EF4444]/40 hover:bg-[#181C26] transition-all shadow-xl flex flex-col justify-between min-h-[220px]"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-lg font-bold border uppercase tracking-wider ${
                      script.status === "Finalizado"
                        ? "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/20"
                        : script.status === "Rascunho"
                          ? "bg-[#94A3B8]/10 text-[#94A3B8] border-[#94A3B8]/20"
                          : "bg-[#FACC15]/10 text-[#FACC15] border-[#FACC15]/20"
                    }`}
                  >
                    {script.status}
                  </span>
                  {script.edicao?.data && (
                    <span className="text-[11px] text-[#64748B] font-mono">
                      {new Date(script.edicao.data).toLocaleDateString("pt-BR")}{" "}
                      {script.edicao.turno && `(${script.edicao.turno})`}
                    </span>
                  )}
                </div>

                <h3 className="text-base font-bold text-[#F8FAFC] group-hover:text-[#F8FAFC] transition-colors mb-2 line-clamp-2">
                  {script.titulo}
                </h3>

                <div className="text-xs text-[#94A3B8] line-clamp-2 leading-relaxed mb-4">
                  {script.blocos && script.blocos.length > 0
                    ? script.blocos.map((b) => b.retranca).join(" | ")
                    : "Sem blocos cadastrados."}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#282E3E]">
                <button
                  onClick={() => onSelectScriptToPresent(script)}
                  title="Iniciar Apresentação no Teleprompter"
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#FACC15] text-[#0C0E14] text-xs font-bold hover:bg-[#EAB308] transition-all shadow-md active:scale-95"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Apresentar</span>
                </button>
                <button
                  onClick={() => onEditScript(script)}
                  title="Editar roteiro"
                  className="p-2 rounded-xl bg-[#1F2432] text-[#94A3B8] hover:text-[#FFFFFF] hover:bg-[#282E3E] transition-colors border border-[#2D3546]"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(script._id, script.titulo)}
                  title="Excluir roteiro"
                  className="p-2 rounded-xl bg-[#1F2432] text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#282E3E] transition-colors border border-[#2D3546]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

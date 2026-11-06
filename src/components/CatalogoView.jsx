import { LayoutGrid, Tv, Radio } from "lucide-react";
// [TASK CATÁLOGO] Massa de demonstração movida para services/, compartilhada
// com o catalogoApi.js (fallback quando a API está indisponível).
import { MOCK_PRODUCTS } from "../services/catalogoMock";

/**
 * Aba "Catálogo & Parâmetros" — Visão geral dos produtos.
 * Colunas obrigatórias: ID Produto, Nome do Produto, Formato / Canal,
 * Editoria / Praça e Status.
 *
 * DADOS: recebidos por prop `products`. O App.jsx alimenta essa prop com
 * `fetchProducts()` (services/catalogoApi.js), que já tem fallback: usa a API
 * REST e, se ela não responder, cai no cache local e por fim no MOCK_PRODUCTS.
 * Se a prop não for passada, o componente continua funcionando sozinho.
 */

const STATUS_STYLES = {
  "AO VIVO": {
    label: "Ao Vivo",
    chip: "bg-[#EF4444]/15 border-[#EF4444] text-[#EF4444]",
    dot: "bg-[#EF4444] animate-pulse",
  },
  "EM PRODUÇÃO": {
    label: "Em Produção",
    chip: "bg-[#FACC15]/10 border-[#FACC15]/60 text-[#FACC15]",
    dot: "bg-[#FACC15]",
  },
  "AGUARDANDO": {
    label: "Aguardando",
    chip: "bg-[#1F2432] border-[#2D3546] text-[#94A3B8]",
    dot: "bg-[#64748B]",
  },
  "ARQUIVADO": {
    label: "Arquivado",
    chip: "bg-[#12151D] border-[#282E3E] text-[#64748B]",
    dot: "bg-[#374151]",
  },
  // [TASK CATÁLOGO] Produto vindo da API sem o campo `status` preenchido.
  // Evita que o fallback rotule o produto como "Arquivado" por engano.
  "SEM_STATUS": {
    label: "A Definir",
    chip: "bg-[#1F2432] border-[#2D3546] text-[#64748B]",
    dot: "bg-[#FACC15]",
  },
};


export default function CatalogoView({ products = MOCK_PRODUCTS }) {
  const aoVivo = products.filter((p) => p.status === "AO VIVO").length;

  return (
    <div className="flex flex-col w-full gap-5 max-w-7xl mx-auto pb-12">
      {/* Barra superior: identidade da aba + contador de produtos */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 bg-[#151821] rounded-2xl border border-[#282E3E] shadow-2xl">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#1F2432] border border-[#2D3546] flex items-center justify-center shrink-0">
            <LayoutGrid className="w-5 h-5 text-[#FACC15]" />
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-[#EF4444] uppercase tracking-widest font-bold">
                Controle de Produção
              </span>
              <span className="text-[10px] text-[#64748B]">·</span>
              <span className="text-[10px] text-[#94A3B8] font-mono">
                {products.length} produtos cadastrados
              </span>
            </div>

            <h1 className="text-lg sm:text-xl font-bold text-[#F8FAFC] tracking-tight">
              Catálogo &amp; Parâmetros
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#181C26] border border-[#2D3546]">
          <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
          <span className="text-xs font-semibold text-[#F8FAFC]">
            {aoVivo} no ar
          </span>
          <span className="text-[11px] text-[#94A3B8]">
            · {(products.length - aoVivo)} em pipeline
          </span>
        </div>
      </div>

      {/* Tabela de visão geral dos produtos */}
      <div className="bg-[#12151D] rounded-2xl border border-[#282E3E] shadow-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left border-collapse">
            <thead>
              <tr className="bg-[#151821] border-b border-[#282E3E]">
                <th className="px-5 py-3.5 text-[10px] uppercase tracking-widest font-bold text-[#94A3B8] w-[140px]">
                  ID Produto
                </th>
                <th className="px-5 py-3.5 text-[10px] uppercase tracking-widest font-bold text-[#94A3B8]">
                  Nome do Produto
                </th>
                <th className="px-5 py-3.5 text-[10px] uppercase tracking-widest font-bold text-[#94A3B8] w-[220px]">
                  Formato / Canal
                </th>
                <th className="px-5 py-3.5 text-[10px] uppercase tracking-widest font-bold text-[#94A3B8] w-[280px]">
                  Editoria / Praça
                </th>
                <th className="px-5 py-3.5 text-[10px] uppercase tracking-widest font-bold text-[#94A3B8] w-[150px]">
                  Status
                </th>
              </tr>
            </thead>

            <tbody>
              {products.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-14 text-center">
                    <p className="text-sm font-semibold text-[#F8FAFC]">
                      Nenhum produto cadastrado no catálogo.
                    </p>
                    <p className="text-xs text-[#64748B] mt-1">
                      Cadastre um produto para iniciar o controle de produção.
                    </p>
                  </td>
                </tr>
              )}

              {products.map((product) => {
                const status = STATUS_STYLES[product.status] || STATUS_STYLES["ARQUIVADO"];

                return (
                  <tr
                    key={product.id}
                    className="border-b border-[#282E3E] last:border-b-0 hover:bg-[#151821] transition-colors"
                  >
                    {/* ID Produto */}
                    <td className="px-5 py-4">
                      <span className="font-mono text-xs font-bold text-[#FACC15]">
                        {product.id}
                      </span>
                    </td>

                    {/* Nome do Produto */}
                    <td className="px-5 py-4">
                      <span className="text-sm font-semibold text-[#F8FAFC]">
                        {product.nome}
                      </span>
                    </td>

                    {/* Formato / Canal */}
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8]">
                        <Tv className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
                        {product.formato}
                      </span>
                    </td>

                    {/* Editoria / Praça */}
                    <td className="px-5 py-4">
                      <span className="text-xs text-[#94A3B8]">
                        {product.editoria}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold uppercase tracking-wider ${status.chip}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                        {status.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Rodapé da tabela */}
        <div className="flex items-center justify-between px-5 py-3 bg-[#151821] border-t border-[#282E3E]">
          <span className="text-[11px] text-[#64748B] font-mono">
            ORATO · Módulo de Catálogo
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
            <Radio className="w-3.5 h-3.5 text-[#EF4444]" />
            Parâmetros herdados do estúdio ativo
          </span>
        </div>
      </div>
    </div>
  );
}

/* PONTO DE INTEGRAÇÃO (próxima task, não implementado aqui):
 * substituir `products = MOCK_PRODUCTS` por um estado alimentado por
 * fetchCatalogo() em src/services/catalogoApi.js, seguindo o mesmo padrão
 * de fallback em localStorage já usado em scriptsApi.js.
 */

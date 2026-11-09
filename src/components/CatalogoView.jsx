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
    chip: "bg-[#EF4444]/15 border-[#EF4444] text-fg-accent",
    dot: "bg-[#EF4444] animate-pulse",
  },
  "EM PRODUÇÃO": {
    label: "Em Produção",
    chip: "bg-[#FACC15]/10 border-[#FACC15]/60 text-fg-accent-warm",
    dot: "bg-[#FACC15]",
  },
  "AGUARDANDO": {
    label: "Aguardando",
    chip: "bg-[#1F2432] border-[#2D3546] text-fg-secondary",
    dot: "bg-[#64748B]",
  },
  "ARQUIVADO": {
    label: "Arquivado",
    chip: "bg-[#12151D] border-[#282E3E] text-fg-muted",
    dot: "bg-[#374151]",
  },
  // [TASK CATÁLOGO] Produto vindo da API sem o campo `status` preenchido.
  // Evita que o fallback rotule o produto como "Arquivado" por engano.
  "SEM_STATUS": {
    label: "A Definir",
    chip: "bg-[#1F2432] border-[#2D3546] text-fg-muted",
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
            <LayoutGrid className="w-5 h-5 text-fg-accent-warm" />
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-micro text-fg-accent   font-bold">
                Controle de Produção
              </span>
              <span className="text-micro text-fg-muted">·</span>
              <span className="text-micro text-fg-secondary font-mono">
                {products.length} produtos cadastrados
              </span>
            </div>

            <h1 className="text-lg sm:text-xl font-bold text-fg-primary ">
              Catálogo &amp; Parâmetros
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#181C26] border border-[#2D3546]">
          <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
          <span className="text-xs font-semibold text-fg-primary">
            {aoVivo} no ar
          </span>
          <span className="text-label text-fg-secondary">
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
                <th className="px-5 py-3.5 text-micro   font-bold text-fg-secondary w-[140px]">
                  ID Produto
                </th>
                <th className="px-5 py-3.5 text-micro   font-bold text-fg-secondary">
                  Nome do Produto
                </th>
                <th className="px-5 py-3.5 text-micro   font-bold text-fg-secondary w-[220px]">
                  Formato / Canal
                </th>
                <th className="px-5 py-3.5 text-micro   font-bold text-fg-secondary w-[280px]">
                  Editoria / Praça
                </th>
                <th className="px-5 py-3.5 text-micro   font-bold text-fg-secondary w-[150px]">
                  Status
                </th>
              </tr>
            </thead>

            <tbody>
              {products.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-14 text-center">
                    <p className="text-sm font-semibold text-fg-primary">
                      Nenhum produto cadastrado no catálogo.
                    </p>
                    <p className="text-xs text-fg-muted mt-1">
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
                      <span className="font-mono text-xs font-bold text-fg-accent-warm">
                        {product.id}
                      </span>
                    </td>

                    {/* Nome do Produto */}
                    <td className="px-5 py-4">
                      <span className="text-sm font-semibold text-fg-primary">
                        {product.nome}
                      </span>
                    </td>

                    {/* Formato / Canal */}
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1.5 text-xs text-fg-secondary">
                        <Tv className="w-3.5 h-3.5 text-fg-accent shrink-0" />
                        {product.formato}
                      </span>
                    </td>

                    {/* Editoria / Praça */}
                    <td className="px-5 py-4">
                      <span className="text-xs text-fg-secondary">
                        {product.editoria}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-micro font-bold   ${status.chip}`}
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
          <span className="text-label text-fg-muted font-mono">
            ORATO · Módulo de Catálogo
          </span>
          <span className="flex items-center gap-1.5 text-label text-fg-secondary">
            <Radio className="w-3.5 h-3.5 text-fg-accent" />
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

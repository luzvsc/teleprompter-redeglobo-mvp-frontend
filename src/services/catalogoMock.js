/**
 * [TASK CATÁLOGO] Massa de dados de demonstração do catálogo.
 *
 * Fica em `services/` (e não dentro do componente) por dois motivos:
 * 1. o `catalogoApi.js` também usa essa lista como último recurso quando o
 *    backend está fora do ar — assim a aba nunca abre vazia em apresentação;
 * 2. quando o backend entregar os campos de Formato/Canal, Editoria/Praça e
 *    Status, basta apagar este arquivo e remover a referência no App.jsx.
 *
 * Os campos seguem exatamente o formato de linha usado pela tabela do
 * CatalogoView (id, nome, formato, editoria, status).
 */
export const MOCK_PRODUCTS = [
  {
    id: "PRD-001",
    nome: "Jornal Nacional — Edição Noturna",
    formato: "TV Aberta · Ao Vivo",
    editoria: "Editoria Nacional · Rio de Janeiro (RJ)",
    status: "AO VIVO",
  },
  {
    id: "PRD-002",
    nome: "Bom Dia Brasil — Boletim de Economia",
    formato: "TV Aberta · Gravado",
    editoria: "Editoria de Economia · São Paulo (SP)",
    status: "EM PRODUÇÃO",
  },
  {
    id: "PRD-003",
    nome: "Globo Repórter — Matéria Especial",
    formato: "Documentário · Gravado",
    editoria: "Editoria de Documentários · São Paulo (SP)",
    status: "EM PRODUÇÃO",
  },
  {
    id: "PRD-004",
    nome: "G1 — Boletim Web de Última Hora",
    formato: "Digital · Streaming",
    editoria: "Editoria Digital · Recife (PE)",
    status: "AGUARDANDO",
  },
  {
    id: "PRD-005",
    nome: "Encontro com Fátima Bernardes — Quadro de Entrevista",
    formato: "TV Aberta · Gravado",
    editoria: "Editoria de Variedades · Rio de Janeiro (RJ)",
    status: "AGUARDANDO",
  },
  {
    id: "PRD-006",
    nome: "GloboNews — Plantão de Notícias",
    formato: "TV por Assinatura · Ao Vivo",
    editoria: "Editoria de Notícias · Rio de Janeiro (RJ)",
    status: "AO VIVO",
  },
  {
    id: "PRD-007",
    nome: "Criança Esperança — Vinheta de Chamada",
    formato: "Institucional · Gravado",
    editoria: "Editoria de Entretenimento · Rio de Janeiro (RJ)",
    status: "ARQUIVADO",
  },
];

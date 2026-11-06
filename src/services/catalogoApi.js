/**
 * [TASK CATÁLOGO] Camada de acesso ao catálogo de produtos (model Product).
 *
 * Segue o mesmo padrão de resiliência do scriptsApi.js: tenta a API REST e, se
 * o backend não responder, devolve o último resultado em cache (localStorage).
 * Assim a aba de controle nunca abre vazia durante uma demonstração.
 */

// [TASK CATÁLOGO] Último recurso da cadeia de fallback (modo demonstração).
// Reexportado para o App.jsx inicializar a tela já populada.
import { MOCK_PRODUCTS } from './catalogoMock';

export { MOCK_PRODUCTS };

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// ATENÇÃO: confirmar no arquivo de rotas do backend. O controller se chama
// listProdutos, então o recurso tende a ser /api/produtos. Se for outro
// caminho, é só trocar esta constante — nada mais no app depende dele.
// Sobrescrevível por .env apenas para TESTE (ex.: apontar para uma API falsa
// com o formato antigo). Em produção o valor padrão abaixo é o que vale.
const PRODUCTS_PATH = import.meta.env.VITE_CATALOGO_PATH || '/api/produtos';

const CACHE_KEY = 'orato_catalogo_cache';

// Tradução dos valores do enum do Mongoose para o texto exibido na tabela.
const FORMAT_LABEL = {
  TV_ABERTA: 'TV Aberta',
  TV_ASSINATURA: 'TV por Assinatura',
  DIGITAL: 'Digital',
  INSTITUCIONAL: 'Institucional',
};

// O backend grava o status sem acento e em MAIÚSCULA; a tabela usa rótulos
// legíveis. As chaves abaixo são as mesmas de STATUS_STYLES do CatalogoView.
const STATUS_LABEL = {
  AO_VIVO: 'AO VIVO',
  EM_PRODUCAO: 'EM PRODUÇÃO',
  AGUARDANDO: 'AGUARDANDO',
  ARQUIVADO: 'ARQUIVADO',
};

/**
 * Converte o documento do Mongo (Product) no formato de linha da tabela.
 * Este é o ÚNICO ponto de tradução entre backend e frontend: se o schema
 * mudar, mexe aqui e o CatalogoView.jsx continua intacto.
 */
export const toProductViewModel = (doc = {}) => ({
  _id: doc._id, // chave de renderização no React
  id: doc.code || '—', // coluna "ID Produto"
  nome: doc.name || '—', // coluna "Nome do Produto"
  formato:
    [FORMAT_LABEL[doc.format] || doc.format, doc.channel]
      .filter(Boolean)
      .join(' · ') || '—', // coluna "Formato / Canal"
  editoria: [doc.desk, doc.city].filter(Boolean).join(' · ') || '—', // coluna "Editoria / Praça"
  // Enquanto o backend não tiver o campo, exibe "A Definir" em vez de rotular
  // o produto errado (o fallback do CatalogoView já tratava como "Arquivado").
  status: STATUS_LABEL[doc.status] || 'SEM_STATUS',
});

// Retorna null quando não há cache — assim o fetchProducts consegue
// diferenciar "cache vazio" de "cache inexistente" antes de cair no mock.
const readCache = () => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.warn('[catalogoApi] Falha ao ler o cache local:', err);
    return null;
  }
};

const writeCache = (products) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(products));
  } catch (err) {
    console.warn('[catalogoApi] Falha ao gravar o cache local:', err);
  }
};

/**
 * Lista os produtos do catálogo.
 * @returns {Promise<Array>} linhas já no formato da tabela
 */
export async function fetchProducts() {
  try {
    const response = await fetch(`${API_URL}${PRODUCTS_PATH}`);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    // O controller atual responde com array puro (`res.json(produtos)`).
    // O `data.products ?? data.data` cobre o caso de alguém envelopar depois.
    const list = Array.isArray(data) ? data : data.products ?? data.data ?? [];

    const products = list.map(toProductViewModel);
    writeCache(products);
    return products;
  } catch (err) {
    console.warn(
      `[catalogoApi] API indisponível (${PRODUCTS_PATH}). Tentando cache local.`,
      err.message,
    );

    const cached = readCache();
    if (cached) return cached;

    // Sem API e sem cache: mantém a aba populada para demonstração.
    console.warn('[catalogoApi] Sem cache local. Exibindo dados de demonstração.');
    return MOCK_PRODUCTS;
  }
}

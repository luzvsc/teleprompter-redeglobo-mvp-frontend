import { MOCK_PRODUCTS } from './catalogoMock';

export { MOCK_PRODUCTS };

const API_URL = (
  import.meta.env.VITE_API_URL ||
  'https://teleprompter-redeglobo-mvp-backend.onrender.com'
).replace(
  /localhost|127\.0\.0\.1/,
  typeof window !== 'undefined' && window.location.hostname
    ? window.location.hostname
    : 'localhost',
);

const PRODUCTS_PATH = import.meta.env.VITE_CATALOGO_PATH || '/api/produtos';

const CACHE_KEY = 'orato_catalogo_cache';

const FORMAT_LABEL = {
  TV_ABERTA: 'TV Aberta',
  TV_ASSINATURA: 'TV por Assinatura',
  DIGITAL: 'Digital',
  INSTITUCIONAL: 'Institucional',
};

const STATUS_LABEL = {
  AO_VIVO: 'AO VIVO',
  EM_PRODUCAO: 'EM PRODUÇÃO',
  AGUARDANDO: 'AGUARDANDO',
  ARQUIVADO: 'ARQUIVADO',
};

export const toProductViewModel = (doc = {}) => ({
  _id: doc._id,
  id: doc.code || '—',
  nome: doc.name || '—',
  formato:
    [FORMAT_LABEL[doc.format] || doc.format, doc.channel]
      .filter(Boolean)
      .join(' · ') || '—',
  editoria: [doc.desk, doc.city].filter(Boolean).join(' · ') || '—',
  status: STATUS_LABEL[doc.status] || 'SEM_STATUS',
});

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

export async function fetchProducts() {
  try {
    const response = await fetch(`${API_URL}${PRODUCTS_PATH}`);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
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

    console.warn('[catalogoApi] Sem cache local. Exibindo dados de demonstração.');
    return MOCK_PRODUCTS;
  }
}

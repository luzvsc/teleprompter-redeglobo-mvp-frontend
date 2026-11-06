const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000"
).replace(/\/$/, "");

export async function fetchProdutos() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/produtos`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (err) {
    console.error("Erro ao buscar produtos:", err);
    return [];
  }
}

export async function createProduto(payload) {
  const response = await fetch(`${API_BASE_URL}/api/produtos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code: payload.code.trim(),
      name: payload.name.trim(),
    }),
  });

  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.json();
}

export async function fetchScripts(filters = {}) {
  try {
    const query = new URLSearchParams();
    if (filters.produtoId) query.append("produtoId", filters.produtoId);
    if (filters.status) query.append("status", filters.status);
    if (filters.titulo) query.append("titulo", filters.titulo);
    if (filters.data) query.append("data", filters.data); // Formato YYYY-MM-DD

    const queryString = query.toString();
    const url = `${API_BASE_URL}/api/roteiros${queryString ? `?${queryString}` : ""}`;

    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error("Erro ao buscar roteiros:", err);
    return [];
  }
}

export async function fetchScriptById(id) {
  const response = await fetch(`${API_BASE_URL}/api/roteiros/${id}`);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return await response.json();
}

export async function createScriptApi(payload) {
  // Monta apenas com os dados obrigatórios iniciais
  const bodyData = {
    titulo: payload.titulo || "Novo Roteiro",
    blocos: payload.blocos || [],
    status: payload.status || "Rascunho",
  };

  // Só adiciona os opcionais se eles realmente tiverem conteúdo (evita enviar null)
  if (payload.produtoId) bodyData.produtoId = payload.produtoId;
  if (payload.edicao) bodyData.edicao = payload.edicao;

  const response = await fetch(`${API_BASE_URL}/api/roteiros`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bodyData),
  });

  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.json();
}

export async function updateScriptApi(id, payload) {
  // Para a atualização (PATCH), enviamos apenas o payload limpo recebido do Editor
  const bodyData = { ...payload };

  // Limpeza de segurança para não engatilhar a validação do Mongoose
  if (bodyData.produtoId === "") bodyData.produtoId = null;

  const response = await fetch(`${API_BASE_URL}/api/roteiros/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bodyData),
  });

  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.json();
}

export async function deleteScriptApi(id) {
  const response = await fetch(`${API_BASE_URL}/api/roteiros/${id}`, {
    method: "DELETE",
  });
  if (!response.ok && response.status !== 204) {
    throw new Error(`HTTP ${response.status}`);
  }
  return true;
}

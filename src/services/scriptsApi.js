const API_BASE_URL = (
  (
    import.meta.env.VITE_API_URL ||
    "https://teleprompter-redeglobo-mvp-backend.onrender.com"
  ).replace(
    /localhost|127\.0\.0\.1/,
    typeof window !== "undefined" && window.location.hostname
      ? window.location.hostname
      : "localhost",
  )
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
    if (filters.data) query.append("data", filters.data);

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
  const bodyData = {
    titulo: payload.titulo || "Novo Roteiro",
    blocos: payload.blocos || [],
    status: payload.status || "Rascunho",
  };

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
  const bodyData = { ...payload };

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

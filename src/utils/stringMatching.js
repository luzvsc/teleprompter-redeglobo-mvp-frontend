/** Normaliza palavras para comparar fala e roteiro em português. */
export const normalizeForMatch = (text = "") =>
  String(text)
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Mede a proporção de palavras reconhecidas presentes no bloco atual.
 * Mantém o comportamento simples existente (0 a 1), mas ignora acentos,
 * caixa, pontuação e espaços duplicados nos dois textos.
 */
export const calculateSimilarity = (spokenText, scriptBlock) => {
  const spokenWords = normalizeForMatch(spokenText).split(" ").filter(Boolean);
  const scriptWords = new Set(
    normalizeForMatch(scriptBlock).split(" ").filter(Boolean),
  );

  if (spokenWords.length === 0 || scriptWords.size === 0) return 0;

  const hits = spokenWords.filter((word) => scriptWords.has(word)).length;
  return hits / spokenWords.length;
};

export const detectReadingStatus = (
  spokenText,
  scriptBlock,
  threshold = 0.3,
) => {
  const similarity = calculateSimilarity(spokenText, scriptBlock);
  return similarity >= threshold ? "SINCRONIZADO" : "IMPROVISO";
};

// ==========================================
// [TASK CHECKPOINTS] VERIFICAÇÃO DAS PALAVRAS DE SEGURANÇA
// ==========================================
// Mínimo de palavras de segurança encontradas na fala recente para considerar
// o operador "no roteiro". Com 3 palavras cadastradas, exige 2 (maioria).
export const SAFETY_HIT_THRESHOLD = 2;

// Janela de fala analisada, em palavras. Mesma ordem de grandeza usada pelo
// detector de improviso do TeleprompterView (últimas 12 palavras).
export const SAFETY_WINDOW_WORDS = 12;

/**
 * Confere quantas das palavras de segurança aparecem na fala recente.
 *
 * Reutiliza a mesma normalização (`normalizeForMatch`) já usada pelo detector
 * de similaridade, então acento, caixa e pontuação não geram falso desvio.
 *
 * @param {string} spokenText  transcrição acumulada da sessão
 * @param {string[]} safetyWords  palavras cadastradas manualmente (até 3)
 * @returns {{
 *   words: string[],          // palavras normalizadas
 *   matches: boolean[],       // true/false por palavra
 *   matchedCount: number,     // quantas foram encontradas
 *   total: number,            // quantas foram cadastradas
 *   status: "NORMAL" | "IMPROVISO" | "SEM_CHECKPOINT"
 * }}
 */
export const matchSafetyWords = (spokenText, safetyWords = []) => {
  const words = safetyWords
    .map((word) => normalizeForMatch(word))
    .filter(Boolean)
    .slice(0, 3);

  if (words.length === 0) {
    return {
      words: [],
      matches: [],
      matchedCount: 0,
      total: 0,
      status: "SEM_CHECKPOINT",
    };
  }

  const spokenWindow = normalizeForMatch(spokenText)
    .split(" ")
    .filter(Boolean)
    .slice(-SAFETY_WINDOW_WORDS);

  const spokenSet = new Set(spokenWindow);

  const matches = words.map((word) => spokenSet.has(word));
  const matchedCount = matches.filter(Boolean).length;

  return {
    words,
    matches,
    matchedCount,
    total: words.length,
    status:
      matchedCount >= Math.min(SAFETY_HIT_THRESHOLD, words.length)
        ? "NORMAL"
        : "IMPROVISO",
  };
};

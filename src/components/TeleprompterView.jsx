import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useSpeech } from "../hooks/useSpeech";
import { useTeleprompterSync } from "../hooks/useTeleprompterSync";
import {
  detectReadingStatus,
  normalizeForMatch,
} from "../utils/stringMatching";
import {
  Play,
  Pause,
  StopCircle,
  Mic,
  MicOff,
  Volume2,
  RotateCcw,
  Sliders,
  ArrowUp,
  Radio,
} from "lucide-react";

const SILENCE_TIMEOUT_MS = 2000;

// [CALIBRAÇÃO PLAY/PAUSE] Janela em que uma fala ainda é considerada "atual".
// Fora dela, o algoritmo ignora a transcrição antiga: sem esse limite, ao
// retomar o roteiro o sistema comparava a última fala de minutos atrás com o
// bloco atual, classificava como IMPROVISO e pausava na mesma hora.
const SPEECH_FRESHNESS_MS = 3000;

// [CALIBRAÇÃO PLAY/PAUSE] Carência após o Play. Durante esse intervalo, a
// detecção de improviso não pode pausar o roteiro: o comando do operador tem
// prioridade sobre a decisão automática. Ajuste este valor se quiser mais ou
// menos "insistência" do botão.
const PLAY_GRACE_MS = 1200;

const DEFAULT_LINES = [
  "Senhoras e senhores, sejam bem-vindos à transmissão de lançamento da plataforma ORATO.",
  "Neste momento demonstramos a tecnologia de teleprompter inteligente de última geração.",
  "À medida que você fala, o sistema identifica cada palavra em tempo real e rola o texto automaticamente sem precisar de pedal ou operador manual.",
  "Se você fizer uma pausa ou improvisar, o algoritmo aguarda pacientemente a sua retomada natural.",
];

// ==========================================
// [FIX LAUDA] LEITURA DO ROTEIRO NO FORMATO NOVO
// ==========================================
// O modelo de roteiro passou a ser { _id, titulo, status, blocos: [{ retranca,
// lauda }] }, com a lauda em HTML. Estas duas funções convertem esse HTML em
// texto limpo para o prompter, sem depender de biblioteca externa.
const decodeHtmlEntities = (value) =>
  value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");

const laudaToPlainText = (html) => {
  if (!html) return "";
  return decodeHtmlEntities(
    String(html)
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|h[1-6]|li|tr|blockquote)>/gi, "\n")
      .replace(/<li[^>]*>/gi, "\u2022 ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

export default function TeleprompterView({
  script = {},
  config = {},
  onEndPresentation,
}) {
  // [TASK PLAY/PAUSE] O roteiro sempre abre pausado. A rolagem só começa
  // quando o operador aciona o botão Play da barra superior.
  const [isPlaying, setIsPlaying] = useState(false);
  const [wpm, setWpm] = useState(140);
  const [activeBlockIndex, setActiveBlockIndex] = useState(0);
  const [activeWordIndex, setActiveWordIndex] = useState(0);
  const [latencyMs, setLatencyMs] = useState(12);
  const speechAccuracy = "99.8%";
  const [improviseState, setImproviseState] = useState(false);
  const [pauseReason, setPauseReason] = useState(null);

  // ==========================================
  // SINCRONIZAÇÃO SOCKET.IO (EMISSOR / CONTROLE REMOTO)
  // ==========================================
  // [FIX LAUDA] O identificador do roteiro passou de `id` para `_id`.
  const scriptId = script._id || script.id || "script-demo-123";
  const sessionId = "sessao-ao-vivo-1";
  const { isConnected: isSocketConnected, sendCommand } = useTeleprompterSync({
    scriptId,
    sessionId,
    role: "emitter", // <-- Agora o TeleprompterView é o Emissor (Chefe)
  });

  // Observa quando o Play/Pause muda e avisa a segunda tela.
  useEffect(() => {
    if (isSocketConnected) {
      sendCommand(isPlaying ? "play" : "pause");
    }
  }, [isPlaying, isSocketConnected, sendCommand]);

  // Observa quando a velocidade muda e sincroniza a segunda tela.
  useEffect(() => {
    if (isSocketConnected) {
      sendCommand("set-speed", wpm);
    }
  }, [wpm, isSocketConnected, sendCommand]);

  // [TASK PLAY/PAUSE] Começa como `true` porque, no novo fluxo, a rolagem
  // nasce parada: nada é retomado automaticamente antes do primeiro Play.
  const manualPauseRef = useRef(true);
  const viewportRef = useRef(null);
  const prompterContainerRef = useRef(null);

  // ==========================================
  // ESTADO ÚNICO DE REPRODUÇÃO (CALIBRAÇÃO DO BOTÃO)
  // ==========================================
  // [CALIBRAÇÃO PLAY/PAUSE] O problema do botão era concorrência: dez pontos
  // do componente chamavam `setIsPlaying`, e três deles dentro de `setTimeout`.
  // Um callback agendado antes do clique podia rodar depois e desfazer a ação
  // do operador — daí a sensação de "às vezes não pausa / não retoma".
  // Solução em três peças:
  //   1. `isPlayingRef` — espelho síncrono do estado, sem esperar re-render;
  //   2. `playbackEpochRef` — cada Play/Pause incrementa a época e invalida
  //      qualquer callback agendado antes do clique;
  //   3. `playStartedAt` — reinicia o relógio de silêncio a cada retomada.
  const isPlayingRef = useRef(false);
  const playbackEpochRef = useRef(0);
  const [playStartedAt, setPlayStartedAt] = useState(0);

  // Único ponto autorizado a mudar o estado de reprodução.
  const applyPlaying = useCallback((value) => {
    isPlayingRef.current = value;
    setIsPlaying(value);
  }, []);

  const {
    cleanTranscript,
    isListening,
    lastSpeechAt,
    listeningSince,
    startListening,
    stopListening,
    error,
  } = useSpeech();

  // ==========================================
  // PREPARAÇÃO DOS BLOCOS DO ROTEIRO
  // ==========================================
  const blocks = useMemo(() => {
    const scriptBlocks = Array.isArray(script.blocos) ? script.blocos : [];
    const blocksFromScript = scriptBlocks.flatMap((scriptBlock) => {
      const lines = laudaToPlainText(scriptBlock?.lauda)
        .split(/\n+/)
        .filter((line) => line.trim().length > 0);
      const retranca =
        typeof scriptBlock?.retranca === "string"
          ? scriptBlock.retranca.trim()
          : "";

      return lines.map((text, index) => ({
        text: text.trim(),
        retranca: index === 0 ? retranca : "",
      }));
    });

    const legacyText =
      typeof script.plainText === "string"
        ? script.plainText
        : typeof script.content === "string"
          ? script.content
          : "";
    const rawLines =
      blocksFromScript.length > 0
        ? blocksFromScript
        : legacyText
          ? legacyText
              .split(/\n+/)
              .filter((line) => line.trim().length > 0)
              .map((text) => ({ text: text.trim(), retranca: "" }))
          : [];

    const lines =
      rawLines.length > 0
        ? rawLines
        : DEFAULT_LINES.map((text) => ({ text, retranca: "" }));

    return lines.map(({ text, retranca = "" }, index) => ({
      id: index,
      text,
      retranca,
      words: text.split(/\s+/).filter(Boolean),
    }));
  }, [script.blocos, script.plainText, script.content]);

  const scrollToActiveBlock = useCallback((blockIndex, smooth = true) => {
    if (!viewportRef.current) return;

    const blockElement = document.getElementById(
      `prompter-block-${blockIndex}`,
    );
    if (!blockElement) return;

    const viewport = viewportRef.current;
    const targetScroll =
      blockElement.offsetTop -
      viewport.clientHeight / 2 +
      blockElement.offsetHeight / 2;

    viewport.scrollTo({
      top: Math.max(0, targetScroll),
      behavior: smooth ? "smooth" : "auto",
    });
  }, []);

  useEffect(() => {
    scrollToActiveBlock(activeBlockIndex, true);
  }, [activeBlockIndex, scrollToActiveBlock]);

  // ==========================================
  // PAUSA AUTOMÁTICA E RETOMADA DA ROLAGEM (RF13)
  // ==========================================
  // Pausa a rolagem após dois segundos sem fala, mantendo o microfone ativo.
  // [TASK PLAY/PAUSE] O temporizador só é armado depois que o apresentador já
  // falou algo (`lastSpeechAt`). Sem isso, acionar o Play pausaria a rolagem
  // 2 segundos depois, antes mesmo de o locutor abrir a boca.
  // [CALIBRAÇÃO PLAY/PAUSE] O relógio parte sempre do instante do Play
  // (`playStartedAt`), e não da última fala antiga — era isso que fazia o
  // roteiro pausar imediatamente ao ser retomado depois de uma pausa longa.
  useEffect(() => {
    if (
      !isPlayingRef.current ||
      !isListening ||
      manualPauseRef.current ||
      improviseState
    ) {
      return undefined;
    }

    const epoch = playbackEpochRef.current;
    // O relógio parte do evento mais recente entre: última fala, último Play e
    // ligamento do microfone. Incluir `listeningSince` evita pausa instantânea
    // quando a IA é religada no meio da operação sem novo Play.
    const base = Math.max(
      lastSpeechAt || 0,
      playStartedAt || 0,
      listeningSince || 0,
    );

    // Sem nenhuma referência de tempo ainda (nem fala, nem Play recente).
    if (!base) return undefined;

    const remainingMs = Math.max(0, SILENCE_TIMEOUT_MS - (Date.now() - base));

    const timer = window.setTimeout(() => {
      // Descarta o callback se o operador acionou Play/Pause nesse meio-tempo.
      if (epoch !== playbackEpochRef.current) return;
      if (manualPauseRef.current || !isPlayingRef.current) return;

      setPauseReason("silence");
      applyPlaying(false);
    }, remainingMs);

    return () => window.clearTimeout(timer);
  }, [
    isPlaying,
    isListening,
    lastSpeechAt,
    listeningSince,
    playStartedAt,
    improviseState,
    applyPlaying,
  ]);

  // ==========================================
  // DETECÇÃO DE IMPROVISO E STATUS DE SINCRONIZAÇÃO
  // ==========================================
  // Detecta se as palavras reconhecidas correspondem ao bloco atual.
  // [CALIBRAÇÃO PLAY/PAUSE] Só avalia fala RECENTE. Transcrição velha não pode
  // decidir o estado de reprodução, sob pena de pausar logo após o Play.
  useEffect(() => {
    if (!isListening || !cleanTranscript || manualPauseRef.current) return;

    const speechAge = Date.now() - (lastSpeechAt || 0);
    if (!lastSpeechAt || speechAge > SPEECH_FRESHNESS_MS) return;

    const currentBlock = blocks[activeBlockIndex];
    if (!currentBlock) return;

    const recentTranscript = normalizeForMatch(cleanTranscript)
      .split(" ")
      .filter(Boolean)
      .slice(-12)
      .join(" ");

    const status = detectReadingStatus(
      recentTranscript,
      currentBlock.text,
      0.3,
    );
    const epoch = playbackEpochRef.current;

    const timer = window.setTimeout(() => {
      // O clique do operador vence qualquer decisão automática.
      if (epoch !== playbackEpochRef.current) return;
      if (manualPauseRef.current) return;
      // Carência após o Play: não pausa por improviso no primeiro instante.
      if (Date.now() - playStartedAt < PLAY_GRACE_MS) return;

      setLatencyMs(Math.floor(10 + Math.random() * 8));

      if (status === "IMPROVISO") {
        setImproviseState(true);
        setPauseReason("improviso");
        applyPlaying(false);
        return;
      }

      setImproviseState(false);
      if (!manualPauseRef.current) {
        setPauseReason(null);
        applyPlaying(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [
    cleanTranscript,
    isListening,
    lastSpeechAt,
    playStartedAt,
    activeBlockIndex,
    blocks,
    applyPlaying,
  ]);

  // ==========================================
  // CONTROLE MANUAL DE PLAY/PAUSE
  // ==========================================
  // [CALIBRAÇÃO PLAY/PAUSE] Duas ações separadas e um único interruptor.
  // `startPlayback` e `pausePlayback` são idempotentes: chamar duas vezes
  // seguidas não inverte o estado nem duplica o pedido ao reconhecimento.
  const startPlayback = () => {
    playbackEpochRef.current += 1; // invalida callbacks pendentes
    manualPauseRef.current = false;
    setPauseReason(null);
    setImproviseState(false);
    setPlayStartedAt(Date.now()); // relógio de silêncio recomeça agora

    // Liga o reconhecimento de voz junto com o Play (padrão do estúdio).
    if (!isListening) {
      startListening();
    }

    applyPlaying(true);
  };

  const pausePlayback = () => {
    playbackEpochRef.current += 1; // invalida callbacks pendentes
    manualPauseRef.current = true;
    setPauseReason("manual");
    applyPlaying(false);
  };

  // O estado vem do ref (síncrono), não do state: dois cliques rápidos não se
  // perdem em um re-render pendente.
  const togglePlayback = () => {
    if (isPlayingRef.current) {
      pausePlayback();
    } else {
      startPlayback();
    }
  };

  // O botão do microfone é o ÚNICO ponto que liga/desliga a IA isoladamente.
  const toggleMicrophone = () => {
    if (isListening) {
      stopListening();
      setImproviseState(false);

      if (!manualPauseRef.current) {
        setPauseReason(null);
        applyPlaying(true);
      }
      return;
    }

    startListening();
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (prompterContainerRef.current) {
        await prompterContainerRef.current.requestFullscreen();
      }
    } catch (error) {
      console.warn("Não foi possível alternar para tela cheia:", error);
    }
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey) return;

      switch (event.key) {
        case " ":
          event.preventDefault();
          togglePlayback();
          break;
        case "ArrowUp":
          event.preventDefault();
          viewportRef.current?.scrollBy({ top: -100, behavior: "smooth" });
          break;
        case "ArrowDown":
          event.preventDefault();
          viewportRef.current?.scrollBy({ top: 100, behavior: "smooth" });
          break;
        case "+":
        case "=":
          event.preventDefault();
          setWpm((previous) => Math.min(260, previous + 10));
          break;
        case "-":
        case "_":
          event.preventDefault();
          setWpm((previous) => Math.max(80, previous - 10));
          break;
        case "m":
        case "M":
          toggleMicrophone();
          break;
        case "f":
        case "F":
          void toggleFullscreen();
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  // ==========================================
  // PROGRESSÃO DE LEITURA CADENCIADA (WPM)
  // ==========================================
  // Avanço por cadência quando o microfone está desligado.
  useEffect(() => {
    if (!isPlaying || isListening) return undefined;

    const intervalMs = Math.max(120, Math.floor(60000 / wpm));
    const timer = window.setInterval(() => {
      if (manualPauseRef.current || !isPlayingRef.current) return;

      const currentBlock = blocks[activeBlockIndex];
      if (!currentBlock) return;

      if (activeWordIndex < currentBlock.words.length - 1) {
        setActiveWordIndex((previous) => previous + 1);
      } else if (activeBlockIndex < blocks.length - 1) {
        setActiveBlockIndex((previous) => previous + 1);
        setActiveWordIndex(0);
      } else {
        applyPlaying(false);
        setPauseReason("end");
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [
    isPlaying,
    isListening,
    wpm,
    activeBlockIndex,
    activeWordIndex,
    blocks,
    applyPlaying,
  ]);

  // ==========================================
  // RASTREADOR VISUAL (WORD-BY-WORD SYNC)
  // ==========================================
  // Atualiza o destaque pela fala. Continua procurando palavras durante pausa
  // automática, mas respeita a pausa manual.
  useEffect(() => {
    if (!isListening || !cleanTranscript || manualPauseRef.current) return;

    const currentBlock = blocks[activeBlockIndex];
    if (!currentBlock) return;

    const spokenWords = normalizeForMatch(cleanTranscript)
      .split(" ")
      .filter(Boolean);
    if (spokenWords.length === 0) return;

    const lastSpokenWord = spokenWords[spokenWords.length - 1];
    if (lastSpokenWord.length < 2) return;

    let newWordIndex = activeWordIndex;
    const searchLimit = Math.min(newWordIndex + 5, currentBlock.words.length);

    for (let index = newWordIndex; index < searchLimit; index += 1) {
      if (normalizeForMatch(currentBlock.words[index]) === lastSpokenWord) {
        newWordIndex = index + 1;
        break;
      }
    }

    if (newWordIndex === activeWordIndex) return;

    const timer = window.setTimeout(() => {
      // [CALIBRAÇÃO PLAY/PAUSE] Não avança palavra depois de uma pausa manual.
      if (manualPauseRef.current) return;

      if (newWordIndex >= currentBlock.words.length) {
        if (activeBlockIndex < blocks.length - 1) {
          setActiveBlockIndex((previous) => previous + 1);
          setActiveWordIndex(0);
        } else {
          setActiveWordIndex(currentBlock.words.length);
          applyPlaying(false);
          setPauseReason("end");
        }
        return;
      }

      setActiveWordIndex(newWordIndex);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [
    cleanTranscript,
    isListening,
    activeBlockIndex,
    activeWordIndex,
    blocks,
    applyPlaying,
  ]);

  // ==========================================
  // CABO HDMI VIRTUAL (SINCRONIZA TEXTO E VOZ PARA A 2ª TELA)
  // ==========================================
  useEffect(() => {
    const channel = new BroadcastChannel("orato_hdmi_sync");
    const payload = {
      script,
      blocks,
      activeBlockIndex,
      activeWordIndex,
      isPlaying,
    };

    // Envia os dados ao vivo pelo canal.
    channel.postMessage(payload);
    // Guarda o estado atual para a nova aba carregar imediatamente.
    localStorage.setItem("orato_hdmi_initial_state", JSON.stringify(payload));

    return () => channel.close();
  }, [script, blocks, activeBlockIndex, activeWordIndex, isPlaying]);

  const changeSpeed = (delta) => {
    setWpm((previous) => Math.max(80, Math.min(260, previous + delta)));
  };

  const restartScript = () => {
    playbackEpochRef.current += 1;
    manualPauseRef.current = false;
    setPauseReason(null);
    setActiveBlockIndex(0);
    setActiveWordIndex(0);
    setPlayStartedAt(Date.now());
    applyPlaying(true);
    setImproviseState(false);
  };

  const totalWords = blocks.reduce(
    (total, block) => total + block.words.length,
    0,
  );

  // [TASK PLAY/PAUSE] Status reflete o novo estado inicial:
  // "Pronto para iniciar" antes do primeiro Play e "Aguardando fala" quando a
  // IA está ligada mas o apresentador ainda não começou a falar.
  const statusLabel = improviseState
    ? "Improviso detectado"
    : isPlaying && isListening && !lastSpeechAt
      ? "Aguardando fala"
      : isPlaying && isListening && lastSpeechAt && !pauseReason
        ? "Sincronizado"
        : isPlaying && !isListening
          ? "Rolagem por cadência"
          : !pauseReason
            ? "Pronto para iniciar"
            : "Pausado";

  const statusDescription = improviseState
    ? "(Aguardando retorno ao roteiro)"
    : pauseReason === "silence"
      ? "(Aguardando a fala; retomada automática)"
      : pauseReason === "manual"
        ? "(Pausado manualmente)"
        : statusLabel === "Sincronizado"
          ? "Avançando com a fala reconhecida"
          : statusLabel === "Aguardando fala"
            ? "(Fale para iniciar o acompanhamento)"
            : statusLabel === "Pronto para iniciar"
              ? "(Pressione Play para iniciar)"
              : isPlaying
                ? "(Microfone desligado; avanço por cadência)"
                : "(Retome pelo botão)";

  return (
    <div
      ref={prompterContainerRef}
      className="flex flex-col w-full gap-5 max-w-7xl mx-auto pb-12"
    >
      {/* Top Floating Command Bar: Asymmetric & Layered */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 sm:p-5 bg-[#151821] rounded-2xl border border-[#282E3E] shadow-2xl backdrop-blur-xl">
        {/* Left: Title & Execution Identity */}
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#1F2432] border border-[#2D3546] flex items-center justify-center shrink-0">
            <Radio className="w-5 h-5 text-fg-accent" />
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-micro text-fg-accent   font-bold">
                Ao Vivo no Estúdio
              </span>
              <span className="text-micro text-fg-muted">·</span>
              <span className="text-micro text-fg-secondary font-mono">
                {blocks.length} blocos · {totalWords} palavras
              </span>
            </div>

            <h1 className="text-lg sm:text-xl font-bold text-fg-primary  truncate max-w-md sm:max-w-xl">
              {script.titulo || script.title || "Apresentação de Abertura"}
            </h1>
          </div>
        </div>

        {/* Center: Live Speech Engine State */}
        <div
          className={`flex items-center gap-2.5 px-4 py-2 rounded-2xl border transition-all ${
            improviseState
              ? "bg-[#EF4444]/15 border-[#EF4444] text-fg-primary shadow-lg shadow-[#EF4444]/20"
              : isPlaying
                ? "bg-[#181C26] border-[#2D3546] text-fg-primary"
                : "bg-[#181C26] border-[#FACC15]/40 text-fg-accent-warm"
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              improviseState
                ? "bg-[#EF4444] animate-ping"
                : statusLabel === "Sincronizado"
                  ? "bg-emerald-400 animate-pulse shadow-[0_0_8px_#34D399]"
                  : "bg-[#FACC15]"
            }`}
          />

          <div className="flex items-center gap-2 text-xs font-semibold">
            <span>{statusLabel}</span>
            <span className="text-fg-secondary text-label font-normal hidden sm:inline">
              {statusLabel === "Sincronizado" ? (
                <span className="flex items-center gap-1 text-fg-secondary">
                  <ArrowUp className="w-3 h-3 text-fg-accent animate-bounce" />
                  {statusDescription}
                </span>
              ) : (
                statusDescription
              )}
            </span>
          </div>

          <Volume2 className="w-4 h-4 ml-1 text-fg-accent" />
        </div>

        {/* Right: Quick Play/Pause & End Presentation Action */}
        <div className="flex items-center gap-2">
          {/* [TASK PLAY/PAUSE] Botão principal: Play inicia o roteiro e liga a
              IA; enquanto roda, o mesmo botão pausa a rolagem. */}
          <button
            onClick={togglePlayback}
            title={
              isPlaying
                ? "Pausar a rolagem"
                : "Iniciar a rolagem e ativar a IA de reconhecimento de voz"
            }
            aria-label={isPlaying ? "Pausar rolagem" : "Iniciar rolagem"}
            aria-pressed={isPlaying}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 ${
              isPlaying
                ? "bg-[#1F2432] text-fg-primary hover:bg-[#282E3E] border border-[#2D3546]"
                : "bg-[#FACC15] text-fg-on-accent hover:bg-[#EAB308]"
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 text-fg-accent" />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play</span>
              </>
            )}
          </button>

          {/* [UX] Reiniciar subiu para a barra superior: mesma ação do rodapé,
              agora com ícone + rótulo, ao lado de Play e Encerrar. */}
          <button
            onClick={restartScript}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F2432] text-fg-secondary hover:bg-[#282E3E] hover:text-fg-primary transition-all text-xs font-semibold border border-[#2D3546] active:scale-95"
            title="Reiniciar o roteiro do início"
            aria-label="Reiniciar roteiro"
          >
            <RotateCcw className="w-3.5 h-3.5 text-fg-accent" />
            <span>Reiniciar</span>
          </button>

          <button
            onClick={onEndPresentation}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F2432] text-fg-secondary hover:bg-[#EF4444] hover:text-fg-on-accent transition-all text-xs font-semibold border border-[#2D3546]"
            title="Concluir apresentação e voltar para roteiros"
          >
            <StopCircle className="w-3.5 h-3.5" />
            <span>Encerrar</span>
          </button>
        </div>
      </div>

      {/* Main Immersive Teleprompter Viewport Canvas */}
      <div className="relative flex flex-col bg-reader rounded-3xl overflow-hidden shadow-2xl border border-[#282E3E] min-h-[580px] h-[670px]">
        {/* Viewport Top HUD Strip */}
        <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-6 py-2.5 bg-[#12151D]/90 backdrop-blur-xl border-b border-[#282E3E] select-none">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleMicrophone}
              className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-xl font-bold transition-all border ${
                isListening
                  ? "bg-[#EF4444]/20 border-[#EF4444] text-fg-accent"
                  : "bg-[#181C26] border-[#2D3546] text-fg-secondary hover:text-fg-primary"
              }`}
              title="Ativar/Desativar microfone da IA"
            >
              {isListening ? (
                <>
                  <Mic className="w-3.5 h-3.5 text-fg-accent" />
                  <span>IA conectada</span>
                </>
              ) : (
                <>
                  <MicOff className="w-3.5 h-3.5 text-fg-muted" />
                  <span>IA desligada</span>
                </>
              )}
            </button>

            <span className="text-fg-muted">|</span>

            <div className="flex items-center gap-1 font-mono text-xs">
              <span className="text-fg-muted">Latência:</span>
              <span className="font-bold text-fg-accent-warm tabular-nums">
                {latencyMs} ms
              </span>
            </div>
          </div>
        </div>

        {/* Central Eye-Guide Line (Fixed Camera focal point) */}
        <div className="absolute top-1/2 left-0 right-0 -translate-y-1/2 pointer-events-none z-20 flex items-center px-6">
          <div className="h-[2px] w-full bg-[#FACC15]/40 rounded-full shadow-[0_0_12px_rgba(250,204,21,0.5)]" />
          <span className="ml-3 px-3 py-1 rounded-xl bg-[#151821] border border-[#FACC15]/40 font-mono text-label text-fg-accent-warm font-medium whitespace-nowrap shadow-xl">
            Linha-Guia dos Olhos · Ponto Focal
          </span>
        </div>

        {/* Prompter Reader Viewport */}
        <div
          ref={viewportRef}
          className="relative flex-1 overflow-y-auto px-6 sm:px-16 md:px-24 py-40 select-none scroll-smooth bg-reader"
        >
          <div
            className="flex flex-col gap-10 max-w-3xl mx-auto"
            style={{
              "--script-font-size": `${config.fontSize || 48}px`,
              transform: config.mirrorMode ? "scaleX(-1)" : undefined,
            }}
          >
            {blocks.map((block, index) => {
              const isPast = index < activeBlockIndex;
              const isActive = index === activeBlockIndex;
              const spokenWords = isActive
                ? block.words.slice(0, activeWordIndex)
                : [];
              const currentWord = isActive
                ? block.words[activeWordIndex]
                : null;
              const remainingWords = isActive
                ? block.words.slice(activeWordIndex + 1)
                : block.words;

              return (
                <div
                  key={block.id}
                  id={`prompter-block-${index}`}
                  onClick={() => {
                    setActiveBlockIndex(index);
                    setActiveWordIndex(0);
                    setPauseReason(null);
                    setImproviseState(false);
                  }}
                  className={`transition-all duration-500 cursor-pointer ${
                    isActive
                      ? "relative p-6 sm:p-8 rounded-3xl bg-[#151821]/95 border border-[#2D3546] shadow-2xl scale-[1.02]"
                      : isPast
                        ? index === activeBlockIndex - 1
                          ? "opacity-35 hover:opacity-55 scale-[0.98]"
                          : "opacity-15 hover:opacity-30 scale-[0.96]"
                        : index === activeBlockIndex + 1
                          ? "opacity-55 hover:opacity-75 scale-[0.99]"
                          : "opacity-25 hover:opacity-45 scale-[0.97]"
                  }`}
                >
                  {isActive && (
                    <div className="flex items-center justify-between mb-3 border-b border-[#282E3E] pb-2.5">
                      <span className="text-label   text-fg-accent font-bold flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-ping" />
                        {statusLabel}
                      </span>

                      <div className="flex items-center gap-2">
                        <span className="font-mono text-label text-fg-accent-warm font-bold tabular-nums">
                          Precisão: {speechAccuracy}
                        </span>
                        <span className="text-micro px-2 py-0.5 rounded-lg bg-[#1F2432] text-fg-secondary font-mono border border-[#2D3546]">
                          {activeWordIndex}/{block.words.length} palavras
                        </span>
                      </div>
                    </div>
                  )}

                  {block.retranca && (
                    <div className="block w-full mb-2 px-2 py-0.5 bg-fg-primary text-fg-on-accent prompter-script prompter-script--admin whitespace-pre-wrap break-words">
                      {block.retranca}
                    </div>
                  )}

                  <p className="prompter-script prompter-script--admin">
                    {isActive ? (
                      <>
                        {spokenWords.length > 0 && (
                          <span className="text-fg-secondary">
                            {spokenWords.join(" ")} {" "}
                          </span>
                        )}
                        {currentWord && (
                          <span className="font-bold text-fg-accent-warm">
                            {currentWord}
                          </span>
                        )}
                        {remainingWords.length > 0 && (
                          <span className="text-fg-primary font-semibold">
                            {" "}
                            {remainingWords.join(" ")}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-fg-secondary hover:text-fg-primary transition-colors">
                        {block.text}
                      </span>
                    )}
                  </p>
                </div>
              );
            })}

            <div className="h-44 flex items-center justify-center text-xs text-fg-muted   font-mono">
              Fim do roteiro · ORATO Estúdio
            </div>
          </div>
        </div>

        {/* Bottom Floating Control Dock */}
        {/* [UX] Grid de 3 colunas: a cadência ocupa a coluna do meio, então
            fica centralizada de verdade (não depende da largura dos vizinhos). */}
        <div className="relative z-20 grid grid-cols-1 sm:grid-cols-3 items-center justify-items-center px-6 py-3 bg-[#12151D]/95 backdrop-blur-xl border-t border-[#282E3E] gap-3">
          <div className="flex items-center gap-3 bg-[#181C26] px-4 py-1.5 rounded-2xl border border-[#282E3E] sm:col-start-2 sm:justify-self-center">
            <span className="text-label text-fg-secondary   flex items-center gap-1.5 font-bold">
              <Sliders className="w-3.5 h-3.5 text-fg-accent" /> Cadência
            </span>

            <div className="flex items-center gap-1">
              <button
                onClick={() => changeSpeed(-10)}
                className="w-6 h-6 flex items-center justify-center rounded-lg bg-[#1F2432] text-fg-primary text-xs font-bold hover:bg-[#282E3E] border border-[#2D3546]"
              >
                -
              </button>
              <span className="font-mono text-xs text-fg-accent-warm px-2 font-bold min-w-[70px] text-center tabular-nums">
                {wpm} WPM
              </span>
              <button
                onClick={() => changeSpeed(10)}
                className="w-6 h-6 flex items-center justify-center rounded-lg bg-[#1F2432] text-fg-primary text-xs font-bold hover:bg-[#282E3E] border border-[#2D3546]"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* [NOVO] MODAL DE ERRO CRÍTICO DE MICROFONE */}
      {error && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#07080B]/90 backdrop-blur-md px-6 animate-in fade-in duration-200">
          <div className="bg-[#12151D] border border-[#EF4444] shadow-[0_0_40px_rgba(239,68,68,0.2)] rounded-3xl p-8 max-w-lg w-full flex flex-col items-center text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-center justify-center mb-6">
              <MicOff className="w-8 h-8 text-[#EF4444]" />
            </div>

            <h2 className="text-2xl font-bold text-[#F8FAFC] tracking-tight mb-3">
              Microfone Inoperante
            </h2>

            <p className="text-sm text-[#94A3B8] leading-relaxed mb-8">
              {error}
              <br />
              <br />O reconhecimento de voz da IA não pode continuar. Verifique
              as configurações de segurança do navegador (ícone de cadeado na
              barra de endereços) e os cabos do estúdio.
            </p>

            <button
              onClick={() => window.location.reload()}
              className="w-full py-3.5 rounded-xl bg-[#EF4444] text-[#FFFFFF] font-bold shadow-lg shadow-[#EF4444]/20 hover:bg-[#DC2626] transition-colors active:scale-95"
            >
              Tentar Novamente (Recarregar)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

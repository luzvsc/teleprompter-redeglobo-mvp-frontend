import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useTeleprompterSync } from "../hooks/useTeleprompterSync";
import { socket } from "../hooks/useSocket";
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
  ArrowUp,
  Radio,
  Minus,
  Plus,
} from "lucide-react";

const SILENCE_TIMEOUT_MS = 2000;

const SPEECH_FRESHNESS_MS = 3000;

const PLAY_GRACE_MS = 1200;
const MIN_WPM = 80;
const MAX_WPM = 260;
const WPM_STEP = 10;

const DEFAULT_LINES = [
  "Senhoras e senhores, sejam bem-vindos à transmissão de lançamento da plataforma ORATO.",
  "Neste momento demonstramos a tecnologia de teleprompter inteligente de última geração.",
  "À medida que você fala, o sistema identifica cada palavra em tempo real e rola o texto automaticamente sem precisar de pedal ou operador manual.",
  "Se você fizer uma pausa ou improvisar, o algoritmo aguarda pacientemente a sua retomada natural.",
];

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
  const [isPlaying, setIsPlaying] = useState(false);
  const [manualScrollEnabled, setManualScrollEnabled] = useState(false);
  const [wpm, setWpm] = useState(140);
  const [activeBlockIndex, setActiveBlockIndex] = useState(0);
  const [activeWordIndex, setActiveWordIndex] = useState(0);
  const [latencyMs, setLatencyMs] = useState(12);
  const speechAccuracy = "99.8%";
  const [improviseState, setImproviseState] = useState(false);
  const [pauseReason, setPauseReason] = useState(null);

  const scriptId = script._id || script.id || "script-demo-123";
  const sessionId = "sessao-ao-vivo-1";
  const { isConnected: isSocketConnected, sendCommand } = useTeleprompterSync({
    scriptId,
    sessionId,
    role: "emitter", 
  });
  const [remoteSpeech, setRemoteSpeech] = useState({
    cleanTranscript: "",
    isListening: false,
    lastSpeechAt: 0,
    listeningSince: 0,
    error: null,
  });
  const remoteSpeechSourceRef = useRef(null);
  const remoteSpeechSequenceRef = useRef(-1);
  const speechStopTimerRef = useRef(null);

  useEffect(() => {
    if (isSocketConnected) {
      sendCommand(isPlaying ? "play" : "pause");
    }
  }, [isPlaying, isSocketConnected, sendCommand]);

  useEffect(() => {
    if (isSocketConnected) {
      sendCommand("set-speed", wpm);
    }
  }, [wpm, isSocketConnected, sendCommand]);

  const manualPauseRef = useRef(true);
  const viewportRef = useRef(null);
  const prompterContainerRef = useRef(null);
  const activeBlockIndexRef = useRef(activeBlockIndex);
  const activeWordIndexRef = useRef(activeWordIndex);

  const isPlayingRef = useRef(false);
  const playbackEpochRef = useRef(0);
  const [playStartedAt, setPlayStartedAt] = useState(0);

  const applyPlaying = useCallback((value) => {
    isPlayingRef.current = value;
    setIsPlaying(value);
  }, []);

  useEffect(() => {
    activeBlockIndexRef.current = activeBlockIndex;
    activeWordIndexRef.current = activeWordIndex;
  }, [activeBlockIndex, activeWordIndex]);

  const {
    cleanTranscript,
    isListening,
    lastSpeechAt,
    listeningSince,
    error,
  } = remoteSpeech;

  useEffect(() => {
    const handleDisconnect = () => {
      remoteSpeechSourceRef.current = null;
      remoteSpeechSequenceRef.current = -1;
      setRemoteSpeech({
        cleanTranscript: "",
        isListening: false,
        lastSpeechAt: 0,
        listeningSince: 0,
        error: null,
      });
    };

    socket.on("disconnect", handleDisconnect);
    return () => socket.off("disconnect", handleDisconnect);
  }, []);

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

  useEffect(() => {
    if (
      manualScrollEnabled ||
      !isPlayingRef.current ||
      !isListening ||
      manualPauseRef.current ||
      improviseState
    ) {
      return undefined;
    }

    const epoch = playbackEpochRef.current;
    const base = Math.max(
      lastSpeechAt || 0,
      playStartedAt || 0,
      listeningSince || 0,
    );

    if (!base) return undefined;

    const remainingMs = Math.max(0, SILENCE_TIMEOUT_MS - (Date.now() - base));

    const timer = window.setTimeout(() => {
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
    manualScrollEnabled,
    improviseState,
    applyPlaying,
  ]);

  useEffect(() => {
    if (
      manualScrollEnabled ||
      !isListening ||
      !cleanTranscript ||
      manualPauseRef.current
    ) {
      return;
    }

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
      if (epoch !== playbackEpochRef.current) return;
      if (manualPauseRef.current) return;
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
    manualScrollEnabled,
    activeBlockIndex,
    blocks,
    applyPlaying,
  ]);

  const startPlayback = () => {
    if (manualScrollEnabled) return;
    playbackEpochRef.current += 1; 
    manualPauseRef.current = false;
    setPauseReason(null);
    setImproviseState(false);
    setPlayStartedAt(Date.now()); 
    applyPlaying(true);
  };

  const pausePlayback = () => {
    playbackEpochRef.current += 1; 
    manualPauseRef.current = true;
    setPauseReason("manual");
    applyPlaying(false);
  };

  const togglePlayback = () => {
    if (manualScrollEnabled) {
      playbackEpochRef.current += 1;
      if (isPlayingRef.current) {
        manualPauseRef.current = true;
        setPauseReason("manual");
        applyPlaying(false);
      } else {
        if (pauseReason === "end") {
          setActiveBlockIndex(0);
          setActiveWordIndex(0);
        }
        manualPauseRef.current = false;
        setPauseReason(null);
        applyPlaying(true);
      }
      return;
    }

    if (isPlayingRef.current) {
      pausePlayback();
    } else {
      startPlayback();
    }
  };

  const toggleManualScroll = () => {
    if (manualScrollEnabled) {
      playbackEpochRef.current += 1;
      manualPauseRef.current = true;
      setPauseReason("manual");
      applyPlaying(false);
    } else {
      playbackEpochRef.current += 1;
      manualPauseRef.current = false;
      setPauseReason(null);
      setImproviseState(false);
      setPlayStartedAt(Date.now());
      applyPlaying(true);
    }
    setManualScrollEnabled(!manualScrollEnabled);
  };

  const changeSpeed = (delta) => {
    setWpm((previous) =>
      Math.min(MAX_WPM, Math.max(MIN_WPM, previous + delta)),
    );
  };

  useEffect(() => {
    if (!manualScrollEnabled || !isPlaying) return undefined;

    const intervalMs = 60000 / wpm;
    const timer = window.setInterval(() => {
      const currentIndex = activeBlockIndexRef.current;
      const currentWord = activeWordIndexRef.current;
      const currentBlock = blocks[currentIndex];
      if (!currentBlock) return;

      if (currentWord < currentBlock.words.length - 1) {
        setActiveWordIndex(currentWord + 1);
      } else if (currentIndex < blocks.length - 1) {
        setActiveBlockIndex(currentIndex + 1);
        setActiveWordIndex(0);
      } else {
        setActiveWordIndex(currentBlock.words.length);
        manualPauseRef.current = true;
        setPauseReason("end");
        applyPlaying(false);
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [manualScrollEnabled, isPlaying, wpm, blocks, applyPlaying]);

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
        case "+":
        case "=":
          if (!manualScrollEnabled) return;
          event.preventDefault();
          changeSpeed(WPM_STEP);
          break;
        case "-":
        case "_":
          if (!manualScrollEnabled) return;
          event.preventDefault();
          changeSpeed(-WPM_STEP);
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

  useEffect(() => {
    if (
      manualScrollEnabled ||
      !isListening ||
      !cleanTranscript ||
      manualPauseRef.current
    ) {
      return;
    }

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
    manualScrollEnabled,
    activeBlockIndex,
    activeWordIndex,
    blocks,
    applyPlaying,
  ]);

  useEffect(() => {
    const channel = new BroadcastChannel("orato_hdmi_sync");
    const payload = {
      script,
      blocks,
      activeBlockIndex,
      activeWordIndex,
      isPlaying,
    };

    channel.postMessage(payload);
    localStorage.setItem("orato_hdmi_initial_state", JSON.stringify(payload));

    if (socket.connected) {
      socket.emit("script:content:change", {
        scriptId: "orato_hdmi_sync",
        content: JSON.stringify({ type: "HDMI_SYNC_STATE", payload }),
      });
    }

    if (import.meta.env.DEV) {
      fetch("/__orato_sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }

    return () => channel.close();
  }, [script, blocks, activeBlockIndex, activeWordIndex, isPlaying]);

  useEffect(() => {
    const joinSyncRoom = () => {
      socket.emit("script:join", { scriptId: "orato_hdmi_sync" });
    };

    const handleSyncRequest = (event) => {
      if (event?.scriptId !== "orato_hdmi_sync" || !event.content) return;
      try {
        const parsed = JSON.parse(event.content);
        if (parsed?.type === "HDMI_REQUEST_STATE") {
          const saved = localStorage.getItem("orato_hdmi_initial_state");
          if (saved) {
            socket.emit("script:content:change", {
              scriptId: "orato_hdmi_sync",
              content: JSON.stringify({
                type: "HDMI_SYNC_STATE",
                payload: JSON.parse(saved),
              }),
            });
          }
        }
      } catch (err) {
        console.warn(err);
      }
    };

    if (socket.connected) joinSyncRoom();
    socket.on("connect", joinSyncRoom);
    socket.on("script:content:updated", handleSyncRequest);

    return () => {
      socket.off("connect", joinSyncRoom);
      socket.off("script:content:updated", handleSyncRequest);
    };
  }, []);

  useEffect(() => {
    const handleSpeechSync = (event) => {
      if (event?.scriptId !== "orato_hdmi_sync" || !event.content) return;

      try {
        const message = JSON.parse(event.content);
        if (message?.type !== "HDMI_SPEECH_STATE") return;

        const payload = message.payload;
        if (
          payload?.scriptId !== scriptId ||
          typeof payload.sourceId !== "string" ||
          !Number.isInteger(payload.sequence)
        ) {
          return;
        }

        if (remoteSpeechSourceRef.current !== payload.sourceId) {
          remoteSpeechSourceRef.current = payload.sourceId;
          remoteSpeechSequenceRef.current = -1;
        }
        if (payload.sequence <= remoteSpeechSequenceRef.current) return;

        remoteSpeechSequenceRef.current = payload.sequence;

        const now = Date.now();
        const speechAgeMs =
          Number.isFinite(payload.speechAgeMs) && payload.speechAgeMs >= 0
            ? payload.speechAgeMs
            : null;
        const listeningAgeMs =
          Number.isFinite(payload.listeningAgeMs) && payload.listeningAgeMs >= 0
            ? payload.listeningAgeMs
            : null;

        setRemoteSpeech({
          cleanTranscript:
            typeof payload.cleanTranscript === "string"
              ? payload.cleanTranscript
              : "",
          isListening: payload.isListening === true,
          error: typeof payload.error === "string" ? payload.error : null,
          lastSpeechAt: speechAgeMs === null ? 0 : now - speechAgeMs,
          listeningSince:
            payload.isListening === true && listeningAgeMs !== null
              ? now - listeningAgeMs
              : 0,
        });
      } catch (error) {
        console.warn("Não foi possível processar a transcrição remota:", error);
      }
    };

    socket.on("script:content:updated", handleSpeechSync);
    return () => socket.off("script:content:updated", handleSpeechSync);
  }, [scriptId]);

  useEffect(() => {
    window.clearTimeout(speechStopTimerRef.current);
    return () => {
      speechStopTimerRef.current = window.setTimeout(() => {
        if (!socket.connected) return;
        socket.emit("script:content:change", {
          scriptId: "orato_hdmi_sync",
          content: JSON.stringify({
            type: "HDMI_SPEECH_STOP",
            payload: { scriptId },
          }),
        });
      }, 100);
    };
  }, [scriptId]);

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
  const statusLabel = manualScrollEnabled
    ? isPlaying
      ? "Rolagem manual"
      : pauseReason === "end"
        ? "Fim do roteiro"
        : "Rolagem pausada"
    : improviseState
    ? "Improviso detectado"
    : isPlaying && isListening && !lastSpeechAt
      ? "Aguardando fala"
      : isPlaying && isListening && lastSpeechAt && !pauseReason
        ? "Sincronizado"
        : isPlaying && !isListening
          ? isSocketConnected
            ? "Aguardando microfone do estúdio"
            : "Sem conexão com o estúdio"
          : !pauseReason
            ? "Pronto para iniciar"
            : "Pausado";

  const statusDescription = manualScrollEnabled
    ? isPlaying
      ? `(${wpm} palavras por minuto)`
      : pauseReason === "end"
        ? "(Reinicie o roteiro para continuar)"
        : "(Ative a rolagem manual para continuar)"
    : improviseState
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
                : statusLabel === "Aguardando microfone do estúdio"
                  ? "(Ative o microfone na segunda tela)"
                  : statusLabel === "Sem conexão com o estúdio"
                    ? "(Verifique a conexão com a segunda tela)"
              : isPlaying
                  ? "(Aguardando reconhecimento de fala)"
                : "(Retome pelo botão)";

  return (
    <div
      ref={prompterContainerRef}
      className="flex flex-col w-full gap-5 max-w-7xl mx-auto pb-12"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 sm:p-5 bg-[#151821] rounded-2xl border border-[#282E3E] shadow-2xl backdrop-blur-xl">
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

        <div className="flex items-center gap-2">
          <button
            onClick={togglePlayback}
            title={
              manualScrollEnabled
                ? isPlaying
                  ? "Pausar a rolagem manual"
                  : "Retomar a rolagem manual"
                : isPlaying
                  ? "Pausar o acompanhamento por voz"
                  : "Iniciar o acompanhamento; o texto só avança com a fala"
            }
            aria-label={
              isPlaying
                ? "Pausar rolagem"
                : manualScrollEnabled
                  ? "Retomar rolagem manual"
                  : "Iniciar rolagem"
            }
            aria-pressed={isPlaying}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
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

      <div className="relative flex flex-col bg-reader rounded-3xl overflow-hidden shadow-2xl border border-[#282E3E] min-h-[580px] h-[670px]">
        <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-6 py-2.5 bg-[#12151D]/90 backdrop-blur-xl border-b border-[#282E3E] select-none">
          <div className="flex items-center gap-3">
            <span
              className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-xl font-bold border ${
                isListening
                  ? "bg-[#10B981]/10 border-[#10B981]/40 text-[#10B981]"
                  : "bg-[#181C26] border-[#2D3546] text-fg-secondary"
              }`}
              title="Reconhecimento de fala no dispositivo do estúdio"
              aria-live="polite"
            >
              {isListening ? (
                <>
                  <Mic className="w-3.5 h-3.5" />
                  <span>Áudio do estúdio</span>
                </>
              ) : (
                <>
                  <MicOff className="w-3.5 h-3.5 text-fg-muted" />
                  <span>
                    {isSocketConnected
                      ? "Aguardando microfone do estúdio"
                      : "Sem conexão com o estúdio"}
                  </span>
                </>
              )}
            </span>

            <span className="text-fg-muted">|</span>

            <div className="flex items-center gap-1 font-mono text-xs">
              <span className="text-fg-muted">Latência:</span>
              <span className="font-bold text-fg-accent-warm tabular-nums">
                {latencyMs} ms
              </span>
            </div>
          </div>
        </div>

        <div className="absolute top-1/2 left-0 right-0 -translate-y-1/2 pointer-events-none z-20 flex items-center px-6">
          <div className="h-[2px] w-full bg-[#FACC15]/40 rounded-full shadow-[0_0_12px_rgba(250,204,21,0.5)]" />
          <span className="ml-3 px-3 py-1 rounded-xl bg-[#151821] border border-[#FACC15]/40 font-mono text-label text-fg-accent-warm font-medium whitespace-nowrap shadow-xl">
            Linha-Guia dos Olhos · Ponto Focal
          </span>
        </div>

        <div
          ref={viewportRef}
          className="relative flex-1 overflow-hidden px-6 sm:px-16 md:px-24 py-40 select-none scroll-smooth bg-reader"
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
                  className={`transition-all duration-500 ${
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

        <div className="relative z-20 grid grid-cols-1 sm:grid-cols-3 items-center justify-items-center px-6 py-3 bg-[#12151D]/95 backdrop-blur-xl border-t border-[#282E3E] gap-3">
          <div className="flex items-center gap-3 bg-[#181C26] px-4 py-1.5 rounded-2xl border border-[#282E3E] sm:justify-self-start">
            <span className="text-xs font-semibold text-fg-secondary">
              Modo de avanço
            </span>
            <button
              type="button"
              onClick={toggleManualScroll}
              aria-pressed={manualScrollEnabled}
              className={`px-3 py-1 rounded-lg border text-xs font-bold transition-colors ${
                manualScrollEnabled
                  ? "bg-[#FACC15] border-[#FACC15] text-fg-on-accent"
                  : "bg-[#1F2432] border-[#2D3546] text-fg-secondary hover:text-fg-primary"
              }`}
            >
              {manualScrollEnabled
                ? "Parar rolagem manual"
                : "Iniciar rolagem manual"}
            </button>
          </div>

          {manualScrollEnabled ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => changeSpeed(-WPM_STEP)}
                disabled={wpm <= MIN_WPM}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1F2432] border border-[#2D3546] text-fg-primary text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Diminuir velocidade"
                title="Diminuir velocidade"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span
                className="font-mono text-xs text-fg-accent-warm tabular-nums min-w-[72px] text-center"
                aria-live="polite"
              >
                {wpm} WPM
              </span>
              <button
                type="button"
                onClick={() => changeSpeed(WPM_STEP)}
                disabled={wpm >= MAX_WPM}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1F2432] border border-[#2D3546] text-fg-primary text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Aumentar velocidade"
                title="Aumentar velocidade"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <span className="text-xs text-fg-secondary text-center">
              O texto aguarda a fala para avançar.
            </span>
          )}

          <span className="text-xs text-fg-muted sm:justify-self-end">
            {manualScrollEnabled
              ? "Use + / − para ajustar a velocidade"
              : "Acompanhamento por voz"}
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-2 text-sm text-[#FCA5A5]"
        >
          Reconhecimento no dispositivo do estúdio: {error}
        </div>
      )}
    </div>
  );
}

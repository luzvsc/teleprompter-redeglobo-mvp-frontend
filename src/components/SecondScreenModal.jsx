import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  X,
  Maximize2,
  Minimize2,
  FlipHorizontal,
  ExternalLink,
  Smartphone,
  Monitor,
  Copy,
  Check,
  Wifi,
  Mic,
  MicOff,
} from "lucide-react";
import { useSocket } from "../hooks/useSocket";
import { useSpeech } from "../hooks/useSpeech";

const createSpeechSourceId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function extractFallbackBlocks(targetScript) {
  if (!targetScript) return [];

  if (Array.isArray(targetScript.blocos) && targetScript.blocos.length > 0) {
    return targetScript.blocos
      .map((bloco, index) => {
        const cleanText = (bloco.lauda || bloco.conteudo || "")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/gi, " ")
          .replace(/\s+/g, " ")
          .trim();
        const words = cleanText.split(/\s+/).filter(Boolean);
        return {
          id: bloco._id || `block-${index}`,
          retranca: (bloco.retranca || "").trim(),
          text: cleanText,
          words,
        };
      })
      .filter((block) => block.words.length > 0 || block.retranca);
  }

  const rawContent = targetScript.content || targetScript.plainText || "";
  if (!rawContent.trim()) return [];

  const cleanText = rawContent
    .replace(/<\/p>|<\/div>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ");

  return cleanText
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((text, index) => ({
      id: `block-${index}`,
      retranca: "",
      text,
      words: text.split(/\s+/).filter(Boolean),
    }));
}

export const SecondScreenModal = ({ isOpen, onClose, script, config = {} }) => {
  const [isMirrored, setIsMirrored] = useState(Boolean(config.mirrorMode));
  const [fontSize, setFontSize] = useState(config.fontSize || 48);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCastModalOpen, setIsCastModalOpen] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState(null);
  const [lanIp, setLanIp] = useState("");
  const modalContainerRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const lastSyncTimestampRef = useRef(0);
  const speechSequenceRef = useRef(0);
  const speechSourceIdRef = useRef(null);
  const { socket, isConnected } = useSocket();
  const {
    cleanTranscript,
    isListening,
    error: speechError,
    lastSpeechAt,
    listeningSince,
    isSupported: isSpeechSupported,
    isSecureContext,
    startListening,
    stopListening,
  } = useSpeech();

  const defaultSyncData = {
    script,
    blocks: [],
    activeBlockIndex: 0,
    activeWordIndex: 0,
    isPlaying: false,
  };

  const [syncData, setSyncData] = useState(() => {
    try {
      const saved = localStorage.getItem("orato_hdmi_initial_state");
      return saved ? JSON.parse(saved) : defaultSyncData;
    } catch {
      return defaultSyncData;
    }
  });
  const syncScriptId =
    syncData.script?._id ||
    syncData.script?.id ||
    script?._id ||
    script?.id ||
    "script-demo-123";

  const applyIncomingUpdate = useCallback((incoming) => {
    if (!incoming || typeof incoming !== "object") return;
    setSyncData((previous) => ({ ...previous, ...incoming }));
  }, []);

  useEffect(() => {
    const channel = new BroadcastChannel("orato_hdmi_sync");
    channel.onmessage = (event) => {
      applyIncomingUpdate(event.data);
    };
    return () => channel.close();
  }, [applyIncomingUpdate]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (
        (event.key === "orato_hdmi_initial_state" ||
          event.key === "orato_hdmi_script_update") &&
        event.newValue
      ) {
        try {
          applyIncomingUpdate(JSON.parse(event.newValue));
        } catch (err) {
          console.warn(err);
        }
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [applyIncomingUpdate]);

  useEffect(() => {
    const joinAndRequestState = () => {
      socket.emit("script:join", { scriptId: "orato_hdmi_sync" });
      socket.emit("script:content:change", {
        scriptId: "orato_hdmi_sync",
        content: JSON.stringify({ type: "HDMI_REQUEST_STATE" }),
      });
    };

    const handleSocketSync = (event) => {
      if (event?.scriptId !== "orato_hdmi_sync" || !event.content) return;
      try {
        const parsed = JSON.parse(event.content);
        if (
          parsed?.type === "HDMI_SPEECH_STOP" &&
          parsed.payload?.scriptId === syncScriptId
        ) {
          stopListening();
          return;
        }
        if (parsed?.type === "HDMI_SYNC_STATE" && parsed.payload) {
          applyIncomingUpdate(parsed.payload);
        }
      } catch (err) {
        console.warn(err);
      }
    };

    if (socket.connected) {
      joinAndRequestState();
    }
    socket.on("connect", joinAndRequestState);
    socket.on("script:content:updated", handleSocketSync);

    return () => {
      socket.off("connect", joinAndRequestState);
      socket.off("script:content:updated", handleSocketSync);
    };
  }, [socket, applyIncomingUpdate, stopListening, syncScriptId]);

  useEffect(() => {
    if (!isConnected || !speechSourceIdRef.current) return;

    const words = cleanTranscript.split(/\s+/).filter(Boolean);
    const payload = {
      scriptId: syncScriptId,
      sourceId: speechSourceIdRef.current,
      sequence: speechSequenceRef.current + 1,
      cleanTranscript: words.slice(-12).join(" "),
      isListening,
      error: speechError,
      speechAgeMs:
        lastSpeechAt > 0 ? Math.max(0, Date.now() - lastSpeechAt) : null,
      listeningAgeMs:
        listeningSince > 0 ? Math.max(0, Date.now() - listeningSince) : null,
    };
    speechSequenceRef.current = payload.sequence;

    socket.emit("script:content:change", {
      scriptId: "orato_hdmi_sync",
      content: JSON.stringify({ type: "HDMI_SPEECH_STATE", payload }),
    });
  }, [
    cleanTranscript,
    isConnected,
    isListening,
    lastSpeechAt,
    listeningSince,
    socket,
    syncScriptId,
    speechError,
  ]);

  const handleStartListening = () => {
    if (!speechSourceIdRef.current) {
      speechSourceIdRef.current = createSpeechSourceId();
    }
    startListening();
  };

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    let isActive = true;

    const pollRemoteState = async () => {
      try {
        const res = await fetch("/__orato_sync");
        if (!res.ok) return;
        const data = await res.json();
        if (!isActive) return;

        if (data.lanIp) {
          setLanIp(data.lanIp);
        }

        if (
          data.state &&
          data.state.updatedAt &&
          data.state.updatedAt !== lastSyncTimestampRef.current
        ) {
          lastSyncTimestampRef.current = data.state.updatedAt;
          applyIncomingUpdate(data.state);
        }
      } catch {
        return;
      }
    };

    pollRemoteState();
    const interval = window.setInterval(pollRemoteState, 250);

    return () => {
      isActive = false;
      window.clearInterval(interval);
    };
  }, [applyIncomingUpdate]);

  const displayBlocks = useMemo(() => {
    if (syncData.blocks && syncData.blocks.length > 0) {
      return syncData.blocks;
    }
    return extractFallbackBlocks(syncData.script || script);
  }, [syncData.blocks, syncData.script, script]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const blockEl = document.getElementById(
      `hdmi-block-${syncData.activeBlockIndex}`,
    );
    if (!blockEl) return;

    const activeBlock = displayBlocks[syncData.activeBlockIndex];
    const totalWords = activeBlock?.words?.length || 1;
    const wordProgress =
      totalWords > 1
        ? Math.min(1, Math.max(0, syncData.activeWordIndex / totalWords))
        : 0;

    const targetY = blockEl.offsetTop + blockEl.offsetHeight * wordProgress;
    const targetScroll = targetY - container.clientHeight / 2;

    container.scrollTo({
      top: Math.max(0, targetScroll),
      behavior: "smooth",
    });
  }, [syncData.activeBlockIndex, syncData.activeWordIndex, displayBlocks]);

  const baseAppUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    // Permite sobrescrever via .env se quiser, senão usa a URL atual (ex: https://user.github.io/repo/)
    const configuredPublicUrl = import.meta.env.VITE_PUBLIC_URL;
    if (configuredPublicUrl) {
      return configuredPublicUrl.replace(/\/$/, "");
    }
    const cleanPath = window.location.pathname.replace(/\/$/, "");
    return `${window.location.origin}${cleanPath}`;
  }, []);

  const isLocalEnvironment = useMemo(() => {
    if (typeof window === "undefined") return false;
    return (
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
    );
  }, []);

  const computerUrl = useMemo(() => {
    if (!baseAppUrl) return "";
    return `${baseAppUrl}/#segunda-tela`;
  }, [baseAppUrl]);

  const mobileUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    // Se estiver rodando localmente e o plugin Vite detectou o IP da rede Wi-Fi, usa o IP LAN para o celular
    if (isLocalEnvironment && lanIp) {
      const port = window.location.port ? `:${window.location.port}` : "";
      const cleanPath = window.location.pathname.replace(/\/$/, "");
      return `${window.location.protocol}//${lanIp}${port}${cleanPath}/#segunda-tela`;
    }
    // Em produção (GitHub Pages / Vercel / Render), usa a própria URL deployada
    return `${baseAppUrl}/#segunda-tela`;
  }, [isLocalEnvironment, lanIp, baseAppUrl]);

  const handleCopyUrl = async (url, targetKey) => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedTarget(targetKey);
      window.setTimeout(() => setCopiedTarget(null), 2000);
    } catch {
      const input = document.createElement("input");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopiedTarget(targetKey);
      window.setTimeout(() => setCopiedTarget(null), 2000);
    }
  };

  const openSeparateWindow = () => {
    const currentScriptId =
      syncData.script?._id ||
      syncData.script?.id ||
      script?._id ||
      script?.id ||
      "";
    window.open(
      `${baseAppUrl}/#hdmi-${currentScriptId}`,
      "ORATO_PROMPTER_HDMI",
      "width=1280,height=720",
    );
    onClose();
  };

  const toggleFullscreen = () => {
    if (!modalContainerRef.current) return;
    if (!document.fullscreenElement) {
      modalContainerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  if (
    !isOpen &&
    window.location.hash.indexOf("hdmi") === -1 &&
    window.location.hash.indexOf("segunda-tela") === -1
  ) {
    return null;
  }

  const scriptTitle =
    syncData.script?.titulo ||
    syncData.script?.title ||
    script?.titulo ||
    script?.title ||
    "Teleprompter HDMI";

  return (
    <div
      ref={modalContainerRef}
      className="fixed inset-0 z-50 bg-canvas text-fg-primary flex flex-col justify-between overflow-hidden select-none"
    >
      <div className="flex items-center justify-between px-6 py-3 bg-[#12151D]/95 border-b border-[#282E3E] z-30">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EF4444] text-fg-on-accent text-label font-bold">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
            2ª tela espelho
          </div>
          <span className="text-sm font-bold text-fg-primary truncate max-w-xs sm:max-w-md">
            {scriptTitle}
          </span>
          <span
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono border ${
              isConnected
                ? "bg-[#10B981]/10 text-[#10B981] border-[#10B981]/30"
                : "bg-[#181C26] text-fg-secondary border-[#282E3E]"
            }`}
          >
            <Wifi className="w-3 h-3" />
            {isConnected ? "Sincronizado em Rede" : "Sincronização Ativa"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={isListening ? stopListening : handleStartListening}
            disabled={!isSpeechSupported}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              isListening
                ? "bg-[#10B981]/10 text-[#10B981] border-[#10B981]/40"
                : "bg-[#181C26] text-fg-secondary border-[#282E3E] hover:text-fg-primary"
            }`}
            aria-label={
              isListening
                ? "Desativar microfone do dispositivo do estúdio"
                : "Ativar microfone do dispositivo do estúdio"
            }
            aria-pressed={isListening}
          >
            {isListening ? (
              <Mic className="w-3.5 h-3.5" />
            ) : (
              <MicOff className="w-3.5 h-3.5" />
            )}
            {isListening ? "Microfone ativo" : "Ativar microfone"}
          </button>

          <span
            className={`hidden lg:inline text-[11px] ${
              isConnected ? "text-[#10B981]" : "text-fg-muted"
            }`}
            aria-live="polite"
          >
            {isConnected ? "Conectado ao operador" : "Sem conexão com o operador"}
          </span>

          <button
            onClick={() => setIsMirrored(!isMirrored)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${isMirrored ? "bg-[#EF4444] text-fg-on-accent border-[#EF4444]" : "bg-[#181C26] text-fg-secondary border-[#282E3E]"}`}
          >
            <FlipHorizontal className="w-3.5 h-3.5 inline mr-1" /> Espelho{" "}
            {isMirrored ? "ativado" : "desativado"}
          </button>

          <div className="flex items-center bg-[#181C26] rounded-xl border border-[#282E3E] px-2.5 py-1 text-xs text-fg-secondary">
            <button
              onClick={() => setFontSize((p) => Math.max(40, p - 4))}
              className="w-5 h-5 hover:text-fg-primary"
            >
              A-
            </button>
            <span className="font-mono px-2 text-fg-accent-warm font-bold">
              {fontSize}px
            </span>
            <button
              onClick={() => setFontSize((p) => Math.min(72, p + 4))}
              className="w-5 h-5 hover:text-fg-primary"
            >
              A+
            </button>
          </div>

          <button
            onClick={() => setIsCastModalOpen((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
              isCastModalOpen
                ? "bg-[#EF4444] text-fg-on-accent border-[#EF4444]"
                : "bg-[#181C26] text-fg-secondary border-[#282E3E] hover:text-fg-primary"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 inline mr-1" /> Outro Dispositivo
          </button>

          <button
            onClick={openSeparateWindow}
            className="px-3 py-1.5 rounded-xl bg-[#181C26] text-fg-secondary border border-[#282E3E] text-xs font-semibold hover:text-fg-primary"
          >
            <ExternalLink className="w-3.5 h-3.5 inline mr-1" /> Nova Janela
          </button>
          <button
            onClick={toggleFullscreen}
            className="p-1.5 rounded-xl bg-[#181C26] text-fg-secondary border border-[#282E3E] hover:text-fg-primary"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-[#1F2432] text-fg-secondary hover:bg-[#EF4444] hover:text-fg-on-accent border border-[#2D3546]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!isSecureContext && (
        <div
          role="alert"
          className="px-6 py-2 bg-[#FACC15]/10 border-b border-[#FACC15]/30 text-sm text-[#FDE68A]"
        >
          Esta tela está em um endereço HTTP não seguro. O navegador pode
          bloquear o microfone; abra a segunda tela por HTTPS. localhost só é
          seguro no próprio dispositivo.
        </div>
      )}

      {speechError && (
        <div
          role="alert"
          className="px-6 py-2 bg-[#EF4444]/10 border-b border-[#EF4444]/30 text-sm text-[#FCA5A5]"
        >
          {speechError}
        </div>
      )}

      {isCastModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#12151D] border border-[#282E3E] rounded-3xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#EF4444]" />
                <h3 className="text-base font-bold text-fg-primary">
                  Endereços da 2ª Tela
                </h3>
              </div>
              <button
                onClick={() => setIsCastModalOpen(false)}
                className="p-1 rounded-lg bg-[#1F2432] text-fg-secondary hover:text-fg-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-4">
              <label className="flex items-center gap-1.5 text-xs font-bold text-fg-secondary mb-1.5">
                <Monitor className="w-3.5 h-3.5 text-fg-accent" />
                1. Neste Computador
              </label>
              <div className="flex items-center gap-2 bg-[#181C26] border border-[#282E3E] rounded-xl p-2">
                <input
                  type="text"
                  readOnly
                  value={computerUrl}
                  className="flex-1 bg-transparent text-xs font-mono text-fg-primary outline-none px-2"
                />
                <button
                  onClick={() => handleCopyUrl(computerUrl, "computer")}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1F2432] text-fg-primary text-xs font-bold hover:bg-[#282E3E] transition-colors shrink-0 border border-[#2D3546]"
                >
                  {copiedTarget === "computer" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#10B981]" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="mb-4">
              <label className="flex items-center gap-1.5 text-xs font-bold text-fg-secondary mb-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#EF4444]" />
                2. No Celular / Outro Dispositivo (Wi-Fi)
              </label>
              <div className="flex items-center gap-2 bg-[#181C26] border border-[#282E3E] rounded-xl p-2">
                <input
                  type="text"
                  readOnly
                  value={mobileUrl}
                  className="flex-1 bg-transparent text-xs font-mono text-fg-primary outline-none px-2"
                />
                <button
                  onClick={() => handleCopyUrl(mobileUrl, "mobile")}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EF4444] text-fg-on-accent text-xs font-bold hover:bg-[#DC2626] transition-colors shrink-0"
                >
                  {copiedTarget === "mobile" ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex justify-center mb-4">
              <div className="p-3 bg-white rounded-2xl">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(mobileUrl)}`}
                  alt="QR Code Celular Segunda Tela"
                  className="w-36 h-36"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-fg-secondary bg-[#181C26]/60 px-3 py-2 rounded-xl border border-[#282E3E]">
              <span>Status da transmissão:</span>
              <span className="font-mono font-bold text-[#10B981]">
                {isConnected ? "Socket.IO + Rede Local" : "Rede Local Ativa"}
              </span>
            </div>
          </div>
        </div>
      )}

      <div
        ref={scrollContainerRef}
        className={`flex-1 overflow-y-auto px-10 md:px-28 py-[50vh] scroll-smooth bg-canvas ${isMirrored ? "scale-x-[-1]" : ""}`}
      >
        <div
          className="prompter-script prompter-script--continuous prompter-script--adjustable mx-auto text-fg-primary"
          style={{ "--script-font-size": `${fontSize}px` }}
        >
          {displayBlocks.length === 0 ? (
            <div className="text-center text-fg-muted text-2xl mt-20 animate-pulse">
              Iniciando sistema de projeção...
            </div>
          ) : (
            displayBlocks.map((block, idx) => {
              const isActive = idx === syncData.activeBlockIndex;
              const isPast = idx < syncData.activeBlockIndex;

              return (
                <div
                  key={block.id}
                  id={`hdmi-block-${idx}`}
                  className={`mb-12 transition-opacity duration-300 ${isActive ? "opacity-100" : isPast ? "opacity-25" : "opacity-40"}`}
                >
                  {block.retranca && (
                    <div
                      className="block w-full mb-1 px-2 py-0.5 bg-white text-black font-medium tracking-tight whitespace-pre-wrap break-words"
                      style={{ fontSize: `${fontSize}px`, lineHeight: "1.375" }}
                    >
                      {block.retranca}
                    </div>
                  )}
                  <span>{block.text}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

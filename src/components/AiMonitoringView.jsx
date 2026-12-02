import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, Database, Mic, MicOff, Server, Zap } from "lucide-react";
import { API_BASE_URL } from "../services/apiBaseUrl";
const CONNECTION_CHECK_INTERVAL = 2000;
const CONNECTION_REQUEST_TIMEOUT = 5000;
const AUDIO_LEVEL_UPDATE_INTERVAL = 50;
const AUDIO_LEVEL_SMOOTHING = 0.2;

const connectionStyles = {
  checking: "text-fg-accent-warm",
  connected: "text-green-400",
  disconnected: "text-fg-accent",
  unavailable: "text-fg-muted",
};

const connectionLabels = {
  checking: "Verificando",
  connected: "Conectado",
  disconnected: "Desconectado",
  unavailable: "Não disponível",
};

const getMicrophoneError = (error, { isSecureContext, permissionState }) => {
  const errorName = error?.name || "Erro desconhecido";
  const errorMessage = error?.message
    ? ` Detalhe do navegador: ${error.message}.`
    : "";
  const diagnostics = ` Contexto seguro: ${isSecureContext ? "sim" : "não"}. Estado de permissão reportado: ${permissionState}.`;

  if (error.name === "NotAllowedError" || error.name === "SecurityError") {
    return `A captura de microfone foi recusada (${errorName}).${errorMessage}${diagnostics}`;
  }
  if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
    return `Nenhum microfone foi encontrado (${errorName}).${errorMessage}${diagnostics}`;
  }
  if (error.name === "NotReadableError" || error.name === "TrackStartError") {
    return `O microfone não pôde ser iniciado (${errorName}).${errorMessage}${diagnostics}`;
  }
  return `${errorName}.${errorMessage}${diagnostics}`;
};

const StatusCard = ({ title, status, description, icon: Icon }) => (
  <div
    className={`flex flex-col justify-between rounded-3xl border bg-[#151821] p-5 shadow-xl ${
      status === "connected" ? "border-green-500/40" : "border-[#282E3E]"
    }`}
  >
    <div className="flex items-center justify-between">
      <span className="text-micro font-bold text-fg-muted">{title}</span>
      <div className="flex items-center gap-2">
        <span
          className={`h-2 w-2 rounded-full ${
            status === "connected"
              ? "bg-green-400 shadow-[0_0_8px_#4ade80]"
              : status === "checking"
                ? "bg-[#FACC15]"
                : "bg-[#EF4444]"
          }`}
        />
        <Icon
          className={`h-4 w-4 ${
            status === "connected" ? "text-green-400" : "text-fg-accent"
          }`}
        />
      </div>
    </div>
    <div
      className={`my-3 text-lg font-bold ${connectionStyles[status]}`}
      style={status === "connected" ? { color: "#4ade80" } : undefined}
    >
      {connectionLabels[status]}
    </div>
    <div className="border-t border-[#282E3E] pt-2 text-label text-fg-secondary">
      {description}
    </div>
  </div>
);

export const AiMonitoringView = () => {
  const [apiStatus, setApiStatus] = useState("checking");
  const [databaseStatus, setDatabaseStatus] = useState("checking");
  const [microphoneDeviceStatus, setMicrophoneDeviceStatus] =
    useState("checking");
  const [microphoneDeviceName, setMicrophoneDeviceName] = useState("");
  const [microphoneError, setMicrophoneError] = useState("");
  const [audioLevel, setAudioLevel] = useState(null);
  const [isCapturingAudio, setIsCapturingAudio] = useState(false);
  const audioResourcesRef = useRef(null);
  const animationFrameRef = useRef(null);
  const lastAudioLevelUpdateRef = useRef(0);
  const lastDisplayedLevelUpdateRef = useRef(0);
  const smoothedAudioLevelRef = useRef(null);
  const isStartingMicrophoneRef = useRef(false);
  const isComponentActiveRef = useRef(true);
  const microphonePermissionRef = useRef("prompt");
  const [displayedAudioLevel, setDisplayedAudioLevel] = useState(null);

  useEffect(() => {
    let active = true;
    let timeoutId;

    const checkConnections = async () => {
      const controller = new AbortController();
      const requestTimeout = window.setTimeout(
        () => controller.abort(),
        CONNECTION_REQUEST_TIMEOUT,
      );

      try {
        const response = await fetch(`${API_BASE_URL}/api/roteiros`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!active) return;

        setApiStatus("connected");
        if (!response.ok) {
          setDatabaseStatus("disconnected");
        } else {
          try {
            await response.json();
            if (active) setDatabaseStatus("connected");
          } catch {
            if (active) setDatabaseStatus("disconnected");
          }
        }
      } catch {
        if (active) {
          setApiStatus("disconnected");
          setDatabaseStatus("disconnected");
        }
      } finally {
        window.clearTimeout(requestTimeout);
        if (active) {
          timeoutId = window.setTimeout(
            checkConnections,
            CONNECTION_CHECK_INTERVAL,
          );
        }
      }
    };

    checkConnections();
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, []);

  const stopMicrophone = useCallback((message = "") => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    const resources = audioResourcesRef.current;
    audioResourcesRef.current = null;
    resources?.trackEndHandlers.forEach(([track, handler]) => {
      track.removeEventListener("ended", handler);
    });
    resources?.stream.getTracks().forEach((track) => track.stop());
    if (resources?.audioContext.state !== "closed") {
      resources?.audioContext.close().catch((error) => {
        console.warn("Não foi possível fechar a captura de áudio:", error);
      });
    }

    setIsCapturingAudio(false);
    setMicrophoneDeviceStatus("disconnected");
    setMicrophoneDeviceName("");
    setMicrophoneError(message);
    setAudioLevel(null);
    setDisplayedAudioLevel(null);
    smoothedAudioLevelRef.current = null;
    lastAudioLevelUpdateRef.current = 0;
    lastDisplayedLevelUpdateRef.current = 0;
  }, []);

  useEffect(() => {
    isComponentActiveRef.current = true;
    return () => {
      isComponentActiveRef.current = false;
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      const resources = audioResourcesRef.current;
      audioResourcesRef.current = null;
      resources?.trackEndHandlers.forEach(([track, handler]) => {
        track.removeEventListener("ended", handler);
      });
      resources?.stream.getTracks().forEach((track) => track.stop());
      if (resources?.audioContext.state !== "closed") {
        resources?.audioContext.close().catch((error) => {
          console.warn("Não foi possível fechar a captura de áudio:", error);
        });
      }
    };
  }, []);

  const startMicrophone = useCallback(async () => {
    if (audioResourcesRef.current || isStartingMicrophoneRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicrophoneDeviceStatus("unavailable");
      setMicrophoneError("A captura de áudio não está disponível neste navegador.");
      return;
    }

    isStartingMicrophoneRef.current = true;
    setMicrophoneDeviceStatus("checking");
    setMicrophoneError("");

    let stream;
    let audioContext;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!isComponentActiveRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      if (!stream.getAudioTracks().some((track) => track.readyState === "live")) {
        throw new Error("Nenhum microfone ativo foi encontrado.");
      }

      const AudioContextClass = window.AudioContext;
      if (!AudioContextClass) {
        throw new Error("A análise de áudio não é compatível com este navegador.");
      }

      audioContext = new AudioContextClass();
      await audioContext.resume();
      if (!isComponentActiveRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        await audioContext.close();
        return;
      }
      if (!stream.getAudioTracks().some((track) => track.readyState === "live")) {
        throw new Error("Microfone desconectado durante a inicialização.");
      }

      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      audioContext.createMediaStreamSource(stream).connect(analyser);
      const mutedOutput = audioContext.createGain();
      mutedOutput.gain.value = 0;
      analyser.connect(mutedOutput);
      mutedOutput.connect(audioContext.destination);

      const trackEndHandlers = stream.getTracks().map((track) => {
        const handleTrackEnded = () => {
          stopMicrophone("Microfone desconectado ou permissão revogada.");
        };
        track.addEventListener("ended", handleTrackEnded, { once: true });
        return [track, handleTrackEnded];
      });

      audioResourcesRef.current = {
        stream,
        audioContext,
        analyser,
        trackEndHandlers,
      };
      setIsCapturingAudio(true);
      setMicrophoneError("");
      setMicrophoneDeviceStatus("connected");
      setMicrophoneDeviceName(
        stream.getAudioTracks()[0]?.label || "Microfone detectado no navegador",
      );

      const samples = new Float32Array(analyser.fftSize);
      const updateLevel = () => {
        if (audioResourcesRef.current?.analyser !== analyser) return;
        analyser.getFloatTimeDomainData(samples);
        const now = performance.now();
        if (now - lastAudioLevelUpdateRef.current >= AUDIO_LEVEL_UPDATE_INTERVAL) {
          const rms = Math.sqrt(
            samples.reduce((sum, sample) => sum + sample * sample, 0) /
              samples.length,
          );
          const measuredLevel = Math.max(
            -90,
            Math.min(0, rms > 0 ? 20 * Math.log10(rms) : -90),
          );
          smoothedAudioLevelRef.current =
            smoothedAudioLevelRef.current === null
              ? measuredLevel
              : smoothedAudioLevelRef.current +
                (measuredLevel - smoothedAudioLevelRef.current) *
                  AUDIO_LEVEL_SMOOTHING;
          setAudioLevel(smoothedAudioLevelRef.current);
          lastAudioLevelUpdateRef.current = now;
          if (now - lastDisplayedLevelUpdateRef.current >= 250) {
            setDisplayedAudioLevel(smoothedAudioLevelRef.current);
            lastDisplayedLevelUpdateRef.current = now;
          }
        }
        animationFrameRef.current = requestAnimationFrame(updateLevel);
      };
      updateLevel();
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      if (audioContext && audioContext.state !== "closed") {
        await audioContext.close().catch((closeError) => {
          console.warn("Não foi possível fechar a captura de áudio:", closeError);
        });
      }
      if (isComponentActiveRef.current) {
        console.error("Falha ao capturar áudio do microfone:", {
          name: error?.name,
          message: error?.message,
          isSecureContext: window.isSecureContext,
          permissionState: microphonePermissionRef.current,
        });
        setMicrophoneError(
          getMicrophoneError(error, {
            isSecureContext: window.isSecureContext,
            permissionState: microphonePermissionRef.current,
          }),
        );
        setMicrophoneDeviceStatus("disconnected");
        setMicrophoneDeviceName("");
        setIsCapturingAudio(false);
        setAudioLevel(null);
        setDisplayedAudioLevel(null);
      }
    } finally {
      isStartingMicrophoneRef.current = false;
    }
  }, [stopMicrophone]);

  useEffect(() => {
    let active = true;
    let permissionStatus;

    const checkMicrophoneDevices = async () => {
      if (!navigator.mediaDevices?.enumerateDevices) {
        void startMicrophone();
        return;
      }

      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!active) return;
        const microphones = devices.filter(
          (device) => device.kind === "audioinput",
        );

        if (microphones.length === 0) {
          void startMicrophone();
          return;
        }

        if (microphonePermissionRef.current === "denied") {
          stopMicrophone("Permissão para acessar o microfone negada.");
          return;
        }

        const currentTrack = audioResourcesRef.current?.stream
          .getAudioTracks()
          .find((track) => track.readyState === "live");
        const currentDeviceId = currentTrack?.getSettings().deviceId;
        const currentDeviceMissing =
          currentDeviceId &&
          !microphones.some((device) => device.deviceId === currentDeviceId);
        if (currentTrack && currentDeviceMissing) {
          stopMicrophone("Microfone desconectado.");
        }
        if (
          (!currentTrack || currentDeviceMissing) &&
          !isStartingMicrophoneRef.current
        ) {
          void startMicrophone();
        } else if (currentTrack) {
          setMicrophoneDeviceName(
            currentTrack.label ||
              microphones[0]?.label ||
              "Microfone detectado no navegador",
          );
        }
      } catch (error) {
        if (!active) return;
        stopMicrophone("Não foi possível detectar o microfone.");
        console.warn("Não foi possível detectar os microfones:", error);
      }
    };

    const handlePermissionChange = () => {
      if (!permissionStatus || !active) return;
      microphonePermissionRef.current = permissionStatus.state;
      if (permissionStatus.state === "denied") {
        stopMicrophone("Permissão para acessar o microfone negada.");
      } else if (
        permissionStatus.state === "granted" &&
        !audioResourcesRef.current
      ) {
        void startMicrophone();
      }
    };

    navigator.permissions
      ?.query({ name: "microphone" })
      .then((result) => {
        if (!active) return;
        permissionStatus = result;
        microphonePermissionRef.current = result.state;
        result.addEventListener("change", handlePermissionChange);
        handlePermissionChange();
      })
      .catch(() => {
        // A Permissions API pode não suportar a consulta de microfone.
      });

    navigator.mediaDevices?.addEventListener(
      "devicechange",
      checkMicrophoneDevices,
    );
    checkMicrophoneDevices();

    return () => {
      active = false;
      navigator.mediaDevices?.removeEventListener(
        "devicechange",
        checkMicrophoneDevices,
      );
      permissionStatus?.removeEventListener("change", handlePermissionChange);
    };
  }, [startMicrophone, stopMicrophone]);

  const meterWidth =
    audioLevel === null ? 0 : Math.max(0, Math.min(100, ((audioLevel + 60) / 60) * 100));

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col space-y-6 pb-16">
      <div className="flex flex-col justify-between gap-3 rounded-3xl border border-[#282E3E] bg-[#151821] p-5 shadow-2xl sm:flex-row sm:items-center">
        <div>
          <div className="mb-1 flex items-center gap-2 text-label font-semibold text-fg-muted">
            <span>Diagnóstico do sistema</span>
            <span>·</span>
            <span className="text-fg-accent">Conexões e áudio</span>
          </div>
          <h1 className="text-xl font-bold text-fg-primary sm:text-2xl">
            Telemetria
          </h1>
        </div>
        <div className="flex items-center gap-2 self-start rounded-full border border-[#2D3546] bg-[#181C26] px-3.5 py-1.5 sm:self-auto">
          <span
            className={`h-2 w-2 rounded-full ${
              apiStatus === "connected" && databaseStatus === "connected"
                ? "bg-green-400 shadow-[0_0_8px_#4ade80]"
                : apiStatus === "checking" || databaseStatus === "checking"
                  ? "bg-[#FACC15]"
                  : "bg-[#EF4444]"
            }`}
          />
          <span
            className={`font-mono text-xs font-semibold ${
              apiStatus === "connected" && databaseStatus === "connected"
                ? "text-green-400"
                : "text-fg-primary"
            }`}
            style={
              apiStatus === "connected" && databaseStatus === "connected"
                ? { color: "#4ade80" }
                : undefined
            }
          >
            {apiStatus === "checking" || databaseStatus === "checking"
              ? "VERIFICANDO CONEXÕES"
              : apiStatus === "connected" && databaseStatus === "connected"
                ? "SISTEMA CONECTADO"
                : "FALHA DE CONEXÃO"}
          </span>
        </div>
      </div>

      <section
        aria-label="Status das conexões"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <StatusCard
          title="API"
          status={apiStatus}
          description="Acesso ao servidor da aplicação"
          icon={Server}
        />
        <StatusCard
          title="Banco de dados"
          status={databaseStatus}
          description="Consulta de roteiros pela API"
          icon={Database}
        />
        <StatusCard
          title="Microfone"
          status={microphoneDeviceStatus}
          description={
            microphoneDeviceName ||
            (microphoneDeviceStatus === "unavailable"
              ? "Navegador sem suporte à detecção de dispositivos"
              : "Nenhum dispositivo de entrada detectado")
          }
          icon={microphoneDeviceStatus === "connected" ? Mic : MicOff}
        />
      </section>

      <section className="rounded-3xl border border-[#282E3E] bg-[#151821] p-5 shadow-2xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2D3546] bg-[#1F2432]">
              <Activity className="h-5 w-5 text-fg-accent" />
            </div>
            <div>
              <h2 className="font-bold text-fg-primary">Entrada de áudio</h2>
              <p className="text-xs text-fg-secondary">
                Nível de sinal medido pelo microfone do navegador (dBFS)
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-end justify-between gap-4">
          <span className="font-mono text-3xl font-extrabold tabular-nums text-fg-primary sm:text-4xl">
            {displayedAudioLevel === null
              ? "—"
              : `${displayedAudioLevel.toFixed(1)} dBFS`}
          </span>
          <span className="flex items-center gap-1.5 text-label text-fg-secondary">
            <Zap className="h-3.5 w-3.5 text-fg-accent-warm" />
            {isCapturingAudio ? "Sinal em tempo real" : "Aguardando conexão"}
          </span>
        </div>

        <div
          role="meter"
          aria-label="Nível de entrada de áudio"
          aria-valuemin={-60}
          aria-valuemax={0}
          aria-valuenow={audioLevel ?? -60}
          className="mt-3 h-3 overflow-hidden rounded-full border border-[#282E3E] bg-[#12151D]"
        >
          <div
            className="h-full bg-[#EF4444] transition-[width] duration-75 ease-out"
            style={{ width: `${meterWidth}%` }}
          />
        </div>

        {microphoneError && (
          <p role="alert" className="mt-3 text-xs text-[#F87171]">
            {microphoneError}
          </p>
        )}
      </section>
    </div>
  );
};

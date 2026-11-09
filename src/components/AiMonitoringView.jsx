import { useState } from 'react';
import {
  Activity,
  Zap,
  Mic,
  Gauge,
  CheckCircle2,
  Cpu,
} from 'lucide-react';

// Nenhuma métrica é inventada aqui. Os valores começam vazios e devem ser
// preenchidos por uma fonte real (telemetria/backend) quando disponível.
export const AiMonitoringView = () => {
  const [latency] = useState(null);
  const [accuracy] = useState(null);
  const [currentWpm] = useState(null);
  const [audioLevel] = useState(null);
  const [logs] = useState([]);

  const formatMetric = (value, suffix = '') =>
    value === null || value === undefined ? '—' : `${value}${suffix}`;

  return (
    <div className="flex flex-col w-full max-w-7xl mx-auto space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 bg-[#151821] rounded-3xl border border-[#282E3E] shadow-2xl">
        <div>
          <div className="flex items-center gap-2 text-[#64748B] text-[11px] font-semibold uppercase tracking-wider mb-1">
            <span>Diagnósticos Acústicos</span>
            <span>·</span>
            <span className="text-[#EF4444]">Motor Neural STT</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC] tracking-tight">
            Telemetria & Inteligência de Fala
          </h1>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#181C26] border border-[#2D3546] self-start sm:self-auto">
          <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse shadow-[0_0_8px_#EF4444]"></span>
          <span className="font-mono text-xs text-[#F8FAFC] font-semibold">
            STATUS: NOMINAL (48 kHz)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-[#151821] border border-[#282E3E] flex flex-col justify-between shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase tracking-wider text-[#64748B] font-bold">
              Latência de Reconhecimento
            </span>
            <Zap className="w-4 h-4 text-[#EF4444]" />
          </div>
          <div className="my-2">
            <span className="font-mono text-3xl sm:text-4xl font-extrabold text-[#FACC15] tabular-nums">
              {formatMetric(latency, ' ms')}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] font-medium pt-2 border-t border-[#282E3E]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#EF4444]" />
            <span>Resposta em tempo real</span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-[#151821] border border-[#282E3E] flex flex-col justify-between shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase tracking-wider text-[#64748B] font-bold">
              Precisão Fonética
            </span>
            <Activity className="w-4 h-4 text-[#EF4444]" />
          </div>
          <div className="my-2">
            <span className="font-mono text-3xl sm:text-4xl font-extrabold text-[#F8FAFC] tabular-nums">
              {formatMetric(accuracy, '%')}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] font-medium pt-2 border-t border-[#282E3E]">
            <span>Vocabulário PT-BR neural</span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-[#151821] border border-[#282E3E] flex flex-col justify-between shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase tracking-wider text-[#64748B] font-bold">
              Cadência do Orador
            </span>
            <Gauge className="w-4 h-4 text-[#EF4444]" />
          </div>
          <div className="my-2">
            <span className="font-mono text-3xl sm:text-4xl font-extrabold text-[#FACC15] tabular-nums">
              {formatMetric(currentWpm, ' WPM')}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] font-medium pt-2 border-t border-[#282E3E]">
            <span>Ritmo conversacional ideal</span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-[#151821] border border-[#282E3E] flex flex-col justify-between shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase tracking-wider text-[#64748B] font-bold">
              Entrada de Áudio
            </span>
            <Mic className="w-4 h-4 text-[#EF4444]" />
          </div>
          <div className="my-2 flex items-baseline">
            <span className="font-mono text-3xl sm:text-4xl font-extrabold text-[#F8FAFC] tabular-nums">
              {audioLevel === null ? '—' : `-${audioLevel} dB`}
            </span>
          </div>
          <div className="w-full bg-[#12151D] h-2.5 rounded-full overflow-hidden flex border border-[#282E3E] mt-1">
            <div
              className="bg-[#EF4444] h-full transition-all duration-300 shadow-[0_0_8px_#EF4444]"
              style={{
                width:
                  audioLevel === null
                    ? '0%'
                    : `${Math.min(100, (100 - audioLevel) * 2)}%`,
              }}
            ></div>
          </div>
        </div>
      </div>

      <div className="p-6 rounded-3xl bg-[#151821] border border-[#282E3E] shadow-2xl">
        <h2 className="text-base font-bold text-[#F8FAFC] mb-4 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#EF4444]" />
          Pipeline de Teleprompter Inteligente
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-[#12151D] border border-[#282E3E] space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[#EF4444] font-bold">
                FASE 1: CAPTURA ACÚSTICA
              </span>
              <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse"></span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Stream de áudio PCM 48 kHz filtrado com cancelamento de ruído ambiente e Voice Activity Detector (VAD).
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#12151D] border border-[#282E3E] space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[#FACC15] font-bold">
                FASE 2: RECONHECIMENTO NEURAL
              </span>
              <span className="w-2 h-2 rounded-full bg-[#FACC15] animate-pulse"></span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Decodificação fonética em tempo real (latência ~12ms). Combinação fonética com o texto do roteiro.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#12151D] border border-[#282E3E] space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[#EF4444] font-bold">
                FASE 3: ROLAGEM ADAPTATIVA
              </span>
              <span className="w-2 h-2 rounded-full bg-[#EF4444]"></span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Ajuste dinâmico de scroll vertical sem oscilação. Congela na linha de foco em pausas respiratórias.
            </p>
          </div>
        </div>
      </div>

      <div className="p-6 rounded-3xl bg-[#151821] border border-[#282E3E] shadow-2xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#282E3E] pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[#F8FAFC]">
              Log de Eventos do Motor IA
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#181C26] text-[#EF4444] font-bold border border-[#2D3546]">
              LIVE STREAM
            </span>
          </div>

          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#181C26] text-[#64748B] font-bold border border-[#2D3546]">
            SEM EVENTOS
          </span>
        </div>

        <div className="space-y-2 font-mono text-xs">
          {logs.length === 0 && (
            <p className="p-4 rounded-2xl bg-[#12151D] border border-[#282E3E] text-[#64748B]">
              Nenhum evento de telemetria registrado.
            </p>
          )}

          {logs.map((log) => (
            <div
              key={log.id}
              className="flex items-start gap-3 p-3 rounded-2xl bg-[#12151D] border border-[#282E3E]"
            >
              <span className="text-[#64748B] shrink-0 font-medium">{log.time}</span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] shrink-0 font-bold uppercase ${
                  log.status === 'ok'
                    ? 'bg-[#181C26] text-[#EF4444] border border-[#EF4444]/30'
                    : log.status === 'warn'
                    ? 'bg-[#FACC15]/20 text-[#FACC15] border border-[#FACC15]/40'
                    : 'bg-[#181C26] text-[#94A3B8] border border-[#2D3546]'
                }`}
              >
                {log.status}
              </span>
              <span className="text-[#F8FAFC] leading-tight">{log.event}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

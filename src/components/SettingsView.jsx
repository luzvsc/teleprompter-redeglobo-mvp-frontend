import { useState } from 'react';
import {
  Save,
  Mic,
  Eye,
  User,
  Check,
  RotateCcw,
} from 'lucide-react';

export const SettingsView = ({
  config,
  onSaveConfig,
  showToast,
  leaveRequest,
  onConfirmLeave,
  onDiscardLeave,
  onCancelLeave,
  onDirtyChange,
}) => {
  const [localConfig, setLocalConfig] = useState(config);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const updateLocalConfig = (key, value) => {
    const updatedConfig = { ...localConfig, [key]: value };
    setLocalConfig(updatedConfig);
    onDirtyChange(
      Object.keys(updatedConfig).some(
        (configKey) => updatedConfig[configKey] !== config[configKey],
      ),
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveConfig(localConfig);
    onDirtyChange(false);
    setSavedSuccess(true);
    showToast('Configurações do estúdio salvas com sucesso');
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleSaveAndLeave = () => {
    onSaveConfig(localConfig);
    onDirtyChange(false);
    showToast('Configurações do estúdio salvas com sucesso');
    onConfirmLeave();
  };

  const handleDiscardAndLeave = () => {
    setLocalConfig(config);
    onDirtyChange(false);
    onDiscardLeave();
  };

  const resetDefaults = () => {
    const defaults = {
      microphone: 'Microfone Shure SM7B (Interface USB)',
      audioSampleRate: '48 kHz · SYNC',
      defaultWpm: 140,
      fontSize: 48,
      highContrast: true,
      operatorName: 'Operador Chefe',
      studioName: 'Estúdio Principal 01',
      mirrorMode: false,
      autoScrollEnabled: true,
    };
    setLocalConfig(defaults);
    onSaveConfig(defaults);
    onDirtyChange(false);
    showToast('Configurações restauradas para os padrões de fábrica');
  };

  return (
    <div className="flex flex-col w-full max-w-5xl mx-auto space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 bg-[#151821] rounded-3xl border border-[#282E3E] shadow-2xl">
        <div>
          <div className="flex items-center gap-2 text-fg-muted text-label font-semibold   mb-1">
            <span>Sistema</span>
            <span>·</span>
            <span className="text-fg-accent">Calibração de Estúdio</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-fg-primary ">
            Parâmetros & Hardware
          </h1>
        </div>

        <button
          type="button"
          onClick={resetDefaults}
          className="px-3.5 py-1.5 rounded-xl bg-[#181C26] text-fg-secondary hover:text-fg-accent hover:bg-[#1F2432] text-xs font-semibold border border-[#282E3E] flex items-center gap-1.5 transition-colors self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restaurar Padrões</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="p-6 rounded-3xl bg-[#151821] border border-[#282E3E] shadow-2xl space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#282E3E]">
            <div className="w-8 h-8 rounded-xl bg-[#1F2432] border border-[#2D3546] flex items-center justify-center text-fg-accent">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-fg-primary">
                Dispositivos de Áudio & Captura STT
              </h2>
              <p className="text-xs text-fg-muted">
                Interface de microfone e taxa de amostragem acústica
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-bold text-fg-secondary   mb-1.5">
                Microfone Principal
              </label>
              <input
                type="text"
                value={localConfig.microphone}
                onChange={(e) =>
                  updateLocalConfig('microphone', e.target.value)
                }
                className="w-full bg-[#12151D] text-fg-primary text-xs px-4 py-2.5 rounded-2xl border border-[#282E3E]  focus:border-[#EF4444] transition-colors shadow-inner"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-fg-secondary   mb-1.5">
                Taxa de Amostragem do Driver
              </label>
              <select
                value={localConfig.audioSampleRate}
                onChange={(e) =>
                  updateLocalConfig('audioSampleRate', e.target.value)
                }
                className="w-full bg-[#12151D] text-fg-primary text-xs px-4 py-2.5 rounded-2xl border border-[#282E3E]  focus:border-[#EF4444] transition-colors shadow-inner"
              >
                <option value="48 kHz · SYNC">48 kHz · Broadcast SYNC (Recomendado)</option>
                <option value="44.1 kHz · STD">44.1 kHz · Standard CD Quality</option>
                <option value="96 kHz · HD">96 kHz · Hi-Res Studio Master</option>
              </select>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-[#151821] border border-[#282E3E] shadow-2xl space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#282E3E]">
            <div className="w-8 h-8 rounded-xl bg-[#1F2432] border border-[#2D3546] flex items-center justify-center text-fg-accent">
              <Eye className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-fg-primary">
                Óptica do Teleprompter & Visor de Palco
              </h2>
              <p className="text-xs text-fg-muted">
                Dimensão da fonte e reflexão em espelho
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-bold text-fg-secondary   mb-1.5">
                Tamanho da Fonte (px)
              </label>
              <input
                type="number"
                min="24"
                max="80"
                step="4"
                value={localConfig.fontSize}
                onChange={(e) =>
                  updateLocalConfig(
                    'fontSize',
                    parseInt(e.target.value, 10) || 48,
                  )
                }
                className="w-full bg-[#12151D] text-fg-primary text-xs px-4 py-2.5 rounded-2xl border border-[#282E3E]  focus:border-[#EF4444] font-mono shadow-inner"
              />
              <span className="text-micro text-fg-muted mt-1 block">
                Padrão HDMI: 48px
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-fg-secondary   mb-1.5">
                Espelho Horizontal Beam-Splitter
              </label>
              <button
                type="button"
                onClick={() =>
                  updateLocalConfig('mirrorMode', !localConfig.mirrorMode)
                }
                className={`w-full py-2.5 rounded-2xl text-xs font-bold border transition-all ${
                  localConfig.mirrorMode
                    ? 'bg-[#EF4444] text-fg-on-accent border-[#EF4444] shadow-md shadow-[#EF4444]/20'
                    : 'bg-[#12151D] text-fg-secondary border-[#282E3E] hover:text-fg-primary'
                }`}
              >
                {localConfig.mirrorMode ? 'ATIVADO (Espelho 70/30)' : 'DESATIVADO (Normal)'}
              </button>
              <span className="text-micro text-fg-muted mt-1 block">
                Inverte o eixo X para espelhos ópticos
              </span>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-[#151821] border border-[#282E3E] shadow-2xl space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#282E3E]">
            <div className="w-8 h-8 rounded-xl bg-[#1F2432] border border-[#2D3546] flex items-center justify-center text-fg-accent">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-fg-primary">
                Operação & Identificação da Cabine
              </h2>
              <p className="text-xs text-fg-muted">
                Metadados exibidos no cabeçalho e na rede de estúdios
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-bold text-fg-secondary   mb-1.5">
                Nome do Operador
              </label>
              <input
                type="text"
                value={localConfig.operatorName}
                onChange={(e) =>
                  updateLocalConfig('operatorName', e.target.value)
                }
                className="w-full bg-[#12151D] text-fg-primary text-xs px-4 py-2.5 rounded-2xl border border-[#282E3E]  focus:border-[#EF4444] transition-colors shadow-inner"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-fg-secondary   mb-1.5">
                Identificador da Cabine / Estúdio
              </label>
              <input
                type="text"
                value={localConfig.studioName}
                onChange={(e) =>
                  updateLocalConfig('studioName', e.target.value)
                }
                className="w-full bg-[#12151D] text-fg-primary text-xs px-4 py-2.5 rounded-2xl border border-[#282E3E]  focus:border-[#EF4444] transition-colors shadow-inner"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end pt-2">
          <button
            type="submit"
            className="px-6 py-3 rounded-2xl bg-[#FACC15] text-fg-on-accent text-xs font-bold hover:bg-[#EAB308] transition-all flex items-center gap-2 shadow-lg shadow-[#FACC15]/20 active:scale-95"
          >
            {savedSuccess ? (
              <>
                <Check className="w-4 h-4 stroke-[3]" />
                <span>Salvo com Sucesso!</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Salvar Configurações</span>
              </>
            )}
          </button>
        </div>
      </form>

      {leaveRequest && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-settings-title"
            className="w-full max-w-md rounded-2xl border border-[#2D3546] bg-[#151821] p-6 shadow-2xl"
          >
            <h2
              id="save-settings-title"
              className="text-lg font-bold text-fg-primary"
            >
              Deseja salvar as alterações?
            </h2>
            <p className="mt-2 text-sm text-fg-secondary">
              Salve as configurações antes de trocar de tela ou descarte as
              alterações feitas.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={onCancelLeave}
                className="rounded-xl border border-[#282E3E] px-3 py-2 text-xs font-semibold text-fg-secondary hover:bg-[#1F2432]"
              >
                Continuar editando
              </button>
              <button
                type="button"
                onClick={handleDiscardAndLeave}
                className="rounded-xl border border-[#EF4444]/50 bg-[#EF4444]/15 px-3 py-2 text-xs font-bold text-[#F87171] hover:bg-[#EF4444]/25"
              >
                Descartar alterações
              </button>
              <button
                type="button"
                onClick={handleSaveAndLeave}
                className="rounded-xl bg-[#FACC15] px-3 py-2 text-xs font-bold text-[#12151D] hover:bg-[#EAB308]"
              >
                Salvar alterações
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

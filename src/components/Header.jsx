import {
  User,
  Radio,
  FileEdit,
  Files,
  Activity,
  Sliders,
  Tv,
  // [TASK CATÁLOGO] Ícone da nova aba de controle (mesmo pacote lucide-react).
  LayoutGrid,
  // [UX] Ícone do botão de atalhos restaurado.
  Keyboard,
} from 'lucide-react';

export const Header = ({
  activeScreen,
  onNavigate,
  onOpenSecondScreen,
  onOpenShortcuts,
  scriptsCount = 0,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full bg-[#12151D]/95 backdrop-blur-xl border-b border-[#282E3E] shadow-2xl select-none px-3 sm:px-6">
      <div className="max-w-7xl mx-auto flex items-center justify-between h-[60px] gap-2 sm:gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => onNavigate('teleprompter')}
            className="flex items-center gap-2 group text-left focus:outline-none"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#1F2432] to-[#151821] border border-[#2D3546] flex items-center justify-center shadow-inner group-hover:border-[#EF4444]/60 transition-colors">
              <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse shadow-[0_0_8px_#EF4444]"></span>
            </div>
            <div className="flex items-center gap-1.5 leading-none">
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#F8FAFC]">
                ORATO
              </span>
            </div>
          </button>

        </div>

        <nav className="flex items-center gap-1 p-1 bg-[#181C26] rounded-2xl border border-[#282E3E] shadow-inner shrink-0">
          {/* [TASK CATÁLOGO] Aba inicial de controle, por isso vem primeiro na barra. */}
          <button
            onClick={() => onNavigate('catalogo')}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeScreen === 'catalogo'
                ? 'bg-[#EF4444] text-[#FFFFFF] shadow-md shadow-[#EF4444]/20 scale-[1.02]'
                : 'text-[#94A3B8] hover:text-[#FFFFFF] hover:bg-[#1F2432]'
            }`}
            title="Catálogo & Parâmetros — visão geral dos produtos"
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            {/* Texto oculto só em telas muito estreitas para não estourar a barra. */}
            <span className="hidden sm:inline">Catálogo</span>
          </button>

          <button
            onClick={() => onNavigate('teleprompter')}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeScreen === 'teleprompter'
                ? 'bg-[#EF4444] text-[#FFFFFF] shadow-md shadow-[#EF4444]/20 scale-[1.02]'
                : 'text-[#94A3B8] hover:text-[#FFFFFF] hover:bg-[#1F2432]'
            }`}
          >
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span>Teleprompter</span>
            {activeScreen === 'teleprompter' && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#FACC15] animate-pulse"></span>
            )}
          </button>

          <button
            onClick={() => onNavigate('scripts')}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeScreen === 'scripts'
                ? 'bg-[#EF4444] text-[#FFFFFF] shadow-md shadow-[#EF4444]/20 scale-[1.02]'
                : 'text-[#94A3B8] hover:text-[#FFFFFF] hover:bg-[#1F2432]'
            }`}
          >
            <Files className="w-3.5 h-3.5 shrink-0" />
            <span>Roteiros</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#0C0E14] text-[#94A3B8] font-mono">
              {scriptsCount}
            </span>
          </button>

          <button
            onClick={() => onNavigate('editor')}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeScreen === 'editor'
                ? 'bg-[#EF4444] text-[#FFFFFF] shadow-md shadow-[#EF4444]/20 scale-[1.02]'
                : 'text-[#94A3B8] hover:text-[#FFFFFF] hover:bg-[#1F2432]'
            }`}
          >
            <FileEdit className="w-3.5 h-3.5 shrink-0" />
            <span>Editor</span>
          </button>

          <button
            onClick={() => onNavigate('monitoring')}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeScreen === 'monitoring'
                ? 'bg-[#EF4444] text-[#FFFFFF] shadow-md shadow-[#EF4444]/20 scale-[1.02]'
                : 'text-[#94A3B8] hover:text-[#FFFFFF] hover:bg-[#1F2432]'
            }`}
          >
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>Telemetria</span>
          </button>

          <button
            onClick={() => onNavigate('settings')}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeScreen === 'settings'
                ? 'bg-[#EF4444] text-[#FFFFFF] shadow-md shadow-[#EF4444]/20 scale-[1.02]'
                : 'text-[#94A3B8] hover:text-[#FFFFFF] hover:bg-[#1F2432]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">Configurações</span>
            <span className="md:hidden">Ajustes</span>
          </button>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* [UX] 2ª Tela subiu para a navbar, ao lado do botão de atalhos. */}
          <button
            onClick={onOpenSecondScreen}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#181C26] text-[#F8FAFC] text-xs font-semibold hover:bg-[#1F2432] hover:text-[#EF4444] transition-all border border-[#282E3E] shadow-sm active:scale-95 whitespace-nowrap"
            title="Abrir teleprompter em modo 2ª tela HDMI para palco"
          >
            <Tv className="w-3.5 h-3.5 text-[#EF4444]" />
            <span>2ª Tela</span>
          </button>

          {/* [UX] Botão de atalhos restaurado (havia sido removido por engano). */}
          <button
            onClick={onOpenShortcuts}
            className="p-2 rounded-xl bg-[#181C26] text-[#94A3B8] hover:text-[#FFFFFF] hover:bg-[#1F2432] transition-colors border border-[#282E3E]"
            title="Atalhos de Teclado [?]"
          >
            <Keyboard className="w-3.5 h-3.5" />
          </button>

          <div className="hidden xl:flex items-center gap-2 pl-2 border-l border-[#282E3E]">
            <div className="w-7 h-7 rounded-xl bg-[#1F2432] border border-[#2D3546] flex items-center justify-center text-[#F8FAFC]">
              <User className="w-3.5 h-3.5 text-[#EF4444]" />
            </div>
            {/* [UX] Identificação simplificada: apenas o rótulo fixo "Operador". */}
            <span className="text-[11px] font-semibold text-[#F8FAFC] leading-none">
              Operador
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};

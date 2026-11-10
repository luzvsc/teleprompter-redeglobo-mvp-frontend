import {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useRef,
} from "react";
import { Header } from "./components/Header";
import TeleprompterView from "./components/TeleprompterView";
import { ScriptEditorView } from "./components/ScriptEditorView";
import { ScriptsListView } from "./components/ScriptsListView";
import { SecondScreenModal } from "./components/SecondScreenModal";
import { ShortcutsModal } from "./components/ShortcutsModal";
import { ScreenNavigatorModal } from "./components/ScreenNavigatorModal";
import { AiMonitoringView } from "./components/AiMonitoringView";
import { SettingsView } from "./components/SettingsView";
// [TASK CATÁLOGO] Nova aba de controle: visão geral dos produtos.
import CatalogoView from "./components/CatalogoView";
// [TASK CATÁLOGO] Camada de dados do catálogo (API REST com fallback local)
// e a massa de demonstração usada até a primeira resposta do backend.
import { fetchProducts, MOCK_PRODUCTS } from "./services/catalogoApi";
import {
  fetchScripts,
  createScriptApi,
  updateScriptApi,
  deleteScriptApi,
} from "./services/scriptsApi";
import { Check, Trash2, Edit3, Plus, AlertCircle } from "lucide-react";

const PRESENTER_SCRIPT_KEY = "orato_active_presenter_script";
const SCREEN_HASHES = {
  catalogo: "catalogo",
  teleprompter: "apresentacao",
  editor: "editor",
  scripts: "roteiros",
  monitoring: "monitoramento",
  settings: "configuracoes",
};

export default function App() {
  const [scripts, setScripts] = useState([]);
  const [activeScript, setActiveScript] = useState(() => {
    try {
      const saved = localStorage.getItem(PRESENTER_SCRIPT_KEY);
      if (saved) return JSON.parse(saved);
    } catch (err) {
      console.warn(err);
    }
    return null;
  });

  const [isSecondScreenWindow, setIsSecondScreenWindow] = useState(() => {
    return (
      window.location.hash.replace("#", "").toLowerCase() === "segunda-tela"
    );
  });
  const [pendingNavigation, setPendingNavigation] = useState(null);
  const [isEditorDirty, setIsEditorDirty] = useState(false);
  const [isSettingsDirty, setIsSettingsDirty] = useState(false);
  const navigationRequestId = useRef(0);
  const internalNavigationHash = useRef(null);

  const [activeScreen, setActiveScreen] = useState(() => {
    const hash = window.location.hash.replace("#", "").toLowerCase();
    if (hash === "apresentacao" || hash === "teleprompter")
      return "teleprompter";
    // [TASK CATÁLOGO] Reconhece a aba também quando o link é aberto direto.
    if (hash === "catalogo" || hash === "catalog") return "catalogo";
    if (hash === "editor") return "editor";
    if (hash === "roteiros" || hash === "scripts") return "scripts";
    if (hash === "monitoramento" || hash === "monitoring") return "monitoring";
    if (hash === "configuracoes" || hash === "settings") return "settings";
    // Produtos é a aba inicial quando nenhuma rota específica foi solicitada.
    return "scripts";
  });

  // [TASK CATÁLOGO] Linhas da aba Catálogo. Começa com a massa de demonstração
  // para a tela nunca abrir vazia e é substituída pela resposta da API.
  const [products, setProducts] = useState(() => MOCK_PRODUCTS);

  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isScreenGalleryOpen, setIsScreenGalleryOpen] = useState(() => {
    return window.location.hash.toLowerCase().includes("navegador");
  });

  const [studioConfig, setStudioConfig] = useState(() => {
    try {
      const saved = localStorage.getItem("orato_studio_config");
      if (saved) return JSON.parse(saved);
    } catch (err) {
      console.warn(err);
    }
    return {
      microphone: "Microfone Shure SM7B (Interface USB)",
      audioSampleRate: "48 kHz · SYNC",
      defaultWpm: 140,
      fontSize: 48,
      highContrast: true,
      operatorName: "Operador Chefe",
      studioName: "Estúdio Principal 01",
      mirrorMode: false,
      autoScrollEnabled: true,
    };
  });

  const [toast, setToast] = useState({
    visible: false,
    text: "",
    icon: "check",
  });

  const showToast = useCallback((text, icon = "check") => {
    setToast({ visible: true, text, icon });
    setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 2800);
  }, []);

  useEffect(() => {
    if (activeScreen !== "editor" || !isEditorDirty) return undefined;

    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [activeScreen, isEditorDirty]);

  useEffect(() => {
    let active = true;
    fetchScripts()
      .then((data) => {
        if (!active) return;
        setScripts(data);
        setActiveScript((prev) => prev || data[0] || null);
      })
      .catch((err) => {
        console.warn(err);
      });
    return () => {
      active = false;
    };
  }, []);

  // [TASK CATÁLOGO] Busca o catálogo no backend. fetchProducts() nunca rejeita:
  // em caso de falha devolve o cache local ou a massa de demonstração.
  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((data) => {
        if (!active) return;
        setProducts(data);
      })
      .catch((err) => {
        console.warn(err);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      if (activeScript) {
        localStorage.setItem(
          PRESENTER_SCRIPT_KEY,
          JSON.stringify(activeScript),
        );
      } else {
        localStorage.removeItem(PRESENTER_SCRIPT_KEY);
      }
    } catch (err) {
      console.warn(err);
    }
  }, [activeScript]);

  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === PRESENTER_SCRIPT_KEY) {
        try {
          setActiveScript(e.newValue ? JSON.parse(e.newValue) : null);
        } catch (err) {
          console.warn(err);
        }
      } else if (e.key === "orato_studio_config" && e.newValue) {
        try {
          setStudioConfig(JSON.parse(e.newValue));
        } catch (err) {
          console.warn(err);
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const commitNavigation = useCallback((screen, discardUnsavedDraft = false) => {
    if (activeScreen === "editor" && screen !== "editor") {
      setIsEditorDirty(false);
      if (
        discardUnsavedDraft &&
        activeScript?.isNew &&
        !activeScript?._id
      ) {
        setActiveScript(null);
      }
    }
    if (activeScreen === "settings" && screen !== "settings") {
      setIsSettingsDirty(false);
    }
    setPendingNavigation(null);
    setIsSecondScreenWindow(false);
    setActiveScreen(screen);
    const nextHash = SCREEN_HASHES[screen];
    if (nextHash && window.location.hash !== `#${nextHash}`) {
      internalNavigationHash.current = nextHash;
      window.location.hash = nextHash;
    }
  }, [activeScreen, activeScript]);

  const navigateTo = useCallback((screen) => {
    if (
      (activeScreen === "editor" && screen !== "editor" && isEditorDirty) ||
      (activeScreen === "settings" && screen !== "settings" && isSettingsDirty)
    ) {
      navigationRequestId.current += 1;
      setPendingNavigation({
        screen,
        requestId: navigationRequestId.current,
      });
      return;
    }
    commitNavigation(screen, true);
  }, [activeScreen, isEditorDirty, isSettingsDirty, commitNavigation]);

  const confirmPendingNavigation = useCallback((discardChanges = false) => {
    if (!pendingNavigation) return;
    const { screen } = pendingNavigation;
    commitNavigation(screen, discardChanges);
  }, [pendingNavigation, commitNavigation]);

  useLayoutEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace("#", "").toLowerCase();
      if (internalNavigationHash.current === hash) {
        internalNavigationHash.current = null;
        return;
      }
      if (hash === "segunda-tela") {
        setIsSecondScreenWindow(true);
        return;
      }
      setIsSecondScreenWindow(false);
      const screenByHash = {
        catalogo: "catalogo",
        catalog: "catalogo",
        editor: "editor",
        roteiros: "scripts",
        scripts: "scripts",
        monitoramento: "monitoring",
        monitoring: "monitoring",
        configuracoes: "settings",
        settings: "settings",
        apresentacao: "teleprompter",
        teleprompter: "teleprompter",
      };
      const requestedScreen = screenByHash[hash];

      if (hash === "navegador") {
        setIsScreenGalleryOpen(true);
        return;
      }
      if (!requestedScreen) return;
      if (
        activeScreen === "editor" &&
        requestedScreen !== "editor" &&
        isEditorDirty
      ) {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}#editor`,
        );
        navigationRequestId.current += 1;
        setPendingNavigation({
          screen: requestedScreen,
          requestId: navigationRequestId.current,
        });
        return;
      }
      if (
        activeScreen === "settings" &&
        requestedScreen !== "settings" &&
        isSettingsDirty
      ) {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}#configuracoes`,
        );
        navigationRequestId.current += 1;
        setPendingNavigation({
          screen: requestedScreen,
          requestId: navigationRequestId.current,
        });
        return;
      }
      commitNavigation(requestedScreen, true);
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [activeScreen, isEditorDirty, isSettingsDirty, commitNavigation]);

  const handleOpenSecondScreen = useCallback(() => {
    try {
      if (activeScript) {
        localStorage.setItem(
          PRESENTER_SCRIPT_KEY,
          JSON.stringify(activeScript),
        );
      }
    } catch (err) {
      console.warn(err);
    }

    const secondScreenUrl = `${window.location.origin}${window.location.pathname}#segunda-tela`;
    const popup = window.open(
      secondScreenUrl,
      "ORATO_SEGUNDA_TELA",
      "width=1280,height=720,menubar=no,toolbar=no,location=no,status=no",
    );

    if (popup) {
      popup.focus();
      showToast("2ª Tela aberta em nova janela", "check");
    } else {
      setIsSecondScreenWindow(true);
      window.location.hash = "segunda-tela";
    }
  }, [activeScript, showToast]);

  useEffect(() => {
    try {
      localStorage.setItem("orato_studio_config", JSON.stringify(studioConfig));
    } catch (err) {
      console.warn(err);
    }
  }, [studioConfig]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const target = e.target;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }

      if (e.key === "Escape") {
        setIsShortcutsOpen(false);
        setIsScreenGalleryOpen(false);
        if (isSecondScreenWindow) {
          if (window.opener) {
            window.close();
          } else {
            navigateTo("teleprompter");
          }
        }
      } else if (e.key === "2" && !isSecondScreenWindow) {
        handleOpenSecondScreen();
      } else if ((e.key === "e" || e.key === "E") && !isSecondScreenWindow) {
        navigateTo("editor");
      } else if ((e.key === "r" || e.key === "R") && !isSecondScreenWindow) {
        navigateTo("scripts");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSecondScreenWindow, handleOpenSecondScreen, navigateTo]);

  // Atualizado: Agora recebe o payload completo montado pelo ScriptEditorView
  const handleSaveScript = async (updatedScript) => {
    try {
      // [FIX ID] O backend devolve `_id` (Mongoose) e não `id`. Sem essa linha,
      // toda gravação caía no ramo de criação e duplicava o roteiro.
      const scriptId = updatedScript._id || updatedScript.id;
      let saved;
      if (updatedScript.isNew || !scriptId) {
        saved = await createScriptApi(updatedScript);
        setScripts((prev) => [
          saved,
          ...prev.filter((s) => s._id !== saved._id),
        ]);
      } else {
        saved = await updateScriptApi(scriptId, updatedScript);
        setScripts((prev) =>
          prev.some((s) => s._id === saved._id)
            ? prev.map((s) => (s._id === saved._id ? saved : s))
            : [saved, ...prev],
        );
      }

      // Adicionamos a flag isNew como false após salvar para não criar duplicatas se clicar em salvar de novo
      const merged = { ...saved, isNew: false };
      setActiveScript(merged);
      showToast(`Roteiro "${merged.titulo}" salvo com sucesso`, "check");
      return merged;
    } catch (err) {
      showToast(`Erro ao salvar: ${err.message}`, "alert");
      return null;
    }
  };

  const handleDeleteScript = async (scriptId) => {
    try {
      if (scriptId) {
        await deleteScriptApi(scriptId);
      }
      setScripts((prev) => {
        const remaining = prev.filter((s) => s._id !== scriptId);
        if (activeScript?._id === scriptId) {
          setActiveScript(remaining[0] || null);
        }
        return remaining;
      });
      navigateTo("scripts");
      showToast("Roteiro excluído", "trash");
    } catch (err) {
      showToast(`Erro ao excluir: ${err.message}`, "alert");
    }
  };

  // Atualizado para o formato de Retranca e Lauda
  const handleCreateNewScript = () => {
    setActiveScript({
      titulo: "Novo Roteiro de Estúdio",
      status: "Rascunho",
      blocos: [{ retranca: "Abertura", lauda: "" }],
      isNew: true,
    });
    setIsEditorDirty(false);
    navigateTo("editor");
    showToast("Novo roteiro aberto no editor", "plus");
  };

  const handleSelectScriptToPresent = (script) => {
    setActiveScript(script);
    navigateTo("teleprompter");
    showToast(
      `Iniciando teleprompter: ${script.titulo || script.title}`,
      "check",
    );
  };

  const handleEditScript = (script) => {
    setActiveScript(script);
    setIsEditorDirty(false);
    navigateTo("editor");
  };

  if (isSecondScreenWindow) {
    return (
      <SecondScreenModal
        key={`${studioConfig.fontSize}-${studioConfig.mirrorMode}`}
        isOpen={true}
        onClose={() => {
          if (window.opener) {
            window.close();
          } else {
            navigateTo("teleprompter");
          }
        }}
        script={activeScript}
        config={studioConfig}
      />
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-fg-primary font-sans antialiased selection:bg-[#EF4444] selection:text-fg-on-accent">
      <Header
        activeScreen={activeScreen}
        onNavigate={navigateTo}
        onNewScript={handleCreateNewScript}
        onOpenSecondScreen={handleOpenSecondScreen}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        onOpenScreenGallery={() => setIsScreenGalleryOpen(true)}
        studioConfig={studioConfig}
        operatorName={studioConfig.operatorName}
        scriptsCount={scripts.length}
      />

      <main className="relative min-h-[calc(100vh-4rem)] w-full max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* [TASK CATÁLOGO] Renderização da aba inicial de controle. */}
        {activeScreen === "catalogo" && <CatalogoView products={products} />}

        {activeScreen === "teleprompter" && (
          <TeleprompterView
            key={activeScript?._id || "empty"}
            script={activeScript || {}}
            config={studioConfig}
            onEndPresentation={() => navigateTo("scripts")}
            onOpenSecondScreen={handleOpenSecondScreen}
          />
        )}

        {activeScreen === "editor" && (
          <ScriptEditorView
            key={activeScript?._id || "draft"}
            script={
              activeScript || {
                titulo: "Novo Roteiro de Estúdio",
                blocos: [{ retranca: "Abertura", lauda: "" }],
                isNew: true,
              }
            }
            onSave={handleSaveScript}
            onDelete={handleDeleteScript}
            onCancel={() => navigateTo("scripts")}
            onStartPresentation={() => navigateTo("teleprompter")}
            leaveRequest={pendingNavigation}
            onConfirmLeave={() => confirmPendingNavigation(false)}
            onDiscardLeave={() => confirmPendingNavigation(true)}
            onCancelLeave={() => setPendingNavigation(null)}
            onDirtyChange={setIsEditorDirty}
          />
        )}

        {activeScreen === "scripts" && (
          <ScriptsListView
            onSelectScriptToPresent={handleSelectScriptToPresent}
            onEditScript={handleEditScript}
            onDeleteScript={handleDeleteScript}
            onNewScript={handleCreateNewScript}
            showToast={showToast}
          />
        )}

        {activeScreen === "monitoring" && <AiMonitoringView />}

        {activeScreen === "settings" && (
          <SettingsView
            config={studioConfig}
            onSaveConfig={(newConfig) => setStudioConfig(newConfig)}
            showToast={showToast}
            leaveRequest={pendingNavigation}
            onConfirmLeave={() => confirmPendingNavigation(false)}
            onDiscardLeave={() => confirmPendingNavigation(true)}
            onCancelLeave={() => setPendingNavigation(null)}
            onDirtyChange={setIsSettingsDirty}
          />
        )}
      </main>

      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

      <ScreenNavigatorModal
        isOpen={isScreenGalleryOpen}
        onClose={() => setIsScreenGalleryOpen(false)}
        onNavigate={navigateTo}
        onOpenSecondScreen={handleOpenSecondScreen}
      />

      <div
        className={`fixed bottom-6 right-6 bg-[#181C26] text-fg-primary px-4 py-2.5 rounded-2xl shadow-2xl border border-[#2D3546] flex items-center gap-2.5 transition-all duration-300 z-50 ${
          toast.visible
            ? "translate-y-0 opacity-100 scale-100"
            : "translate-y-12 opacity-0 scale-95 pointer-events-none"
        }`}
      >
        {toast.icon === "trash" ? (
          <Trash2 className="w-4 h-4 text-fg-accent" />
        ) : toast.icon === "alert" ? (
          <AlertCircle className="w-4 h-4 text-fg-accent" />
        ) : toast.icon === "edit" ? (
          <Edit3 className="w-4 h-4 text-fg-accent-warm" />
        ) : toast.icon === "plus" ? (
          <Plus className="w-4 h-4 text-fg-accent-warm" />
        ) : (
          <Check className="w-4 h-4 text-fg-accent-warm" />
        )}
        <span className="text-xs font-semibold">{toast.text}</span>
      </div>
    </div>
  );
}

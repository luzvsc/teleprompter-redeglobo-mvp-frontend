import { useState, useEffect, useCallback } from "react";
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
    const hash = window.location.hash.replace("#", "").toLowerCase();
    return hash === "segunda-tela" || hash.startsWith("hdmi");
  });

  const [activeScreen, setActiveScreen] = useState(() => {
    const hash = window.location.hash.replace("#", "").toLowerCase();
    // [TASK CATÁLOGO] Reconhece a aba também quando o link é aberto direto.
    if (hash === "catalogo" || hash === "catalog") return "catalogo";
    if (hash === "editor") return "editor";
    if (hash === "roteiros" || hash === "scripts") return "scripts";
    if (hash === "monitoramento" || hash === "monitoring") return "monitoring";
    if (hash === "configuracoes" || hash === "settings") return "settings";
    // [TASK CATÁLOGO] Alteração 1: o Catálogo & Parâmetros passa a ser a aba
    // inicial de controle (antes o app abria no teleprompter).
    return "catalogo";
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
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace("#", "").toLowerCase();
      if (hash === "segunda-tela" || hash.startsWith("hdmi")) {
        setIsSecondScreenWindow(true);
        return;
      }
      setIsSecondScreenWindow(false);
      // [TASK CATÁLOGO] Rota da nova aba de controle.
      if (hash === "catalogo" || hash === "catalog")
        setActiveScreen("catalogo");
      else if (hash === "editor") setActiveScreen("editor");
      else if (hash === "roteiros" || hash === "scripts")
        setActiveScreen("scripts");
      else if (hash === "monitoramento" || hash === "monitoring")
        setActiveScreen("monitoring");
      else if (hash === "configuracoes" || hash === "settings")
        setActiveScreen("settings");
      else if (hash === "apresentacao" || hash === "teleprompter")
        setActiveScreen("teleprompter");
      else if (hash === "navegador") setIsScreenGalleryOpen(true);
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const navigateTo = (screen) => {
    setIsSecondScreenWindow(false);
    setActiveScreen(screen);
    const hashMap = {
      // [TASK CATÁLOGO] Mapeamento do hash da nova aba.
      catalogo: "catalogo",
      teleprompter: "apresentacao",
      editor: "editor",
      scripts: "roteiros",
      monitoring: "monitoramento",
      settings: "configuracoes",
    };
    window.location.hash = hashMap[screen];
  };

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
  }, [isSecondScreenWindow, handleOpenSecondScreen]);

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
  const handleCreateNewScript = async () => {
    try {
      const created = await createScriptApi({
        titulo: "Novo Roteiro de Estúdio",
        status: "Rascunho",
        blocos: [
          {
            retranca: "Abertura",
            lauda:
              '<p class="mb-4"><strong>Insira aqui a fala de abertura do apresentador.</strong> O algoritmo do Orato Estúdio acompanhará a sua fala em tempo real.</p><p>Digite os parágrafos subsequentes com clareza.</p>',
          },
        ],
      });
      setScripts((prev) => [
        created,
        ...prev.filter((s) => s._id !== created._id),
      ]);
      setActiveScript(created);
      navigateTo("editor");
      showToast("Novo roteiro criado no editor", "plus");
    } catch (err) {
      showToast(`Erro ao criar roteiro: ${err.message}`, "alert");
    }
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
    navigateTo("editor");
  };

  if (isSecondScreenWindow) {
    return (
      <SecondScreenModal
        isOpen={true}
        onClose={() => {
          if (window.opener) {
            window.close();
          } else {
            navigateTo("teleprompter");
          }
        }}
        script={activeScript}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0C0E14] text-[#F8FAFC] font-sans antialiased selection:bg-[#EF4444] selection:text-[#FFFFFF]">
      <Header
        activeScreen={activeScreen}
        onNavigate={navigateTo}
        onNewScript={handleCreateNewScript}
        onOpenSecondScreen={handleOpenSecondScreen}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        onOpenScreenGallery={() => setIsScreenGalleryOpen(true)}
        studioConfig={studioConfig}
        scriptsCount={scripts.length}
      />

      <main className="relative min-h-[calc(100vh-4rem)] w-full max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* [TASK CATÁLOGO] Renderização da aba inicial de controle. */}
        {activeScreen === "catalogo" && <CatalogoView products={products} />}

        {activeScreen === "teleprompter" && (
          <TeleprompterView
            key={activeScript?._id || "empty"}
            script={activeScript || {}}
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
            onStartPresentation={async (s) => {
              const saved = await handleSaveScript(s);
              setActiveScript(saved || s);
              navigateTo("teleprompter");
            }}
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
        className={`fixed bottom-6 right-6 bg-[#181C26] text-[#F8FAFC] px-4 py-2.5 rounded-2xl shadow-2xl border border-[#2D3546] flex items-center gap-2.5 transition-all duration-300 z-50 ${
          toast.visible
            ? "translate-y-0 opacity-100 scale-100"
            : "translate-y-12 opacity-0 scale-95 pointer-events-none"
        }`}
      >
        {toast.icon === "trash" ? (
          <Trash2 className="w-4 h-4 text-[#EF4444]" />
        ) : toast.icon === "alert" ? (
          <AlertCircle className="w-4 h-4 text-[#EF4444]" />
        ) : toast.icon === "edit" ? (
          <Edit3 className="w-4 h-4 text-[#FACC15]" />
        ) : toast.icon === "plus" ? (
          <Plus className="w-4 h-4 text-[#FACC15]" />
        ) : (
          <Check className="w-4 h-4 text-[#FACC15]" />
        )}
        <span className="text-xs font-semibold">{toast.text}</span>
      </div>
    </div>
  );
}

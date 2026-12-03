import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { TOUR_STEPS } from "./helpContent";

const progressKey = (username) => `avicontrol_learning_progress_${username || "user"}`;
const seenKey = (username) => `avicontrol_learning_seen_${username || "user"}`;

function readProgress(username) {
  try {
    const value = Number(localStorage.getItem(progressKey(username)));
    return Number.isInteger(value) && value >= 0 && value < TOUR_STEPS.length ? value : 0;
  } catch {
    return 0;
  }
}

function findGuideTarget(step) {
  if (step.target.startsWith("tour-")) {
    return [...document.querySelectorAll(`[data-avicontrol-tour="${step.target}"]`)].find((node) => node.getBoundingClientRect().width > 0);
  }
  const main = document.querySelector("main");
  if (!main) return null;
  if (step.target === "heading") return main.querySelector("h1");
  if (step.target === "farm-card") return main.querySelector('a[href^="/granjas/"]');
  if (step.target === "farm-galpones-tab") return [...main.querySelectorAll("button")].find((button) => /^Galpones\b/i.test(button.innerText));
  if (step.target === "farm-lotes-tab") return [...main.querySelectorAll("button")].find((button) => /^Lotes\b/i.test(button.innerText));
  if (step.target === "filter-type") return main.querySelector("select");
  if (step.target === "tab-nav") {
    const buttons = [...main.querySelectorAll("button")];
    const tab = step.match
      ? buttons.find((button) => button.innerText.toLocaleLowerCase().includes(step.match.toLocaleLowerCase()))
      : buttons.find((button) => /Materias Primas|Inventario/.test(button.innerText));
    return tab?.closest("nav") || tab?.parentElement || main.querySelector("nav") || null;
  }
  if (step.target === "product-card") return [...main.querySelectorAll("button")].find((button) => button.querySelector("p"));
  if (step.target === "action") {
    const buttons = [...main.querySelectorAll("button")].filter((button) => button.getBoundingClientRect().width > 0);
    return buttons.find((button) => /nuev[oa]s?|registrar|crear|agregar|fabricar|guardar|generar/i.test(button.innerText)) || buttons[0] || null;
  }
  if (step.target === "search") {
    return main.querySelector('input[type="search"], input[placeholder*="buscar" i], [role="tablist"]') || null;
  }
  if (step.target === "list") return main.querySelector("table, [role='table'], [role='list']") || main.querySelector("h2") || main.querySelector("section");
  return null;
}

export function LearningAssistant() {
  const { usuario, cargando } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const username = usuario?.username;
  const [stepIndex, setStepIndex] = useState(0);
  const [tourSteps, setTourSteps] = useState(TOUR_STEPS);
  const [moduleTour, setModuleTour] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [spotlight, setSpotlight] = useState(null);

  useEffect(() => {
    if (cargando || !username) return;
    try {
      if (!localStorage.getItem(seenKey(username))) {
        localStorage.setItem(seenKey(username), "1");
        setStepIndex(readProgress(username));
        setTourOpen(true);
      }
    } catch {
      // El recorrido también puede iniciarse manualmente si el almacenamiento está bloqueado.
    }
  }, [cargando, username]);

  const closeTour = useCallback(() => {
    if (!moduleTour) {
      try { localStorage.setItem(progressKey(username), String(stepIndex)); } catch { /* opcional */ }
    }
    setTourOpen(false);
    setSpotlight(null);
  }, [moduleTour, stepIndex, username]);

  const startTour = useCallback(() => {
    setTourSteps(TOUR_STEPS);
    setModuleTour(false);
    setStepIndex(readProgress(username));
    setTourOpen(true);
  }, [username]);

  useEffect(() => {
    const onStart = () => startTour();
    window.addEventListener("avicontrol:start-learning-tour", onStart);
    return () => window.removeEventListener("avicontrol:start-learning-tour", onStart);
  }, [startTour]);

  useEffect(() => {
    const onModuleStart = (event) => {
      const { route, steps } = event.detail || {};
      if (!route || !Array.isArray(steps) || steps.length === 0) return;
      setTourSteps(steps);
      setModuleTour(true);
      setStepIndex(0);
      setSpotlight(null);
      setTourOpen(true);
      navigate(route);
    };
    window.addEventListener("avicontrol:start-module-guide", onModuleStart);
    return () => window.removeEventListener("avicontrol:start-module-guide", onModuleStart);
  }, [navigate]);

  const finishTour = useCallback(() => {
    if (!moduleTour) {
      try {
        localStorage.removeItem(progressKey(username));
        localStorage.setItem(seenKey(username), "1");
      } catch {
        // No impide completar el recorrido si el almacenamiento está bloqueado.
      }
    }
    setTourOpen(false);
    setSpotlight(null);
  }, [moduleTour, username]);

  const step = tourSteps[stepIndex];
  useEffect(() => {
    if (!tourOpen || !step) return undefined;

    let frame = 0;
    const locate = () => {
      const target = findGuideTarget(step);
      if (!target) {
        if (step.optional) {
          setSpotlight(null);
          return;
        }
        setSpotlight(null);
        return;
      }
      target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      const rect = target.getBoundingClientRect();
      setSpotlight({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
    };
    frame = window.requestAnimationFrame(locate);
    const update = () => {
      const target = findGuideTarget(step);
      if (!target) return setSpotlight(null);
      const rect = target.getBoundingClientRect();
      setSpotlight({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
    };
    const advanceAfterTargetClick = () => {
      if (step.allowClick) setStepIndex((current) => Math.min(current + 1, tourSteps.length - 1));
    };
    const clickableTarget = step.allowClick ? findGuideTarget(step) : null;
    clickableTarget?.addEventListener("click", advanceAfterTargetClick);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      observer.disconnect();
      clickableTarget?.removeEventListener("click", advanceAfterTargetClick);
    };
  }, [location.pathname, step, stepIndex, tourOpen, tourSteps.length]);

  const next = () => {
    if (stepIndex === tourSteps.length - 1) return finishTour();
    const nextIndex = stepIndex + 1;
    setStepIndex(nextIndex);
    if (!moduleTour) {
      try { localStorage.setItem(progressKey(username), String(nextIndex)); } catch { /* opcional */ }
    }
  };
  const previous = () => {
    const previousIndex = Math.max(0, stepIndex - 1);
    setStepIndex(previousIndex);
    if (!moduleTour) {
      try { localStorage.setItem(progressKey(username), String(previousIndex)); } catch { /* opcional */ }
    }
  };
  const skip = () => finishTour();

  return (
    <>
      {tourOpen && (
        <div className="fixed inset-0 z-[80]" aria-label="Recorrido guiado">
          {spotlight ? (
            <>
              <div className="absolute bg-black/55" style={{ inset: `0 0 calc(100% - ${Math.max(0, spotlight.top)}px) 0` }} />
              <div className="absolute bg-black/55" style={{ top: spotlight.top, left: 0, width: Math.max(0, spotlight.left), height: spotlight.height }} />
              <div className="absolute bg-black/55" style={{ top: spotlight.top, left: spotlight.left + spotlight.width, right: 0, height: spotlight.height }} />
              <div className="absolute bg-black/55" style={{ top: spotlight.top + spotlight.height, left: 0, right: 0, bottom: 0 }} />
              <div className={`absolute rounded-xl border-4 border-[var(--accent)] shadow-[0_0_0_3px_rgba(255,255,255,0.8)] ${step.allowClick ? "pointer-events-none" : ""}`} style={{ top: spotlight.top - 4, left: spotlight.left - 4, width: spotlight.width + 8, height: spotlight.height + 8 }} />
            </>
          ) : <div className="absolute inset-0 bg-black/60" />}
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="learning-tour-title"
            className="absolute bottom-4 left-4 right-4 md:bottom-8 md:left-auto md:right-8 md:w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-2xl text-[var(--text-primary)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-[var(--text-secondary)]">{moduleTour ? "Guía del módulo" : "Recorrido general"} · {stepIndex + 1} de {tourSteps.length}</p>
                <h2 id="learning-tour-title" className="mt-2 text-xl font-black">{step.title}</h2>
              </div>
              <button type="button" onClick={closeTour} className="rounded-lg p-2 hover:bg-[var(--bg-secondary)]" aria-label="Pausar recorrido">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">{step.body}</p>
            {step.allowClick && <p className="mt-2 text-xs font-bold text-[var(--text-primary)]">Haz clic en el elemento resaltado para continuar.</p>}
            {!spotlight && !step.optional && <p className="mt-2 text-xs text-[var(--text-secondary)]">Este elemento no está visible en esta pantalla. Puedes continuar; el recorrido se adapta a las opciones disponibles.</p>}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <button type="button" onClick={skip} className="text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Omitir recorrido</button>
              <div className="flex gap-2">
                {stepIndex > 0 && <button type="button" onClick={previous} className="btn-secondary" aria-label="Paso anterior"><ChevronLeft className="h-4 w-4" /> Atrás</button>}
                <button type="button" onClick={next} className="btn-primary">{stepIndex === tourSteps.length - 1 ? <><Check className="h-4 w-4" /> Terminar</> : <>Siguiente <ChevronRight className="h-4 w-4" /></>}</button>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

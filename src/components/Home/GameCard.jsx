import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";
import { ChevronRight, X } from "lucide-react";

/**
 * Carte d'un jeu sur l'accueil. Au clic, ouvre une fenêtre de choix du mode de jeu.
 * @param {Array<{to: string, title: string, description?: string}>} modes - Modes proposés ;
 *   si vide, la fenêtre indique que le jeu n'est pas encore disponible.
 */
function GameCard({ src, title, imagePosition, modes = [] }) {
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);

  return (
    <>
      <button
        type="button"
        className="h-24 w-full text-left rounded-xl flex items-center bg-right bg-no-repeat cursor-pointer"
        style={{
          backgroundImage: src ? `url(${src})` : undefined,
          backgroundPosition: imagePosition,
        }}
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
      >
        <div className="w-full h-full rounded-xl bg-gradient-to-r from-secondary from-40% flex items-center pl-8 border border-secondary hover:border-accent hover:shadow-xl transition dark:from-dark-secondary dark:from-40% dark:border-dark-secondary dark:hover:border-accent dark:hover:shadow-xl">
          <p className="font-bold text-4xl max-[600px]:text-2xl text-title dark:text-dark-title transition-colors">
            {title}
          </p>
        </div>
      </button>

      {isOpen && (
        <GameModeDialog src={src} title={title} modes={modes} onClose={close} />
      )}
    </>
  );
}

function GameModeDialog({ src, title, modes, onClose }) {
  const titleId = useId();
  const firstOptionRef = useRef(null);

  // Fermeture avec Échap, focus sur le premier choix, et pas de défilement de la page derrière
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    firstOptionRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      style={{ animation: "dialog-fade-in 0.15s ease-out both" }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-secondary-accent bg-primary shadow-2xl dark:bg-dark-primary dark:border-dark-secondary"
        style={{ animation: "dialog-pop-in 0.2s ease-out both" }}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Bandeau avec l'artwork du jeu, fondu vers le fond de la fenêtre */}
        <div
          className="relative h-32 bg-secondary bg-cover dark:bg-dark-secondary"
          style={{
            backgroundImage: src ? `url(${src})` : undefined,
            backgroundPosition: "center 20%",
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/50 to-transparent dark:from-dark-primary dark:via-dark-primary/50" />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-lg border border-secondary-accent bg-primary/80 text-title backdrop-blur hover:border-accent hover:text-accent transition dark:bg-dark-primary/80 dark:border-black dark:text-dark-title dark:hover:border-accent dark:hover:text-accent"
        >
          <X size={18} />
        </button>

        <div className="relative -mt-8 px-6 pb-6 max-[600px]:px-5 max-[600px]:pb-5">
          <h2
            id={titleId}
            className="text-2xl font-bold text-title dark:text-dark-title"
          >
            {title}
          </h2>
          <p className="mt-1 text-sm text-subtitle dark:text-dark-subtitle">
            {modes.length > 0
              ? "Choisis un mode de jeu"
              : "Ce jeu n'est pas encore disponible 🏗️"}
          </p>

          {modes.length > 0 && (
            <div className="mt-5 flex flex-col gap-3">
              {modes.map((mode, index) => (
                <Link
                  key={mode.to}
                  ref={index === 0 ? firstOptionRef : undefined}
                  to={mode.to}
                  className="group flex items-center justify-between gap-4 rounded-xl border border-secondary bg-secondary px-5 py-4 hover:border-accent hover:shadow-lg focus:outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30 transition dark:bg-dark-secondary dark:border-dark-secondary dark:hover:border-accent dark:focus-visible:border-accent"
                >
                  <div>
                    <p className="text-lg font-bold text-title dark:text-dark-title">
                      {mode.title}
                    </p>
                    {mode.description && (
                      <p className="text-sm text-subtitle dark:text-dark-subtitle">
                        {mode.description}
                      </p>
                    )}
                  </div>
                  <ChevronRight
                    size={20}
                    className="shrink-0 text-subtitle group-hover:translate-x-0.5 group-hover:text-accent transition dark:text-dark-subtitle"
                  />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

const modeShape = PropTypes.shape({
  to: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
});

GameCard.propTypes = {
  src: PropTypes.string,
  title: PropTypes.string.isRequired,
  imagePosition: PropTypes.string,
  modes: PropTypes.arrayOf(modeShape),
};

GameModeDialog.propTypes = {
  src: PropTypes.string,
  title: PropTypes.string.isRequired,
  modes: PropTypes.arrayOf(modeShape).isRequired,
  onClose: PropTypes.func.isRequired,
};

export default GameCard;

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";
import { ChevronLeft, ChevronRight, Trophy, X } from "lucide-react";
import { getHighscore } from "../../utils/highscores";
import Flag from "../Flag";

/**
 * Carte d'un jeu sur l'accueil. Au clic, ouvre une fenêtre de choix du mode de jeu.
 * @param {Array<{to: string, title: string, description?: string, highscoreKey?: string, shortTitle?: string}>} modes -
 *   Modes proposés ; si vide, la fenêtre indique que le jeu n'est pas encore disponible.
 *   highscoreKey : clé du record du mode, affiché sur la carte (avec le libellé court
 *   shortTitle) et dans la fenêtre.
 *   choices (optionnel) : au lieu de lancer le jeu, le mode ouvre une 2e étape avec ces
 *   choix ({to, title, description?, flag?}), annoncée par choicesLabel (ex. choix de la
 *   langue) ; flag : code pays du drapeau affiché devant le titre (ex. "fr").
 */
function GameCard({ src, title, imagePosition, modes = [] }) {
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);
  // Records des modes, lus à l'affichage de l'accueil (donc à jour au retour d'une partie)
  const records = modes
    .filter((mode) => mode.highscoreKey)
    .map((mode) => ({
      key: mode.highscoreKey,
      label: mode.shortTitle ?? mode.title,
      score: getHighscore(mode.highscoreKey),
    }));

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
        <div className="w-full h-full rounded-xl bg-gradient-to-r from-secondary from-40% flex items-center justify-between gap-4 pl-8 pr-6 border border-secondary hover:border-accent hover:shadow-xl transition dark:from-dark-secondary dark:from-40% dark:border-dark-secondary dark:hover:border-accent dark:hover:shadow-xl max-[600px]:pl-5 max-[600px]:pr-3">
          <p className="min-w-0 font-bold text-4xl max-[600px]:text-2xl text-title dark:text-dark-title transition-colors">
            {title}
          </p>
          {/* Records des modes, empilés sur l'artwork à droite (grisés s'il n'y en a pas).
              Masqués sur mobile, faute de place : ils restent visibles dans la fenêtre */}
          {records.length > 0 && (
            <div className="flex shrink-0 flex-col gap-1.5 max-[600px]:hidden">
              {records.map((record) => (
                <RecordBadge
                  key={record.key}
                  label={record.label}
                  score={record.score}
                />
              ))}
            </div>
          )}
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
  // Mode choisi qui a une 2e étape (ex. choix de la langue), null à la 1re étape
  const [selectedMode, setSelectedMode] = useState(null);
  const options = selectedMode ? selectedMode.choices : modes;

  // Focus sur le premier choix de l'étape affichée
  useEffect(() => {
    firstOptionRef.current?.focus();
  }, [selectedMode]);

  // Fermeture avec Échap, et pas de défilement de la page derrière
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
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

        {/* 2e étape : retour aux modes de jeu, en haut à gauche (face au bouton Fermer) */}
        {selectedMode && (
          <button
            type="button"
            onClick={() => setSelectedMode(null)}
            className="absolute top-3 left-3 flex h-9 items-center gap-1 rounded-lg border border-secondary-accent bg-primary/80 pl-2 pr-3 text-sm font-semibold text-title backdrop-blur hover:border-accent hover:text-accent transition dark:bg-dark-primary/80 dark:border-black dark:text-dark-title dark:hover:border-accent dark:hover:text-accent"
          >
            <ChevronLeft size={18} />
            Retour aux modes
          </button>
        )}

        <div className="relative -mt-8 px-6 pb-6 max-[600px]:px-5 max-[600px]:pb-5">
          <h2
            id={titleId}
            className="text-2xl font-bold text-title dark:text-dark-title"
          >
            {title}
          </h2>
          <p className="mt-1 text-sm text-subtitle dark:text-dark-subtitle">
            {selectedMode
              ? `${selectedMode.title} · ${selectedMode.choicesLabel ?? "Choisis une option"}`
              : modes.length > 0
                ? "Choisis un mode de jeu"
                : "Ce jeu n'est pas encore disponible 🏗️"}
          </p>

          {options.length > 0 && (
            // key : l'étape change → la liste est recréée, avec son animation d'entrée
            <div
              key={selectedMode ? selectedMode.title : "modes"}
              className="mt-5 flex flex-col gap-3"
              style={{ animation: "dialog-pop-in 0.2s ease-out both" }}
            >
              {options.map((option, index) => {
                const content = (
                  <>
                    <div>
                      <p className="flex items-center gap-2 text-lg font-bold text-title dark:text-dark-title">
                        {option.flag && <Flag country={option.flag} />}
                        {option.title}
                      </p>
                      {option.description && (
                        <p className="text-sm text-subtitle dark:text-dark-subtitle">
                          {option.description}
                        </p>
                      )}
                      <ModeRecord highscoreKey={option.highscoreKey} />
                    </div>
                    <ChevronRight
                      size={20}
                      className="shrink-0 text-subtitle group-hover:translate-x-0.5 group-hover:text-accent transition dark:text-dark-subtitle"
                    />
                  </>
                );
                const ref = index === 0 ? firstOptionRef : undefined;
                // Mode avec une 2e étape : ouvre ses choix au lieu de lancer le jeu
                return option.choices ? (
                  <button
                    key={option.title}
                    ref={ref}
                    type="button"
                    onClick={() => setSelectedMode(option)}
                    className={`${optionClassName} text-left`}
                  >
                    {content}
                  </button>
                ) : (
                  <Link
                    key={option.to}
                    ref={ref}
                    to={option.to}
                    className={optionClassName}
                  >
                    {content}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Style commun d'un choix dans la fenêtre (mode de jeu ou option de 2e étape)
const optionClassName =
  "group flex items-center justify-between gap-4 rounded-xl border border-secondary bg-secondary px-5 py-4 hover:border-accent hover:shadow-lg focus:outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30 transition dark:bg-dark-secondary dark:border-dark-secondary dark:hover:border-accent dark:focus-visible:border-accent";

// Record d'un mode sur la carte de l'accueil : pastille fine sur une ligne, fond sombre
// flouté pour rester lisible sur l'artwork, grisée tant que le mode n'a pas de record
function RecordBadge({ label, score }) {
  const hasRecord = score > 0;
  return (
    <div
      className={`flex items-center gap-2 rounded-md bg-black/50 px-2.5 py-1 text-xs text-white ring-1 ring-white/15 backdrop-blur-sm ${
        hasRecord ? "" : "opacity-60"
      }`}
    >
      <Trophy
        size={13}
        className={`shrink-0 ${hasRecord ? "text-amber-400" : "text-white/50"}`}
      />
      <span className="min-w-[2ch] text-sm font-bold leading-none">
        {hasRecord ? score : "—"}
      </span>
      <span
        className={`font-semibold leading-none ${
          hasRecord ? "text-white/80" : "text-white/50"
        }`}
      >
        {label}
      </span>
    </div>
  );
}

RecordBadge.propTypes = {
  label: PropTypes.string.isRequired,
  score: PropTypes.number.isRequired,
};

// Record d'un mode dans la fenêtre de choix, affiché seulement s'il existe
function ModeRecord({ highscoreKey }) {
  const score = highscoreKey ? getHighscore(highscoreKey) : 0;
  if (score <= 0) return null;
  return (
    <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-amber-600 dark:text-amber-400">
      <Trophy size={14} className="shrink-0" />
      Record : {score} {score > 1 ? "points" : "point"}
    </p>
  );
}

ModeRecord.propTypes = {
  highscoreKey: PropTypes.string,
};

const choiceShape = PropTypes.shape({
  to: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
  flag: PropTypes.string, // Code pays du drapeau (voir Flag)
});

const modeShape = PropTypes.shape({
  to: PropTypes.string, // Absent si le mode a des choix (choices)
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
  highscoreKey: PropTypes.string,
  shortTitle: PropTypes.string,
  choices: PropTypes.arrayOf(choiceShape),
  choicesLabel: PropTypes.string,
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

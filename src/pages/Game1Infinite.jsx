import Fuse from "fuse.js";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useChampion } from "../contexts/ChampionsContext";
import PixelatedImage from "../components/Game1/PixelatedImage";
import ChampionIcon from "../components/ChampionIcon";
import GameRecap from "../components/Game1/GameRecap";
import { findChampion } from "../utils/gameLogic";
import {
  playStepSound,
  playCorrectSound,
  playMissedSound,
  playAlreadyPlayedSound,
  getStoredMuted,
  storeMuted,
} from "../utils/sounds";
import {
  getBlindtestMode,
  getHighscore,
  saveHighscore,
} from "../utils/highscores";
import HighscoreLine from "../components/Game1/HighscoreLine";
import { Check } from "lucide-react";
import PropTypes from "prop-types";

// Configuration de Fuse.js pour afficher des suggestions
const fuseOptions = {
  minMatchCharLength: 1,
  includeMatches: true,
  keys: ["id", "name"],
  threshold: 0.1,
  useExtendedSearch: true,
};

const ROUND_END_DELAY = 2000; // Durée d'affichage du résultat d'une manche (ms)
// Durée totale d'une manche, en secondes : c'est le seul réglage à modifier
export const ROUND_DURATION = 15;

const PIXEL_START = 150; // Taille des pixels au début de la manche
const PIXEL_END = 30; // Taille des pixels au dernier palier (plus haut = plus dur)
const PIXEL_STEPS = 5; // Nombre de paliers de pixelisation dans une manche
const EPSILON = 1e-6; // Marge pour les arrondis des calculs de temps (ex. 3 × 1.4)

/**
 * Taille des pixels selon le temps écoulé. La manche est découpée en PIXEL_STEPS paliers
 * réguliers (ex. pour 15s : un palier toutes les 3s). L'image n'est jamais nette pendant
 * la manche : à la fin du dernier palier, le champion est raté et la réponse s'affiche.
 *
 * Les paliers vont de PIXEL_START à PIXEL_END avec le même facteur à chaque palier
 * (150 → 100 → 67 → 45 → 30). Avant, la descente allait jusqu'à 1 (150 → 55 → 20 → 7 → 3) :
 * dès le 2e palier l'image était reconnaissable et les suivants ne servaient plus à rien.
 */
const getPixelSize = (elapsed, roundDuration) => {
  const steps = getPixelStep(elapsed, roundDuration);
  const progress = steps / (PIXEL_STEPS - 1);
  return Math.round(PIXEL_START * (PIXEL_END / PIXEL_START) ** progress);
};

// Points gagnés selon le palier au moment de la bonne réponse : POINTS_MAX au premier
// palier, POINTS_MIN au dernier, barème exponentiel entre les deux : les premiers
// paliers, bien plus durs, valent beaucoup plus que les derniers (10, 6, 3, 2, 1)
const POINTS_MAX = 10;
const POINTS_MIN = 1;
const getPoints = (step) =>
  Math.round(
    POINTS_MAX * (POINTS_MIN / POINTS_MAX) ** (step / (PIXEL_STEPS - 1)),
  );

// Durée d'un palier de pixelisation, en secondes
const getStepSeconds = (roundDuration) => roundDuration / PIXEL_STEPS;

// Numéro du palier atteint (0 = début de manche, PIXEL_STEPS - 1 = dernier palier)
const getPixelStep = (elapsed, roundDuration) =>
  Math.min(
    Math.floor(elapsed / getStepSeconds(roundDuration) + EPSILON),
    PIXEL_STEPS - 1,
  );

// Prochain instant (en secondes) où l'affichage change : palier suivant ou fin de manche
const getNextTimerEvent = (elapsed, roundDuration) => {
  const stepSeconds = getStepSeconds(roundDuration);
  const nextStep =
    (Math.floor(elapsed / stepSeconds + EPSILON) + 1) * stepSeconds;
  return nextStep < roundDuration - EPSILON ? nextStep : roundDuration;
};

// URL du splash art d'un champion
const getSplashUrl = (championId) =>
  `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${championId}_0.jpg`;

// Précharge une image ; se résout aussi en cas d'erreur pour ne pas bloquer le jeu
const preloadImage = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = resolve;
    img.onerror = resolve;
    img.src = src;
  });

// Mélange aléatoire (Fisher-Yates) : chaque champion a la même chance d'être tiré,
// quelle que soit sa position dans la liste (et donc son sprite d'icônes)
const shuffle = (items) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

/**
 * @param {number} [roundDuration] - Durée d'une manche en secondes.
 * @param {number} [championCount] - Nombre de champions tirés au hasard pour la partie
 *   (ex. 15) ; tous les champions si non précisé.
 */
export default function Game1Infinite({
  roundDuration = ROUND_DURATION,
  championCount,
}) {
  // Liste complète partagée par le site : jamais modifiée par le jeu
  const { championList: allChampions } = useChampion();
  // Champions restants pour CETTE partie (copie locale)
  const [championList, setChampionList] = useState(null);
  const [totalChampions, setTotalChampions] = useState(0);
  const [search, setSearch] = useState("");
  const [chosenChampion, setChosenChampion] = useState(0);
  const [status, setStatus] = useState("playing"); // "playing" | "correct" | "missed"
  const [elapsed, setElapsed] = useState(0); // Secondes écoulées depuis le début de la manche
  const [roundStart, setRoundStart] = useState(() => performance.now()); // Début de la manche (performance.now)
  const [foundCount, setFoundCount] = useState(0);
  const [missedCount, setMissedCount] = useState(0);
  const [score, setScore] = useState(0);
  const [roundPoints, setRoundPoints] = useState(0); // Points de la dernière manche
  const [history, setHistory] = useState([]); // Résultat de chaque manche, pour le récap
  const isListInitialized = useRef(false);
  const [isReady, setIsReady] = useState(false); // Première image chargée, la partie peut commencer
  const inputRef = useRef(null);
  const [isMuted, setIsMuted] = useState(getStoredMuted); // Son coupé (mémorisé)
  // Meilleur score du mode (un record par mode de jeu), lu au début de la partie
  const highscoreMode = getBlindtestMode(championCount);
  const [bestScore] = useState(() => getHighscore(highscoreMode));
  const isGameOver = championList?.length === 0;
  const isNewRecord = isGameOver && score > bestScore;
  const isMutedRef = useRef(isMuted);
  const previousStepRef = useRef(0);
  // Champion déjà passé proposé comme réponse : message temporaire sous le champ
  const [alreadyPlayed, setAlreadyPlayed] = useState(null);
  // Champions déjà passés dans la partie (trouvés ou ratés)
  const playedIds = useMemo(
    () => new Set(history.map((round) => round.id)),
    [history],
  );
  const pixelStep = getPixelStep(elapsed, roundDuration);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    isMutedRef.current = next;
    storeMuted(next);
  };

  // Son discret à chaque nouveau palier de netteté pendant la manche
  useEffect(() => {
    const previousStep = previousStepRef.current;
    previousStepRef.current = pixelStep;
    if (!isReady || status !== "playing" || isMutedRef.current) return;
    if (pixelStep > previousStep) playStepSound(pixelStep);
  }, [pixelStep, isReady, status]);

  // Fin de partie : enregistre le score s'il bat le record du mode
  useEffect(() => {
    if (isGameOver) saveHighscore(highscoreMode, score);
  }, [isGameOver, highscoreMode, score]);

  // Le message « déjà passé » disparaît tout seul après un moment
  useEffect(() => {
    if (!alreadyPlayed) return;
    const timeout = setTimeout(() => setAlreadyPlayed(null), 2500);
    return () => clearTimeout(timeout);
  }, [alreadyPlayed]);

  // Suggestions sur TOUS les champions (pas seulement ceux de la partie ou ceux restants),
  // sinon la liste révélerait les réponses possibles
  const fuse = useMemo(
    () => new Fuse(allChampions ?? [], fuseOptions),
    [allChampions],
  );

  // Prépare la partie au chargement de la liste : tirage des champions (tous, ou
  // `championCount` au hasard parmi tous), puis choix du premier champion
  // (les suivants sont choisis par endRound)
  useEffect(() => {
    if (allChampions?.length > 0 && !isListInitialized.current) {
      isListInitialized.current = true;
      const gameList = championCount
        ? shuffle(allChampions).slice(0, championCount)
        : [...allChampions];
      setChampionList(gameList);
      setTotalChampions(gameList.length);

      const firstIndex = Math.floor(Math.random() * gameList.length);
      setChosenChampion(firstIndex);
      // Le timer ne démarre qu'une fois la première image chargée
      preloadImage(getSplashUrl(gameList[firstIndex].id)).then(() => {
        setRoundStart(performance.now());
        setElapsed(0);
        setIsReady(true);
      });
    }
  }, [allChampions, championCount]);

  // Termine la manche (trouvé ou raté), puis passe au champion suivant
  const endRound = useCallback(
    (result, points = 0) => {
      setStatus(result); // Rendre l'image nette (vert ou rouge)
      setAlreadyPlayed(null);
      setRoundPoints(points);
      setScore((current) => current + points);
      const champion = championList[chosenChampion];
      setHistory((current) => [
        ...current,
        { id: champion.id, name: champion.name, result, points },
      ]);
      if (!isMutedRef.current) {
        if (result === "correct") playCorrectSound();
        else playMissedSound();
      }
      // Fige le temps écoulé à l'instant exact de la fin de manche (pour la barre du timer)
      setElapsed(
        Math.min((performance.now() - roundStart) / 1000, roundDuration),
      );
      if (result === "correct") setFoundCount((count) => count + 1);
      else setMissedCount((count) => count + 1);

      const updatedList = championList.filter(
        (champion) => champion.name !== championList[chosenChampion].name,
      );

      // Choisit le champion suivant tout de suite pour précharger son image pendant le délai
      const nextIndex =
        updatedList.length > 0
          ? Math.floor(Math.random() * updatedList.length)
          : 0;
      const nextImageReady =
        updatedList.length > 0
          ? preloadImage(getSplashUrl(updatedList[nextIndex].id))
          : Promise.resolve();
      const delay = new Promise((resolve) =>
        setTimeout(resolve, ROUND_END_DELAY),
      );

      // Passe au champion suivant une fois le délai écoulé ET sa nouvelle image prête
      Promise.all([delay, nextImageReady]).then(() => {
        setChampionList(updatedList);
        setChosenChampion(nextIndex);
        setStatus("playing"); // Revenir au flou
        setRoundStart(performance.now()); // Relancer le timer
        setElapsed(0);
      });

      setSearch(""); // Réinitialiser la barre de recherche
    },
    [championList, chosenChampion, roundStart, roundDuration],
  );

  // Timer de la manche : se met à jour exactement à chaque palier de pixelisation
  // (pas seulement toutes les secondes, sinon des paliers de 1,4s tombent à 1s ou 2s),
  // et à la fin de la manche, où le champion est raté
  useEffect(() => {
    if (!isReady || status !== "playing" || !championList?.length) return;
    if (elapsed >= roundDuration) {
      endRound("missed");
      return;
    }
    const nextEvent = getNextTimerEvent(elapsed, roundDuration);
    const delay = roundStart + nextEvent * 1000 - performance.now();
    const timeout = setTimeout(
      () => {
        const now = (performance.now() - roundStart) / 1000;
        setElapsed(Math.max(now, nextEvent));
      },
      Math.max(delay, 0),
    );
    return () => clearTimeout(timeout);
  }, [
    isReady,
    elapsed,
    status,
    championList,
    endRound,
    roundDuration,
    roundStart,
  ]);

  // Nouvelle image : redonne le focus au champ de saisie (ex. après avoir choisi une
  // suggestion au clavier avec Tab), sans faire défiler la page
  useEffect(() => {
    if (isReady && status === "playing") {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [isReady, status, roundStart]);

  // Retour sur la page (alt-tab, autre onglet) : le navigateur ralentit les timers en
  // arrière-plan, donc on recalcule tout de suite le temps réellement écoulé
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      if (!isReady || status !== "playing") return;
      const now = (performance.now() - roundStart) / 1000;
      setElapsed((current) => Math.max(current, now));
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [isReady, status, roundStart]);

  // Gestion de l'appui sur Entrée
  const handleKeyDown = (event, suggestion = null) => {
    // Ignore les réponses pendant l'affichage du résultat
    if (status !== "playing") return;

    // Si une suggestion est fournie, utilise son texte, sinon la recherche actuelle
    const answer = suggestion || search;

    // Gère uniquement "Entrée" ou un clic direct via suggestion
    if (event.key === "Enter" || suggestion) {
      const answered = findChampion(allChampions, answer);
      if (answered && answered.id === championList[chosenChampion].id) {
        // Points selon le niveau de flou affiché au moment de la réponse
        endRound("correct", getPoints(pixelStep));
      } else {
        // Champion déjà passé : on le signale (message + champ qui tremble)
        if (answered && playedIds.has(answered.id)) {
          setAlreadyPlayed(answered.name);
          if (!isMutedRef.current) playAlreadyPlayedSound();
          inputRef.current?.animate(
            [
              { transform: "translateX(0)" },
              { transform: "translateX(-6px)" },
              { transform: "translateX(6px)" },
              { transform: "translateX(-4px)" },
              { transform: "translateX(4px)" },
              { transform: "translateX(0)" },
            ],
            { duration: 300, easing: "ease-out" },
          );
        }
        setSearch(""); // Réinitialiser en cas de mauvaise réponse
        // La liste de suggestions disparaît : on remet le focus sur le champ de saisie
        inputRef.current?.focus({ preventScroll: true });
      }
    }
  };

  if (!championList) return null; // Si la liste n'est pas encore chargée
  // Fin de partie en mode « nombre limité » (ex. 10 champions) : récap détaillé
  if (championList.length === 0 && championCount)
    return (
      <GameRecap
        history={history}
        score={score}
        getSplashUrl={getSplashUrl}
        perfectPoints={POINTS_MAX}
        onReplay={() => window.location.reload()}
        bestScore={bestScore}
        isNewRecord={isNewRecord}
      />
    );
  if (championList.length === 0)
    return (
      <div className="flex items-center mt-4 flex-col w-screen max-w-[1000px] max-[500px]:max-w-[280px] m-auto">
        <Check size={128} className="text-accent mt-10" />
        <p className="text-subtitle dark:text-dark-title font-bold text-lg text-center">
          Bravo !
        </p>
        <p className="text-4xl font-extrabold text-accent">
          {score} {score > 1 ? "points" : "point"}
        </p>
        <p className="text-subtitle dark:text-dark-subtitle text-center">
          {foundCount} {foundCount > 1 ? "trouvés" : "trouvé"} · {missedCount}{" "}
          {missedCount > 1 ? "ratés" : "raté"}
        </p>
        <HighscoreLine bestScore={bestScore} isNewRecord={isNewRecord} />
        <button
          onClick={() => window.location.reload()}
          className="mt-8 border border-secondary-accent dark:border-dark-secondary p-4 rounded-xl bg-secondary dark:bg-dark-secondary2 hover:border-accent hover:bg-secondary-accent dark:hover:bg-dark-secondary text-title dark:text-dark-title dark:hover:border-accent transition-colors"
        >
          Rejouer?
        </button>
      </div>
    );

  const searchResults = search ? fuse.search(search, { limit: 10 }) : [];

  return (
    <div className="flex items-center mt-4 flex-col w-screen max-w-[1000px] m-auto">
      {/* Image du champion pixelisée (marges sur mobile pour voir le contour vert/rouge) */}
      {isReady && championList[chosenChampion] && (
        <div className="w-full max-[500px]:px-4">
          <PixelatedImage
            src={getSplashUrl(championList[chosenChampion].id)}
            length={championList.length}
            found={foundCount}
            score={score}
            roundPoints={roundPoints}
            missed={missedCount}
            pixelSize={getPixelSize(elapsed, roundDuration)}
            width={
              ((totalChampions - championList.length) / totalChampions) * 100
            }
            status={status}
            championName={championList[chosenChampion].name}
            elapsed={elapsed}
            roundStart={roundStart}
            roundDuration={roundDuration}
            isLastStep={pixelStep === PIXEL_STEPS - 1}
            isMuted={isMuted}
            onToggleMute={toggleMute}
          />
        </div>
      )}

      {/* Recherche + suggestions : marges et coins arrondis sur mobile */}
      <div className="w-full max-[500px]:px-4">
        {/* Barre de recherche */}
        <input
          ref={inputRef}
          type="search"
          className={`w-full mb-2 bg-secondary-accent h-20 rounded-3xl text-title dark:text-dark-title dark:bg-dark-secondary2 px-8 dark:placeholder-dark-subtitle/50 placeholder-subtitle/70 focus:outline-none focus:ring-2 focus:ring-accent transition-colors text-xl placeholder:text-base mt-8 ${
            alreadyPlayed ? "ring-2 ring-amber-500 focus:ring-amber-500" : ""
          } max-[500px]:rounded-2xl max-[500px]:h-14 max-[500px]:px-5 max-[500px]:mt-6`}
          placeholder="Quel est ce champion ?"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setAlreadyPlayed(null);
          }}
          onKeyDown={handleKeyDown}
          maxLength={20}
        />

        {/* Message : champion déjà passé */}
        <p
          role="status"
          className="px-4 text-sm font-semibold text-amber-600 dark:text-amber-400"
        >
          {alreadyPlayed && `${alreadyPlayed} est déjà passé !`}
        </p>

        {/* Suggestions Fuse.js (champions déjà passés grisés) */}
        {searchResults.map((result) => {
          const isPlayed = playedIds.has(result.item.id);
          return (
            <div key={result.item.id} className="text-dark-title py-1 w-full">
              <button
                className={`flex items-center space-x-2 bg-secondary dark:bg-dark-secondary2 w-full rounded-r-2xl border border-secondary dark:border-dark-secondary2 hover:border-accent dark:hover:border-accent hover:bg-secondary-accent dark:hover:bg-dark-secondary transition-colors overflow-hidden max-[500px]:rounded-xl ${
                  isPlayed ? "opacity-50" : ""
                }`}
                type="button"
                onClick={() =>
                  handleKeyDown({ key: "Enter" }, result.item.name)
                }
              >
                <ChampionIcon
                  champion={result.item}
                  size={40}
                  className={isPlayed ? "grayscale" : ""}
                />
                <p className="dark:text-dark-title text-title">
                  {result.item.name}
                </p>
                {isPlayed && (
                  <span className="!ml-auto pr-4 text-xs font-semibold text-subtitle dark:text-dark-subtitle">
                    Déjà passé
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

Game1Infinite.propTypes = {
  roundDuration: PropTypes.number, // Durée d'une manche en secondes
  championCount: PropTypes.number, // Nombre de champions tirés au hasard (tous par défaut)
};

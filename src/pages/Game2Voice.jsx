import Fuse from "fuse.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useSearchParams } from "react-router-dom";
import { Lightbulb, Volume2, VolumeX } from "lucide-react";
import { useChampion } from "../contexts/ChampionsContext";
import ChampionIcon from "../components/ChampionIcon";
import GameRecap from "../components/Game1/GameRecap";
import { findChampion } from "../utils/gameLogic";
import {
  playCorrectSound,
  playMissedSound,
  getStoredMuted,
  storeMuted,
} from "../utils/sounds";
import { getHighscore, saveHighscore } from "../utils/highscores";
import {
  fetchChampionRegions,
  getChampionRegion,
} from "../utils/championRegions";

/**
 * Blindtest vocal : on entend la réplique de sélection d'un champion (celle de la
 * sélection des champions en partie) et il faut le retrouver. Squelette : partie à
 * `championCount` champions, sans timer ; on peut réécouter la réplique et demander des
 * indices, mais chaque écoute ou indice en plus rapporte moins de points.
 * Langue des répliques choisie sur l'accueil : ?lang=fr (par défaut) ou ?lang=en.
 */

const ROUND_END_DELAY = 2000; // Durée d'affichage de la réponse (ms)
// Langue des répliques sur CommunityDragon selon le paramètre ?lang= ("default" = anglais)
const VOICE_LOCALES = { fr: "fr_fr", en: "default" };
const FALLBACK_LOCALE = "default"; // Repli si la réplique n'existe pas dans la langue choisie
// Points selon le nombre d'écoutes + indices au moment de la bonne réponse
// (1re écoute sans indice, puis chaque écoute ou indice fait descendre d'un cran)
const POINTS_BY_LISTENS = [10, 6, 3, 1];
// Rôles Data Dragon traduits pour l'indice
const ROLE_NAMES = {
  Assassin: "Assassin",
  Fighter: "Combattant",
  Mage: "Mage",
  Marksman: "Tireur",
  Support: "Support",
  Tank: "Tank",
};

const fuseOptions = {
  minMatchCharLength: 1,
  keys: ["id", "name"],
  threshold: 0.1,
  useExtendedSearch: true,
};

// Réplique de sélection d'un champion, d'après sa clé numérique (`key` de Data Dragon)
const getVoiceUrl = (championKey, locale) =>
  `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/${locale}/v1/champion-choose-vo/${championKey}.ogg`;

const getSplashUrl = (championId) =>
  `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${championId}_0.jpg`;

// `cost` : écoutes + indices utilisés dans la manche
const getPoints = (cost) =>
  POINTS_BY_LISTENS[Math.min(Math.max(cost, 1), POINTS_BY_LISTENS.length) - 1];

// Indices, du plus vague au plus précis ; regions : null si Universe n'a pas répondu
const getHints = (champion, regions) =>
  [
    regions && {
      label: "Région",
      value: getChampionRegion(regions, champion.id),
    },
    {
      label: "Rôle",
      value: champion.tags.map((tag) => ROLE_NAMES[tag] ?? tag).join(", "),
    },
    { label: "Commence par", value: champion.name[0] },
  ].filter(Boolean);

// Mélange de Fisher-Yates
const shuffle = (items) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

// Prépare l'audio d'un champion : chargé tout de suite, avec repli en anglais si la
// réplique n'existe pas dans la langue choisie
const createVoice = (champion, locale) => {
  const audio = new Audio(getVoiceUrl(champion.key, locale));
  audio.preload = "auto";
  audio.addEventListener(
    "error",
    () => {
      audio.src = getVoiceUrl(champion.key, FALLBACK_LOCALE);
    },
    { once: true },
  );
  return audio;
};

export default function Game2Voice({ championCount = 10 }) {
  const { championList: allChampions } = useChampion();
  const [searchParams] = useSearchParams();
  const voiceLocale =
    VOICE_LOCALES[searchParams.get("lang")] ?? VOICE_LOCALES.fr;
  const [regions, setRegions] = useState(null); // Régions des champions (indice)
  const [hintsUsed, setHintsUsed] = useState(0); // Indices révélés dans la manche
  const [gameList, setGameList] = useState(null); // Champions de la partie, dans l'ordre
  const [round, setRound] = useState(0); // Index de la manche en cours dans gameList
  const [status, setStatus] = useState("playing"); // "playing" | "correct" | "missed"
  const [listens, setListens] = useState(0); // Écoutes de la réplique dans la manche
  const [isVoicePlaying, setIsVoicePlaying] = useState(false);
  const [needsTap, setNeedsTap] = useState(false); // Lecture auto bloquée par le navigateur
  const [search, setSearch] = useState("");
  const [score, setScore] = useState(0);
  const [roundPoints, setRoundPoints] = useState(0);
  const [history, setHistory] = useState([]);
  const [isMuted, setIsMuted] = useState(getStoredMuted); // Coupe les bruitages, pas la voix
  const isMutedRef = useRef(isMuted);
  const voicesRef = useRef([]); // Un élément audio par manche, préchargé
  const inputRef = useRef(null);
  const highscoreMode = `voice-${championCount}`;
  const [bestScore] = useState(() => getHighscore(highscoreMode));

  const champion = gameList?.[round];
  const isGameOver = gameList !== null && round >= gameList.length;
  const isNewRecord = isGameOver && score > bestScore;

  // Tirage des champions de la partie, une seule fois
  useEffect(() => {
    if (gameList || !allChampions?.length) return;
    setGameList(shuffle(allChampions).slice(0, championCount));
  }, [allChampions, championCount, gameList]);

  // Précharge la réplique de la manche en cours et de la suivante, et l'artwork de la
  // manche en cours (affiché avec la réponse, sans attendre son chargement)
  useEffect(() => {
    if (!gameList) return;
    [round, round + 1].forEach((index) => {
      if (gameList[index] && !voicesRef.current[index]) {
        voicesRef.current[index] = createVoice(gameList[index], voiceLocale);
      }
    });
    if (gameList[round]) new Image().src = getSplashUrl(gameList[round].id);
  }, [gameList, round, voiceLocale]);

  // Régions des champions, chargées une fois pour l'indice
  useEffect(() => {
    fetchChampionRegions().then(setRegions);
  }, []);

  // Joue (ou rejoue depuis le début) la réplique de la manche en cours.
  // countListen : false quand c'est un indice qui relance la réplique (l'indice coûte
  // déjà un cran de points, la réécoute ne doit pas en coûter un deuxième)
  const playVoice = useCallback(
    (countListen = true) => {
      const audio = voicesRef.current[round];
      if (!audio) return;
      audio.currentTime = 0;
      audio
        .play()
        .then(() => {
          setNeedsTap(false);
          if (countListen) setListens((count) => count + 1);
        })
        .catch(() => setNeedsTap(true)); // Pas encore d'interaction avec la page
    },
    [round],
  );

  // Suit la lecture de la réplique en cours (animation du bouton)
  useEffect(() => {
    const audio = voicesRef.current[round];
    if (!audio || !gameList) return;
    const onPlay = () => setIsVoicePlaying(true);
    const onStop = () => setIsVoicePlaying(false);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("ended", onStop);
    audio.addEventListener("pause", onStop);
    return () => {
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("ended", onStop);
      audio.removeEventListener("pause", onStop);
    };
  }, [round, gameList]);

  // Nouvelle manche : réplique jouée automatiquement, focus sur le champ de saisie
  useEffect(() => {
    if (!champion) return;
    playVoice();
    inputRef.current?.focus({ preventScroll: true });
  }, [champion, playVoice]);

  // Coupe la voix en quittant la page
  useEffect(
    () => () => voicesRef.current.forEach((audio) => audio?.pause()),
    [],
  );

  // Fin de partie : enregistre le score s'il bat le record
  useEffect(() => {
    if (isGameOver) saveHighscore(highscoreMode, score);
  }, [isGameOver, highscoreMode, score]);

  const endRound = (result, points = 0) => {
    setStatus(result);
    setRoundPoints(points);
    setScore((current) => current + points);
    setHistory((current) => [
      ...current,
      { id: champion.id, name: champion.name, result, points },
    ]);
    setSearch("");
    if (!isMutedRef.current) {
      if (result === "correct") playCorrectSound();
      else playMissedSound();
    }
    setTimeout(() => {
      voicesRef.current[round]?.pause();
      setStatus("playing");
      setListens(0);
      setHintsUsed(0);
      setRound((current) => current + 1);
    }, ROUND_END_DELAY);
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    isMutedRef.current = next;
    storeMuted(next);
  };

  // Suggestions sur tous les champions, pour ne pas révéler ceux de la partie
  const fuse = useMemo(
    () => new Fuse(allChampions ?? [], fuseOptions),
    [allChampions],
  );

  const submitAnswer = (answer) => {
    if (status !== "playing" || !champion) return;
    if (findChampion(allChampions, answer)?.id === champion.id) {
      endRound("correct", getPoints(listens + hintsUsed));
    } else {
      setSearch("");
      inputRef.current?.focus({ preventScroll: true });
    }
  };

  if (!gameList) return null;

  if (isGameOver)
    return (
      <GameRecap
        history={history}
        score={score}
        getSplashUrl={getSplashUrl}
        onReplay={() => window.location.reload()}
        perfectPoints={POINTS_BY_LISTENS[0]}
        bestScore={bestScore}
        isNewRecord={isNewRecord}
      />
    );

  const remaining = gameList.length - round;
  const cost = listens + hintsUsed;
  const nextPoints = getPoints(cost + 1); // Points après une écoute ou un indice de plus
  const hints = getHints(champion, regions);
  const searchResults = search ? fuse.search(search, { limit: 10 }) : [];
  const frameColor =
    status === "correct"
      ? "ring-green-500"
      : status === "missed"
        ? "ring-red-500"
        : "ring-primary dark:ring-dark-primary";

  return (
    <div className="flex items-center mt-4 flex-col w-screen max-w-[1000px] m-auto">
      <div className="w-full max-[500px]:px-4">
        <div
          className={`ring-2 ${frameColor} overflow-hidden transition-colors`}
        >
          {/* Barre du haut : champions restants, son, score */}
          <div className="flex items-center justify-between gap-4 h-20 px-10 bg-secondary-accent dark:bg-dark-secondary2 font-bold text-black dark:text-dark-title max-[500px]:h-12 max-[500px]:px-4">
            <p className="min-w-0 truncate text-3xl max-[500px]:text-xl">
              {status === "correct"
                ? "Bonne réponse!"
                : status === "missed"
                  ? "Raté !"
                  : `${remaining} ${remaining > 1 ? "restants" : "restant"}`}
            </p>
            <div className="flex items-center gap-4 max-[500px]:gap-3">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={
                  isMuted ? "Activer les bruitages" : "Couper les bruitages"
                }
                title={
                  isMuted ? "Activer les bruitages" : "Couper les bruitages"
                }
                className="p-2 rounded-lg opacity-70 hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 transition max-[500px]:p-1"
              >
                {isMuted ? (
                  <VolumeX className="w-6 h-6 max-[500px]:w-5 max-[500px]:h-5" />
                ) : (
                  <Volume2 className="w-6 h-6 max-[500px]:w-5 max-[500px]:h-5" />
                )}
              </button>
              <p className="text-xl whitespace-nowrap max-[500px]:text-sm">
                {score} {score > 1 ? "pts" : "pt"}
              </p>
            </div>
          </div>

          {/* Zone centrale : bouton d'écoute pendant la manche, réponse ensuite */}
          <div className="relative overflow-hidden flex flex-col items-center justify-center gap-4 min-h-[20rem] py-6 bg-secondary dark:bg-dark-secondary max-[500px]:min-h-[16rem]">
            {/* Contenu de la manche : toujours rendu (invisible pendant la réponse) pour
                que la zone garde la même hauteur quand la réponse s'affiche */}
            <div
              className={`flex flex-col items-center gap-4 ${
                status === "playing" ? "" : "invisible"
              }`}
            >
              <button
                type="button"
                onClick={() => playVoice()}
                aria-label="Réécouter la réplique"
                className={`flex h-32 w-32 items-center justify-center rounded-full bg-accent text-white shadow-lg hover:bg-blue-800 transition max-[500px]:h-24 max-[500px]:w-24 ${
                  isVoicePlaying ? "animate-pulse" : ""
                }`}
              >
                <Volume2 className="h-12 w-12 max-[500px]:h-9 max-[500px]:w-9" />
              </button>
              <p className="text-center font-semibold text-title dark:text-dark-title">
                {needsTap ? "Clique pour écouter" : "Réécouter"}
              </p>
              <p className="text-center text-sm text-subtitle dark:text-dark-subtitle">
                {listens} {listens > 1 ? "écoutes" : "écoute"} · trouvé
                maintenant : +{getPoints(cost)} pts · après une écoute ou un
                indice de plus : +{nextPoints} pts
              </p>

              {/* Indices : révélés un par un, chacun coûte comme une écoute */}
              <div className="flex flex-wrap items-center justify-center gap-2 px-4">
                {hints.slice(0, hintsUsed).map((hint) => (
                  <span
                    key={hint.label}
                    className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800 dark:bg-[#3a3024] dark:text-amber-300"
                  >
                    {hint.label} : {hint.value}
                  </span>
                ))}
                {hintsUsed < hints.length && (
                  <button
                    type="button"
                    onClick={() => {
                      setHintsUsed((count) => count + 1);
                      playVoice(false); // L'indice relance aussi la réplique
                    }}
                    className="flex items-center gap-1.5 rounded-full border border-amber-500/60 px-3 py-1 text-sm font-semibold text-amber-700 hover:bg-amber-50 transition-colors dark:text-amber-400 dark:hover:bg-[#3a3024]"
                  >
                    <Lightbulb size={14} className="shrink-0" />
                    Indice ({hintsUsed + 1}/{hints.length})
                  </button>
                )}
              </div>
            </div>

            {status !== "playing" && (
              <div className="absolute inset-0 flex items-center justify-center p-4">
                {/* Réponse : artwork du champion en fond, halo vert (trouvé) ou rouge
                    (raté) au centre, et son nom par-dessus, comme dans le blindtest */}
                <div
                  className="absolute inset-0 bg-cover"
                  style={{
                    backgroundImage: `url(${getSplashUrl(champion.id)})`,
                    backgroundPosition: "center 20%",
                    animation: "missed-fade-in 0.4s ease-out both",
                  }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `radial-gradient(circle at center, rgba(${
                      status === "correct" ? "34, 197, 94" : "239, 68, 68"
                    }, 0.55) 0%, rgba(0, 0, 0, 0) 65%)`,
                  }}
                />
                <p
                  className="relative text-center text-6xl font-extrabold text-white max-[500px]:text-3xl"
                  style={{
                    textShadow:
                      "0 0 2px #000, 0 2px 6px rgba(0, 0, 0, 0.9), 0 0 24px rgba(0, 0, 0, 0.6)",
                  }}
                >
                  {champion.name}
                  {status === "correct" && (
                    <span className="block mt-2 text-3xl max-[500px]:text-xl">
                      +{roundPoints} {roundPoints > 1 ? "pts" : "pt"}
                    </span>
                  )}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Saisie + bouton pour passer, puis suggestions */}
      <div className="w-full max-[500px]:px-4">
        <div className="mt-8 mb-2 flex gap-3 max-[500px]:mt-6">
          <input
            ref={inputRef}
            type="search"
            className="min-w-0 flex-1 bg-secondary-accent h-20 rounded-3xl text-title dark:text-dark-title dark:bg-dark-secondary2 px-8 dark:placeholder-dark-subtitle/50 placeholder-subtitle/70 focus:outline-none focus:ring-2 focus:ring-accent transition-colors text-xl placeholder:text-base max-[500px]:rounded-2xl max-[500px]:h-14 max-[500px]:px-5"
            placeholder="Qui parle ?"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submitAnswer(search)}
            maxLength={20}
            disabled={status !== "playing"}
          />
          <button
            type="button"
            onClick={() => endRound("missed")}
            disabled={status !== "playing"}
            className="shrink-0 rounded-3xl border border-secondary-accent bg-secondary px-6 font-bold text-title hover:border-accent disabled:opacity-50 transition-colors dark:bg-dark-secondary dark:border-dark-secondary dark:text-dark-title dark:hover:border-accent max-[500px]:rounded-2xl max-[500px]:px-4"
          >
            Je passe
          </button>
        </div>

        {/* Suggestions Fuse.js */}
        {searchResults.map((result) => (
          <div key={result.item.id} className="py-1 w-full">
            <button
              type="button"
              className="flex items-center space-x-2 bg-secondary dark:bg-dark-secondary2 w-full rounded-r-2xl border border-secondary dark:border-dark-secondary2 hover:border-accent dark:hover:border-accent hover:bg-secondary-accent dark:hover:bg-dark-secondary transition-colors overflow-hidden max-[500px]:rounded-xl"
              onClick={() => submitAnswer(result.item.name)}
            >
              <ChampionIcon champion={result.item} size={40} />
              <p className="dark:text-dark-title text-title">
                {result.item.name}
              </p>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

Game2Voice.propTypes = {
  championCount: PropTypes.number, // Nombre de champions tirés au hasard
};

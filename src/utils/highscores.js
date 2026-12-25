/**
 * Meilleurs scores, mémorisés dans le navigateur (localStorage), un par mode de jeu.
 * Format stocké : { "<mode>": <score>, ... }
 */

const HIGHSCORES_STORAGE_KEY = "minigames-highscores";

/**
 * Identifiant du mode de jeu du blindtest, utilisé comme clé du record.
 * Partagé par le jeu (enregistrement) et l'accueil (affichage) pour qu'ils restent d'accord.
 * @param {number} [championCount] - Nombre de champions de la partie ; tous si absent.
 */
export const getBlindtestMode = (championCount) =>
  championCount ? `quick-${championCount}` : "infinite";

function readHighscores() {
  try {
    const stored = JSON.parse(localStorage.getItem(HIGHSCORES_STORAGE_KEY));
    return stored && typeof stored === "object" ? stored : {};
  } catch {
    return {}; // Stockage indisponible ou valeur illisible : aucun record
  }
}

/**
 * @param {string} mode - Identifiant du mode de jeu (ex. "quick-10", "infinite").
 * @returns {number} - Le meilleur score du mode, 0 s'il n'y en a pas encore.
 */
export function getHighscore(mode) {
  const score = Number(readHighscores()[mode]);
  return Number.isFinite(score) && score > 0 ? score : 0;
}

/**
 * Enregistre le score s'il bat le record du mode.
 * @returns {boolean} - `true` si c'est un nouveau record.
 */
export function saveHighscore(mode, score) {
  if (score <= getHighscore(mode)) return false;
  try {
    localStorage.setItem(
      HIGHSCORES_STORAGE_KEY,
      JSON.stringify({ ...readHighscores(), [mode]: score }),
    );
  } catch {
    // Stockage indisponible (navigation privée…) : le record n'est pas mémorisé
  }
  return true;
}

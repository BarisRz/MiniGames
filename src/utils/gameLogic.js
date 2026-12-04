import Fuse from "fuse.js";

const answerFuseOptions = {
  minMatchCharLength: 1,
  keys: ["id", "name"],
  threshold: 0.1,
  useExtendedSearch: true,
};

/**
 * Retrouve le champion désigné par une réponse (recherche stricte, tolère la casse et
 * les petites fautes). La recherche porte sur TOUS les champions : chercher seulement
 * parmi ceux de la partie ferait accepter une réponse approchante (ex. « Vi » pour
 * Viego si Vi n'est pas dans la partie).
 * @param {Array} allChampions - La liste complète des champions.
 * @param {string} search - La réponse donnée par l'utilisateur.
 * @returns {object|null} - Le champion trouvé, ou `null`.
 */
export function findChampion(allChampions, search) {
  if (!allChampions || allChampions.length === 0 || !search) return null;
  const results = new Fuse(allChampions, answerFuseOptions).search(search);
  return results.length > 0 ? results[0].item : null;
}

/**
 * Vérifie si la réponse donnée par l'utilisateur correspond au champion à deviner.
 * @param {Array} allChampions - La liste complète des champions.
 * @param {object} target - Le champion à deviner.
 * @param {string} search - La réponse donnée par l'utilisateur.
 * @returns {boolean} - Retourne `true` si la réponse est correcte, sinon `false`.
 */
export function isCorrectAnswer(allChampions, target, search) {
  if (!target) return false;
  return findChampion(allChampions, search)?.id === target.id;
}

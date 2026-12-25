/**
 * Régions des champions, d'après la base Universe de Riot (l'univers de LoL) :
 * une seule requête donne la région de tous les champions.
 */

const UNIVERSE_URL =
  "https://universe-meeps.leagueoflegends.com/v1/fr_fr/search/index.json";
// Champions sans région dans Universe : on affiche Runeterra (le monde de LoL)
const NO_REGION = "Runeterra";
// Identifiants Universe qui ne suivent pas l'identifiant Data Dragon en minuscules
const UNIVERSE_SLUGS = { Renata: "renataglasc" };

/**
 * @returns {Promise<Map<string, string>|null>} - Région (nom en français) par identifiant
 *   Universe du champion, ou `null` si Universe ne répond pas.
 */
export async function fetchChampionRegions() {
  try {
    const response = await fetch(UNIVERSE_URL);
    if (!response.ok) return null;
    const { champions = [], factions = [] } = await response.json();
    const regionNames = new Map(factions.map((f) => [f.slug, f.name]));
    return new Map(
      champions.map((c) => [
        c.slug,
        regionNames.get(c["associated-faction-slug"]) ?? NO_REGION,
      ]),
    );
  } catch {
    return null; // Réseau indisponible : pas d'indice de région
  }
}

/**
 * @param {Map<string, string>} regions - Résultat de fetchChampionRegions.
 * @param {string} championId - Identifiant Data Dragon (ex. "Locke").
 * @returns {string} - La région du champion, Runeterra s'il n'en a pas.
 */
export const getChampionRegion = (regions, championId) =>
  regions.get(UNIVERSE_SLUGS[championId] ?? championId.toLowerCase()) ??
  NO_REGION;

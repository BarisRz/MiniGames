import { createContext, useState, useContext, useMemo, useEffect } from "react";

const DDRAGON_URL = "https://ddragon.leagueoflegends.com";

const ChampionsContext = createContext(null);
export const useChampion = () => useContext(ChampionsContext);

// Précharge chaque fichier de sprite unique pour que les icônes s'affichent instantanément
function preloadSprites(version, champions) {
  const sprites = new Set(champions.map((champion) => champion.image.sprite));
  sprites.forEach((sprite) => {
    new Image().src = `${DDRAGON_URL}/cdn/${version}/img/sprite/${sprite}`;
  });
}

export function ChampionsProvider({ children }) {
  const [championList, setChampionList] = useState(null);
  const [version, setVersion] = useState(null);
  const [totalChampions, setTotalChampions] = useState(0);

  useEffect(() => {
    fetch(`${DDRAGON_URL}/api/versions.json`)
      .then((response) => response.json())
      .then((versions) => {
        const latestVersion = versions[0];
        return fetch(
          `${DDRAGON_URL}/cdn/${latestVersion}/data/en_US/champion.json`
        )
          .then((response) => response.json())
          .then((element) => {
            const championsArray = Object.values(element.data);
            preloadSprites(latestVersion, championsArray);
            setVersion(latestVersion);
            setTotalChampions(championsArray.length);
            setChampionList(championsArray);
          });
      });
  }, []);

  const value = useMemo(() => {
    return { championList, setChampionList, version, totalChampions };
  }, [championList, setChampionList, version, totalChampions]);

  return (
    <ChampionsContext.Provider value={value}>
      {children}
    </ChampionsContext.Provider>
  );
}

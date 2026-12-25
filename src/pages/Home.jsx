import GameCard from "../components/Home/GameCard";
import { useChampion } from "../contexts/ChampionsContext";
import { getBlindtestMode } from "../utils/highscores";

function Home() {
  const { totalChampions } = useChampion();

  return (
    <div className="flex flex-col space-y-2 mt-6 max-[1440px]:px-3 relative">
      <GameCard
        src={
          "https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Aatrox_0.jpg"
        }
        title={"League Artwork Blindtest"}
        imagePosition={"right -170px"}
        modes={[
          {
            to: "/game1/quick",
            title: "Partie rapide",
            description: "10 champions tirés au hasard",
            highscoreKey: getBlindtestMode(10),
            shortTitle: "10 champions",
          },
          {
            to: "/game1/infinite",
            title: "Tous les champions",
            description: totalChampions
              ? `Les ${totalChampions} champions`
              : "Tous les champions",
            highscoreKey: getBlindtestMode(),
            shortTitle: "Infini",
          },
        ]}
      />
      <GameCard
        src={
          "https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Locke_0.jpg"
        }
        title={"Champ Select Blindtest"}
        imagePosition={"right -70px"}
        modes={[
          {
            title: "Partie rapide",
            description: "10 répliques de sélection à reconnaître",
            choicesLabel: "Choisis la langue des répliques",
            choices: [
              {
                to: "/game2/quick?lang=fr",
                title: "Français",
                flag: "fr",
                description: "Répliques en VF",
              },
              {
                to: "/game2/quick?lang=en",
                title: "English",
                flag: "gb",
                description: "Répliques en VO",
              },
            ],
            highscoreKey: "voice-10",
            shortTitle: "10 champions",
          },
        ]}
      />
      <GameCard title={"Pas encore dispo..."} />
    </div>
  );
}

export default Home;

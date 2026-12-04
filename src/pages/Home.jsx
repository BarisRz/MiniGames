import GameCard from "../components/Home/GameCard";
import { useChampion } from "../contexts/ChampionsContext";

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
          },
          {
            to: "/game1/infinite",
            title: "Tous les champions",
            description: totalChampions
              ? `Les ${totalChampions} champions`
              : "Tous les champions",
          },
        ]}
      />
      <GameCard title={"Pas encore dispo..."} />
      <GameCard title={"Pas encore dispo..."} />
    </div>
  );
}

export default Home;

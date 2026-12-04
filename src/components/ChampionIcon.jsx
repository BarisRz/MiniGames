import PropTypes from "prop-types";
import { useChampion } from "../contexts/ChampionsContext";

const SPRITE_ICON_SIZE = 48; // Taille d'une icône dans le sprite Data Dragon
const SPRITE_WIDTH = SPRITE_ICON_SIZE * 10; // Un sprite contient 10 icônes par ligne

// Affiche l'icône d'un champion à partir du sprite Data Dragon (déjà préchargé)
export default function ChampionIcon({ champion, size = 40, className = "" }) {
  const { version } = useChampion();
  const { sprite, x, y } = champion.image;
  const scale = size / SPRITE_ICON_SIZE;

  return (
    <div
      role="img"
      aria-label={champion.name}
      className={`shrink-0 bg-no-repeat ${className}`}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(https://ddragon.leagueoflegends.com/cdn/${version}/img/sprite/${sprite})`,
        backgroundPosition: `-${x * scale}px -${y * scale}px`,
        backgroundSize: `${SPRITE_WIDTH * scale}px auto`,
      }}
    />
  );
}

ChampionIcon.propTypes = {
  champion: PropTypes.shape({
    name: PropTypes.string.isRequired,
    image: PropTypes.shape({
      sprite: PropTypes.string.isRequired,
      x: PropTypes.number.isRequired,
      y: PropTypes.number.isRequired,
    }).isRequired,
  }).isRequired,
  size: PropTypes.number,
  className: PropTypes.string,
};

import PropTypes from "prop-types";
import { Trophy } from "lucide-react";

/**
 * Ligne de fin de partie sur le meilleur score : « Nouveau record ! » en doré si le
 * score vient de battre le record, sinon le record à battre.
 */
function HighscoreLine({ bestScore, isNewRecord }) {
  if (isNewRecord) {
    return (
      <p className="mt-3 flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-sm font-bold text-amber-700 dark:bg-[#3a3024] dark:text-amber-400">
        <Trophy size={16} className="shrink-0" />
        Nouveau record !
      </p>
    );
  }
  if (bestScore <= 0) return null;
  return (
    <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-subtitle dark:text-dark-subtitle">
      <Trophy size={16} className="shrink-0" />
      Record : {bestScore} {bestScore > 1 ? "points" : "point"}
    </p>
  );
}

HighscoreLine.propTypes = {
  bestScore: PropTypes.number.isRequired, // Record avant cette partie
  isNewRecord: PropTypes.bool.isRequired,
};

export default HighscoreLine;

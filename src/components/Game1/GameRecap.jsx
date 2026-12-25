import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import HighscoreLine from "./HighscoreLine";

/**
 * Récapitulatif de fin de partie : une ligne par champion, dans l'ordre joué, avec son
 * résultat et ses points. L'artwork du champion est intégré à droite de la ligne, en
 * fondu, comme les cartes de l'accueil.
 */
function GameRecap({
  history,
  score,
  getSplashUrl,
  onReplay,
  perfectPoints = 10,
  bestScore = 0,
  isNewRecord = false,
}) {
  const found = history.filter((round) => round.result === "correct").length;
  const missed = history.length - found;

  return (
    <div className="w-screen max-w-[1000px] m-auto mt-6 mb-10 px-3">
      {/* En-tête : score total */}
      <div className="flex flex-col items-center text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-subtitle dark:text-dark-subtitle">
          Partie terminée
        </p>
        <p className="mt-1 text-5xl font-extrabold text-accent max-[500px]:text-4xl">
          {score} {score > 1 ? "points" : "point"}
        </p>
        <p className="mt-2 text-subtitle dark:text-dark-subtitle">
          {found} {found > 1 ? "trouvés" : "trouvé"} · {missed}{" "}
          {missed > 1 ? "ratés" : "raté"}
        </p>
        <HighscoreLine bestScore={bestScore} isNewRecord={isNewRecord} />
      </div>

      {/* Une ligne par champion */}
      <ol className="mt-6 flex flex-col gap-2">
        {history.map((round, index) => {
          const isCorrect = round.result === "correct";
          // Trouvé avant le moindre palier de netteté : mise en avant dorée
          const isPerfect = isCorrect && round.points >= perfectPoints;
          return (
            <li
              key={round.id}
              className={`h-20 rounded-xl bg-no-repeat overflow-hidden max-[500px]:h-16 ${
                isPerfect
                  ? "ring-2 ring-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.45)]"
                  : ""
              }`}
              style={{
                backgroundImage: `url(${getSplashUrl(round.id)})`,
                backgroundSize: "55% auto",
                backgroundPosition: "right 22%",
              }}
            >
              <div
                className={`h-full flex items-center gap-4 pl-6 pr-4 rounded-xl border bg-gradient-to-r from-secondary from-45% to-transparent dark:from-dark-secondary dark:from-45% max-[500px]:pl-4 max-[500px]:gap-3 ${
                  isPerfect
                    ? "border-transparent from-amber-50 dark:from-[#3a3024]"
                    : isCorrect
                      ? "border-green-500/50"
                      : "border-red-500/40"
                }`}
              >
                <span className="w-6 shrink-0 text-right text-sm font-bold text-subtitle dark:text-dark-subtitle">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xl font-bold text-title dark:text-dark-title max-[500px]:text-base">
                    {round.name}
                  </p>
                  {isPerfect ? (
                    <p className="flex items-center gap-1 text-sm font-bold text-amber-600 dark:text-amber-400">
                      <Sparkles size={14} className="shrink-0" />
                      Parfait · +{round.points} pts
                    </p>
                  ) : (
                    <p
                      className={`text-sm font-semibold ${
                        isCorrect
                          ? "text-green-600 dark:text-green-500"
                          : "text-red-500"
                      }`}
                    >
                      {isCorrect
                        ? `Trouvé · +${round.points} ${round.points > 1 ? "pts" : "pt"}`
                        : "Raté · 0 pt"}
                    </p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Actions */}
      <div className="mt-8 flex justify-center gap-3">
        <button
          type="button"
          onClick={onReplay}
          className="rounded-xl border border-accent bg-accent px-6 py-3 font-bold text-white hover:bg-blue-800 hover:border-blue-800 transition-colors"
        >
          Rejouer
        </button>
        <Link
          to="/"
          className="rounded-xl border border-secondary-accent bg-secondary px-6 py-3 font-bold text-title hover:border-accent transition-colors dark:bg-dark-secondary dark:border-dark-secondary dark:text-dark-title dark:hover:border-accent"
        >
          Accueil
        </Link>
      </div>
    </div>
  );
}

GameRecap.propTypes = {
  history: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      result: PropTypes.oneOf(["correct", "missed"]).isRequired,
      points: PropTypes.number.isRequired,
    }),
  ).isRequired,
  score: PropTypes.number.isRequired,
  getSplashUrl: PropTypes.func.isRequired,
  onReplay: PropTypes.func.isRequired,
  perfectPoints: PropTypes.number, // Points d'une manche parfaite (aucun palier de netteté)
  bestScore: PropTypes.number, // Record du mode avant cette partie
  isNewRecord: PropTypes.bool,
};

export default GameRecap;

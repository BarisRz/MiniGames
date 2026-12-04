import { useEffect, useLayoutEffect, useRef } from "react";
import PropTypes from "prop-types";
import { Volume2, VolumeX } from "lucide-react";

const STATUS_STYLES = {
  playing: { ring: "ring-primary dark:ring-dark-primary", bar: "bg-accent" },
  correct: {
    ring: "ring-green-500",
    bar: "bg-green-500",
    halo: "34, 197, 94", // green-500
  },
  missed: {
    ring: "ring-red-500",
    bar: "bg-red-500",
    halo: "239, 68, 68", // red-500
  },
};

const PixelatedImage = ({
  src,
  width = 100,
  length,
  found,
  score,
  roundPoints,
  missed,
  pixelSize,
  status = "playing",
  championName,
  timeLeft,
  elapsed,
  roundStart,
  roundDuration,
  revealCountdown,
  isMuted = false,
  onToggleMute,
}) => {
  const canvasRef = useRef(null);
  const timerBarRef = useRef(null);
  const isImageClear = status !== "playing";
  const effectivePixelSize = isImageClear ? 1 : pixelSize;
  const isRevealed = timeLeft <= revealCountdown + 1e-6; // Image nette, plus que quelques secondes

  // useLayoutEffect : l'image est dessinée avant l'affichage, dans la même frame que le
  // changement de statut, pour éviter de voir l'ancienne image sans son texte
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const img = new Image();
    let cancelled = false;

    const draw = () => {
      if (cancelled) return;
      const originalWidth = img.width;
      const originalHeight = img.height;

      canvas.width = originalWidth;
      canvas.height = originalHeight;

      const scaledWidth = Math.ceil(originalWidth / effectivePixelSize);
      const scaledHeight = Math.ceil(originalHeight / effectivePixelSize);

      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = scaledWidth;
      tempCanvas.height = scaledHeight;
      const tempCtx = tempCanvas.getContext("2d");

      tempCtx.drawImage(img, 0, 0, scaledWidth, scaledHeight);

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        tempCanvas,
        0,
        0,
        scaledWidth,
        scaledHeight,
        0,
        0,
        originalWidth,
        originalHeight,
      );
    };

    img.src = src;
    // Image déjà en cache (préchargée) : dessin immédiat, sinon au chargement
    if (img.complete && img.naturalWidth > 0) draw();
    else img.onload = draw;

    return () => {
      cancelled = true;
      img.onload = null;
    };
  }, [src, effectivePixelSize]);

  // Barre du timer calculée à chaque frame depuis l'horloge réelle (performance.now),
  // la même que le jeu : elle reste juste même après un passage en arrière-plan
  useEffect(() => {
    const bar = timerBarRef.current;
    const setRemaining = (seconds) => {
      const ratio = Math.min(Math.max(1 - seconds / roundDuration, 0), 1);
      bar.style.width = `${ratio * 100}%`;
    };

    // Manche terminée : barre figée au temps de fin de manche
    if (status !== "playing") {
      setRemaining(elapsed);
      return;
    }

    let frame;
    const update = () => {
      setRemaining((performance.now() - roundStart) / 1000);
      frame = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, [status, elapsed, roundStart, roundDuration]);

  const styles = STATUS_STYLES[status];

  let label = `${length} ${length === 1 ? "restant" : "restants"}`;
  if (status === "correct") label = "Bonne réponse!";
  if (status === "missed") label = "Raté !";

  return (
    <div className={`ring-2 ${styles.ring} overflow-hidden transition-colors`}>
      <div className="relative w-full bg-secondary-accent dark:bg-dark-secondary2 h-20 max-[500px]:h-12">
        <div
          className={`${styles.bar} h-20 flex items-center max-[500px]:h-12`}
          style={{ width: `${width}%` }}
        >
          <div className="absolute inset-0 flex items-center justify-between gap-4 px-10 font-bold text-black dark:text-dark-title max-[500px]:px-4">
            <p className="min-w-0 truncate text-3xl max-[500px]:text-xl">
              {label}
            </p>
            <div className="flex items-center gap-4 max-[500px]:gap-3">
              {onToggleMute && (
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isMuted ? "Activer le son" : "Couper le son"}
                  title={isMuted ? "Activer le son" : "Couper le son"}
                  className="p-2 rounded-lg opacity-70 hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 transition max-[500px]:p-1"
                >
                  {isMuted ? (
                    <VolumeX className="w-6 h-6 max-[500px]:w-5 max-[500px]:h-5" />
                  ) : (
                    <Volume2 className="w-6 h-6 max-[500px]:w-5 max-[500px]:h-5" />
                  )}
                </button>
              )}
              <div className="flex flex-col items-end leading-tight whitespace-nowrap">
                <p className="text-xl max-[500px]:text-sm">
                  {score} {score > 1 ? "pts" : "pt"}
                </p>
                <p className="text-sm font-semibold max-[500px]:text-xs">
                  {found} {found > 1 ? "trouvés" : "trouvé"} · {missed}{" "}
                  {missed > 1 ? "ratés" : "raté"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="relative">
        <canvas ref={canvasRef} className="w-full block" />
        {/* Fin de manche : halo centré (vert si trouvé, rouge si raté) qui s'estompe vers les bords, avec le nom par-dessus */}
        {isImageClear && (
          <div
            className="absolute inset-0 flex items-center justify-center p-4"
            style={{
              background: `radial-gradient(circle at center, rgba(${styles.halo}, 0.6) 0%, rgba(${styles.halo}, 0.3) 35%, rgba(${styles.halo}, 0) 70%)`,
              animation: "missed-fade-in 0.4s ease-out both",
            }}
          >
            <p
              className="text-center text-6xl font-extrabold text-white max-[500px]:text-3xl"
              style={{
                textShadow:
                  "0 0 2px #000, 0 2px 6px rgba(0, 0, 0, 0.9), 0 0 24px rgba(0, 0, 0, 0.6)",
              }}
            >
              {championName}
              {/* Points gagnés sur une bonne réponse */}
              {status === "correct" && (
                <span className="block mt-2 text-3xl max-[500px]:text-xl">
                  +{roundPoints} {roundPoints > 1 ? "pts" : "pt"}
                </span>
              )}
            </p>
          </div>
        )}
        {/* Barre du temps restant : se vide sur toute la manche, rouge une fois l'image nette */}
        <div
          ref={timerBarRef}
          className={`absolute bottom-0 left-0 h-2 transition-colors max-[500px]:h-1.5 ${
            isRevealed ? "bg-red-500" : "bg-accent"
          }`}
        />
      </div>
    </div>
  );
};

PixelatedImage.propTypes = {
  src: PropTypes.string.isRequired,
  width: PropTypes.number,
  length: PropTypes.number.isRequired,
  found: PropTypes.number.isRequired,
  score: PropTypes.number.isRequired,
  roundPoints: PropTypes.number,
  missed: PropTypes.number.isRequired,
  pixelSize: PropTypes.number.isRequired,
  status: PropTypes.oneOf(["playing", "correct", "missed"]),
  championName: PropTypes.string,
  timeLeft: PropTypes.number.isRequired,
  elapsed: PropTypes.number.isRequired,
  roundStart: PropTypes.number.isRequired,
  roundDuration: PropTypes.number.isRequired,
  revealCountdown: PropTypes.number.isRequired,
  isMuted: PropTypes.bool,
  onToggleMute: PropTypes.func,
};

export default PixelatedImage;

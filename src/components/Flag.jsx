import PropTypes from "prop-types";

/**
 * Petit drapeau dessiné en SVG. Les emojis drapeaux ne s'affichent pas sous Windows
 * (sa police d'emojis n'en contient pas, on y voit « FR » ou « GB ») : le SVG s'affiche
 * partout de la même façon.
 */

const FLAGS = {
  // France : trois bandes verticales
  fr: (
    <>
      <rect width="1" height="2" fill="#002654" />
      <rect x="1" width="1" height="2" fill="#ffffff" />
      <rect x="2" width="1" height="2" fill="#ce1126" />
    </>
  ),
  // Royaume-Uni : croix de Saint-André (blanche et rouge) sous la croix de Saint-Georges
  gb: (
    <>
      <rect width="3" height="2" fill="#012169" />
      <path d="M0,0 L3,2 M3,0 L0,2" stroke="#ffffff" strokeWidth="0.4" />
      <path
        d="M0,0 L1.5,1 M3,2 L1.5,1 M3,0 L1.5,1 M0,2 L1.5,1"
        stroke="#c8102e"
        strokeWidth="0.15"
      />
      <path d="M1.5,0 V2 M0,1 H3" stroke="#ffffff" strokeWidth="0.66" />
      <path d="M1.5,0 V2 M0,1 H3" stroke="#c8102e" strokeWidth="0.4" />
    </>
  ),
};

function Flag({ country, className = "" }) {
  const flag = FLAGS[country];
  if (!flag) return null;
  return (
    <svg
      viewBox="0 0 3 2"
      role="img"
      aria-hidden="true"
      className={`inline-block h-[0.9em] w-auto shrink-0 rounded-[2px] ring-1 ring-black/10 dark:ring-white/10 ${className}`}
    >
      {flag}
    </svg>
  );
}

Flag.propTypes = {
  country: PropTypes.oneOf(Object.keys(FLAGS)).isRequired, // Code pays : "fr", "gb"
  className: PropTypes.string,
};

export default Flag;

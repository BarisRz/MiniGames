export default function About() {
  return (
    <div className="flex mt-16 justify-center px-4 max-[500px]:mt-10">
      <div className="w-full max-w-xl">
        <h1 className="text-4xl font-bold text-title dark:text-dark-title max-[500px]:text-3xl">
          À propos
        </h1>
        <p className="mt-6 text-lg text-subtitle dark:text-dark-subtitle">
          MiniGames est un projet fait pour le fun, dans le but de me
          familiariser avec le développement front. J&apos;aimerais le rendre
          fullstack et jouable à plusieurs dans un futur proche.
        </p>
        {/* Mention demandée par Riot pour les projets de fans */}
        <p className="mt-16 text-xs text-subtitle/70 dark:text-dark-subtitle/70">
          MiniGames n&apos;est pas approuvé par Riot Games et ne reflète pas les
          opinions de Riot Games ni de quiconque officiellement impliqué dans la
          production ou la gestion de ses propriétés. Riot Games et toutes les
          propriétés associées sont des marques commerciales ou des marques
          déposées de Riot Games, Inc.
        </p>
      </div>
    </div>
  );
}

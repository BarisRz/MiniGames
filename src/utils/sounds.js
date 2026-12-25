/**
 * Petits sons d'interface générés avec l'API Web Audio : aucun fichier à charger.
 * Tous les sons sont très courts ; leur volume général se règle avec MASTER_VOLUME.
 */

const MUTE_STORAGE_KEY = "minigames-muted";
// Volume général, multiplie le volume de chaque son (1 = volumes d'origine, très discrets).
// À 3, les sons restent courts mais s'entendent par-dessus un stream ou une vidéo.
const MASTER_VOLUME = 3;

let audioContext = null;

const UNLOCK_EVENTS = ["pointerdown", "keydown", "touchstart"];
// Délai max pour qu'un contexte en cours de démarrage joue encore la note demandée
// (au-delà, la note serait jouée en retard : on l'abandonne)
const MAX_RESUME_DELAY = 200;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioContext) audioContext = new AudioContextClass();
  return audioContext;
}

/**
 * Les navigateurs bloquent l'audio tant que l'utilisateur n'a pas interagi avec la page
 * (ex. après un F5). Le contexte ne peut être démarré que PENDANT un clic, un toucher ou
 * une frappe : on le débloque donc à la première interaction, n'importe où sur la page.
 */
function unlockAudio() {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "running") {
    removeUnlockListeners();
    return;
  }
  ctx
    .resume()
    .then(() => {
      if (ctx.state === "running") removeUnlockListeners();
    })
    .catch(() => {});
}

function removeUnlockListeners() {
  UNLOCK_EVENTS.forEach((event) =>
    window.removeEventListener(event, unlockAudio, true),
  );
}

if (typeof window !== "undefined") {
  UNLOCK_EVENTS.forEach((event) =>
    window.addEventListener(event, unlockAudio, {
      capture: true,
      passive: true,
    }),
  );
}

/**
 * Exécute `play` seulement quand le contexte audio tourne réellement. Programmer des notes
 * sur un contexte encore suspendu les rend inaudibles (l'enveloppe de volume est déjà
 * « passée » au démarrage) : c'était la cause du premier son très bas ou absent.
 */
function withRunningContext(play) {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "running") {
    play(ctx);
    return;
  }
  const requestedAt = performance.now();
  ctx
    .resume()
    .then(() => {
      const isLate = performance.now() - requestedAt > MAX_RESUME_DELAY;
      if (ctx.state === "running" && !isLate) play(ctx);
    })
    .catch(() => {});
}

/**
 * Joue une note brève avec une attaque rapide et une décroissance douce.
 * @param {number} frequency - Fréquence en Hz.
 * @param {number} duration - Durée en secondes.
 * @param {object} [options]
 * @param {number} [options.volume=0.05] - Volume max (0 à 1).
 * @param {OscillatorType} [options.type="sine"] - Forme d'onde.
 * @param {number} [options.delay=0] - Décalage avant la note, en secondes.
 * @param {number} [options.endFrequency] - Fréquence de fin (glissando), optionnelle.
 */
function playTone(
  frequency,
  duration,
  { volume = 0.05, type = "sine", delay = 0, endFrequency } = {},
) {
  withRunningContext((ctx) =>
    scheduleTone(ctx, frequency, duration, {
      volume,
      type,
      delay,
      endFrequency,
    }),
  );
}

function scheduleTone(
  ctx,
  frequency,
  duration,
  { volume, type, delay, endFrequency },
) {
  // Petite avance (10 ms) pour que le début de l'enveloppe ne tombe jamais dans le passé
  const start = ctx.currentTime + 0.01 + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(
      endFrequency,
      start + duration,
    );
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(
    Math.min(volume * MASTER_VOLUME, 1),
    start + 0.005,
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

// Pas de son quand la page est en arrière-plan (alt-tab, autre onglet)
const canPlay = () => typeof document === "undefined" || !document.hidden;

/**
 * « Tic » discret à chaque palier de netteté ; la note monte un peu à chaque palier.
 * @param {number} step - Numéro du palier atteint (1 = premier palier).
 */
export function playStepSound(step) {
  if (!canPlay()) return;
  playTone(520 * 1.12 ** (step - 1), 0.045, {
    volume: 0.035,
    type: "triangle",
  });
}

// Champion trouvé : deux notes montantes
export function playCorrectSound() {
  if (!canPlay()) return;
  playTone(660, 0.09, { volume: 0.05, type: "triangle" });
  playTone(990, 0.14, { volume: 0.05, type: "triangle", delay: 0.07 });
}

// Champion raté : une note grave qui descend
export function playMissedSound() {
  if (!canPlay()) return;
  playTone(300, 0.22, { volume: 0.05, type: "triangle", endFrequency: 190 });
}

// Champion déjà passé : double « tic » sourd, très discret (ce n'est pas une erreur grave)
export function playAlreadyPlayedSound() {
  if (!canPlay()) return;
  playTone(420, 0.05, { volume: 0.03, type: "sine" });
  playTone(420, 0.05, { volume: 0.03, type: "sine", delay: 0.08 });
}

// Préférence mute, mémorisée entre les visites
export function getStoredMuted() {
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function storeMuted(muted) {
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
  } catch {
    // Stockage indisponible (navigation privée…) : la préférence n'est pas mémorisée
  }
}

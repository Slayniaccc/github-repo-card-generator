/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the /api/card function, when it isn't on the same host as the app. */
  readonly VITE_EMBED_ORIGIN?: string;
}

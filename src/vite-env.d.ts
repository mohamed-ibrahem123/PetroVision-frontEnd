/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional absolute API origin. Empty = same origin (nginx / Vite proxy). */
  readonly VITE_API_BASE_URL?: string
  readonly VITE_DEV_API_TARGET?: string
}

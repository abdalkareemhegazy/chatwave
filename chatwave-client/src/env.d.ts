/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the ChatWave API, e.g. http://127.0.0.1:8000/api */
  readonly VITE_API_URL?: string;
  /** Set by `composer phone`: the API and the real-time server are behind the page's own address. */
  readonly VITE_PHONE?: string;
  /**
   * Where the speech models for converting voice messages to text are downloaded from.
   * Defaults to the Hugging Face hub; point it at your own copy to host them yourself.
   */
  readonly VITE_SPEECH_MODELS_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

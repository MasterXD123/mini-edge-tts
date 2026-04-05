const VOICES = {
  'Dalia': {
    id: 'es-MX-DaliaNeural',
    name: 'Dalia',
    country: 'México',
    gender: 'F',
    lang: 'es-MX',
    previewText: 'Hola soy Dalia de México'
  },
  'Alvaro': {
    id: 'es-ES-AlvaroNeural',
    name: 'Álvaro',
    country: 'España',
    gender: 'M',
    lang: 'es-ES',
    previewText: 'Hola soy Álvaro de España'
  },
  'Elvira': {
    id: 'es-ES-ElviraNeural',
    name: 'Elvira',
    country: 'España',
    gender: 'F',
    lang: 'es-ES',
    previewText: 'Hola soy Elvira de España'
  },
  'Tomas': {
    id: 'es-AR-TomasNeural',
    name: 'Tomás',
    country: 'Argentina',
    gender: 'M',
    lang: 'es-AR',
    previewText: 'Hola soy Tomás de Argentina'
  }
};

const DEFAULT_OPTIONS = {
  rate: '+25%',
  maxWordsPerChunk: 250,
  cacheEnabled: true,
  cacheSize: 2000,
  timeout: 60000,
  outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
  voice: null,
  parallel: false,
  chunkDelay: 100
};

const RATE_OPTIONS = {
  '+0%': 1.0,
  '+25%': 1.25,
  '+50%': 1.5,
  '+75%': 1.75,
  '+100%': 2.0,
  'normal': 1.0,
  'default': 1.25,
  'fast': 1.5,
  'max': 2.0
};

function getVoiceConfig(voiceId) {
  return VOICES[voiceId] || VOICES['Mario'];
}

function getAllVoices() {
  return Object.entries(VOICES).map(([id, config]) => ({
    id,
    name: config.name,
    country: config.country,
    gender: config.gender,
    previewText: config.previewText
  }));
}

module.exports = {
  VOICES,
  DEFAULT_OPTIONS,
  RATE_OPTIONS,
  getVoiceConfig,
  getAllVoices
};

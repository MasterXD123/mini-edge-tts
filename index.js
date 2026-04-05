const { EdgeTTSEngine } = require('./src/engine');
const { getAllVoices, getVoiceConfig, VOICES, DEFAULT_OPTIONS, RATE_OPTIONS } = require('./src/voices');
const { splitByWords, generateChunkIds } = require('./src/chunker');
const { Cache, LRUCache } = require('./src/cache');
const { getStats, clearCache: clearMetrics, recordRequest, recordCacheHit, recordCacheMiss, recordGeneration, recordError } = require('./src/metrics');

const instances = new Map();

function getInstance(options = {}) {
  const key = JSON.stringify(options);
  
  if (!instances.has(key)) {
    instances.set(key, new EdgeTTSEngine(options));
  }
  
  return instances.get(key);
}

async function getVoices(options = {}) {
  const engine = getInstance(options);
  const voiceList = getAllVoices();
  const result = [];
  
  for (const voice of voiceList) {
    try {
      const previewBuffer = await engine.getPreview(voice.id);
      result.push({
        id: voice.id,
        name: voice.name,
        country: voice.country,
        gender: voice.gender,
        previewBuffer
      });
    } catch (e) {
      result.push({
        id: voice.id,
        name: voice.name,
        country: voice.country,
        gender: voice.gender,
        previewBuffer: null,
        error: e.message
      });
    }
  }
  
  return result;
}

async function getPreview(voiceId, options = {}) {
  const engine = getInstance(options);
  return await engine.getPreview(voiceId);
}

async function speak(text, voice = 'Dalia', options = {}) {
  const engine = getInstance(options);
  return await engine.speak(text, voice, options);
}

async function speakBuffer(text, voice = 'Dalia', options = {}) {
  const engine = getInstance(options);
  return await engine.speakBuffer(text, voice, options);
}

async function *speakChunks(text, voice = 'Dalia', options = {}) {
  const engine = getInstance(options);
  yield* engine.speakChunks(text, voice, options);
}

function getStatsMetrics(options = {}) {
  const engine = getInstance(options);
  return engine.getStats();
}

async function clearCache(options = {}) {
  const engine = getInstance(options);
  return await engine.clearCache();
}

module.exports = {
  EdgeTTSEngine,
  getVoices,
  getPreview,
  speak,
  speakBuffer,
  speakChunks,
  getStats,
  clearCache,
  VOICES,
  DEFAULT_OPTIONS,
  RATE_OPTIONS,
  splitByWords,
  generateChunkIds,
  Cache,
  LRUCache,
  getStatsMetrics,
  clearCacheMetrics: clearMetrics,
  recordRequest,
  recordCacheHit,
  recordCacheMiss,
  recordGeneration,
  recordError
};

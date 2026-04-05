const { EdgeTTS } = require('node-edge-tts');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { getVoiceConfig } = require('./voices');
const { DEFAULT_OPTIONS } = require('./voices');
const { splitByWords, generateChunkIds } = require('./chunker');
const { Cache } = require('./cache');
const { 
  recordRequest, 
  recordCacheHit, 
  recordCacheMiss, 
  recordGeneration,
  recordError,
  getStats: getMetricsStats,
  resetMetrics
} = require('./metrics');

const OUTPUTS_DIR = path.join(__dirname, '..', 'outputs');
const MAX_OUTPUTS_SIZE_MB = 10;

function _cleanupOutputsIfNeeded() {
  if (!fs.existsSync(OUTPUTS_DIR)) {
    fs.mkdirSync(OUTPUTS_DIR, { recursive: true });
    return;
  }
  
  const files = fs.readdirSync(OUTPUTS_DIR).filter(f => f.endsWith('.mp3'));
  let totalSize = 0;
  
  for (const file of files) {
    const filePath = path.join(OUTPUTS_DIR, file);
    totalSize += fs.statSync(filePath).size;
  }
  
  const totalSizeMB = totalSize / 1024 / 1024;
  
  if (totalSizeMB >= MAX_OUTPUTS_SIZE_MB) {
    const fileList = files.map(f => ({
      name: f,
      time: fs.statSync(path.join(OUTPUTS_DIR, f)).mtime.getTime()
    })).sort((a, b) => a.time - b.time);
    
    for (const file of fileList) {
      fs.unlinkSync(path.join(OUTPUTS_DIR, file.name));
    }
  }
}

class EdgeTTSEngine {
  constructor(options = {}) {
    _cleanupOutputsIfNeeded();
    
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.cache = new Cache({
      cacheDir: this.options.cacheDir,
      cacheSize: this.options.cacheSize
    });
  }

  _generateCacheKey(text, voice, rate, format) {
    return crypto.createHash('sha1')
      .update(text + voice + rate + format)
      .digest('hex');
  }

  _randomDelay() {
    return Math.floor(Math.random() * 101) + 50;
  }

  async _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async _generateChunk(text, voice, rate, format, outputFile) {
    const voiceConfig = getVoiceConfig(voice);
    
    const tts = new EdgeTTS({
      voice: voiceConfig.id,
      lang: voiceConfig.lang,
      rate: rate,
      outputFormat: format,
      timeout: 60000
    });

    await tts.ttsPromise(text, outputFile);
    
    const buffer = fs.readFileSync(outputFile);
    fs.unlinkSync(outputFile);
    
    return buffer;
  }

  async _generatePreview(voiceId, outputFile) {
    const voiceConfig = getVoiceConfig(voiceId);
    
    const tts = new EdgeTTS({
      voice: voiceConfig.id,
      lang: voiceConfig.lang,
      outputFormat: this.options.outputFormat,
      timeout: 60000
    });

    await tts.ttsPromise(voiceConfig.previewText, outputFile);
    
    const buffer = fs.readFileSync(outputFile);
    fs.unlinkSync(outputFile);
    
    return buffer;
  }

  async speak(text, voice = 'Mario', options = {}) {
    const opts = { ...this.options, ...options };
    const startTime = Date.now();
    
    if (!text || !text.trim()) {
      throw new Error('Texto vacío');
    }
    
    const chunks = splitByWords(text, opts.maxWordsPerChunk);
    
    if (chunks.length <= 1) {
      return this.speakBuffer(text, voice, options);
    }
    
    return this.speakChunks(text, voice, options);
  }

  async speakBuffer(text, voice = 'Mario', options = {}) {
    const opts = { ...this.options, ...options };
    const startTime = Date.now();
    
    if (!text || !text.trim()) {
      throw new Error('Texto vacío');
    }
    
    const chunks = splitByWords(text, opts.maxWordsPerChunk);
    const buffers = [];
    
    for (let i = 0; i < chunks.length; i++) {
      const chunkBuffer = await this._getChunk(chunks[i], voice, opts.rate, opts.outputFormat, i);
      buffers.push(chunkBuffer);
      if (i < chunks.length - 1 && opts.chunkDelay > 0) {
        await this._delay(this._randomDelay());
      }
    }
    
    const result = Buffer.concat(buffers);
    recordRequest(Date.now() - startTime);
    
    return result;
  }

  async *speakChunks(text, voice = 'Mario', options = {}) {
    const opts = { ...this.options, ...options };
    const startTime = Date.now();
    
    if (!text || !text.trim()) {
      throw new Error('Texto vacío');
    }
    
    const chunks = splitByWords(text, opts.maxWordsPerChunk);
    const baseKey = this._generateCacheKey(text, voice, opts.rate, opts.outputFormat);
    const total = chunks.length;
    
    for (let i = 0; i < chunks.length; i++) {
      const chunkStart = Date.now();
      
      let buffer = await this._getChunk(chunks[i], voice, opts.rate, opts.outputFormat, i);
      
      const chunkId = i === 0 ? baseKey : `${baseKey}_p${i}`;
      
      recordGeneration(buffer.length, Date.now() - chunkStart);
      
      yield {
        id: chunkId,
        index: i,
        total,
        buffer
      };
      
      if (i < chunks.length - 1 && opts.chunkDelay > 0) {
        await this._delay(this._randomDelay());
      }
    }
    
    recordRequest(Date.now() - startTime);
  }

  async _getChunk(text, voice, rate, format, chunkIndex) {
    const cacheKey = this._generateCacheKey(text, voice, rate, format);
    const chunkKey = chunkIndex === 0 ? cacheKey : `${cacheKey}_p${chunkIndex}`;
    
    if (this.options.cacheEnabled) {
      const cached = await this.cache.get(text, voice, rate, format, chunkIndex);
      if (cached) {
        recordCacheHit();
        return cached;
      }
      recordCacheMiss();
    }
    
    const tempFile = path.join(this.cache.cacheDir, `temp_${chunkKey}.mp3`);
    const buffer = await this._generateChunk(text, voice, rate, format, tempFile);
    
    if (this.options.cacheEnabled) {
      await this.cache.set(text, voice, rate, format, chunkIndex, buffer);
    }
    
    return buffer;
  }

  async getPreview(voiceId) {
    if (this.cache.hasPreview(voiceId)) {
      return await this.cache.getPreview(voiceId);
    }
    
    const tempFile = path.join(this.cache.cacheDir, `preview_${voiceId}.mp3`);
    const buffer = await this._generatePreview(voiceId, tempFile);
    
    await this.cache.setPreview(voiceId, buffer);
    
    return buffer;
  }

  getStats() {
    return getMetricsStats();
  }

  async clearCache() {
    return await this.cache.clear();
  }
}

module.exports = { EdgeTTSEngine };

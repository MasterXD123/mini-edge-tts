const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

class LRUCache {
  constructor(maxSize = 2000) {
    this.maxSize = maxSize;
    this.cache = new Map();
  }

  get(key) {
    if (!this.cache.has(key)) return null;
    const value = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, value);
    return value;
  }

  set(key, value) {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    this.cache.set(key, value);
  }

  has(key) {
    return this.cache.has(key);
  }

  delete(key) {
    return this.cache.delete(key);
  }

  get size() {
    return this.cache.size;
  }

  clear() {
    const count = this.cache.size;
    this.cache.clear();
    return count;
  }
}

class Cache {
  constructor(options = {}) {
    this.l1 = new LRUCache(options.cacheSize || 2000);
    this.cacheDir = options.cacheDir || path.join(__dirname, '..', 'cache');
    this.previewDir = path.join(this.cacheDir, 'previews');
    this.audioDir = path.join(this.cacheDir, 'audio');
    
    this._ensureDirs();
  }

  _ensureDirs() {
    if (!fs.existsSync(this.cacheDir)) {
      fs.mkdirSync(this.cacheDir, { recursive: true });
    }
    if (!fs.existsSync(this.previewDir)) {
      fs.mkdirSync(this.previewDir, { recursive: true });
    }
    if (!fs.existsSync(this.audioDir)) {
      fs.mkdirSync(this.audioDir, { recursive: true });
    }
  }

  _generateCacheKey(text, voice, rate, format) {
    return crypto.createHash('sha1')
      .update(text + voice + rate + format)
      .digest('hex');
  }

  _getChunkKey(baseKey, index) {
    return index === 0 ? baseKey : `${baseKey}_p${index}`;
  }

  async get(text, voice, rate, format, chunkIndex = 0) {
    const baseKey = this._generateCacheKey(text, voice, rate, format);
    const chunkKey = this._getChunkKey(baseKey, chunkIndex);
    
    let buffer = this.l1.get(chunkKey);
    if (buffer) return buffer;
    
    const filePath = path.join(this.audioDir, `${chunkKey}.mp3`);
    if (fs.existsSync(filePath)) {
      buffer = fs.readFileSync(filePath);
      this.l1.set(chunkKey, buffer);
      return buffer;
    }
    
    return null;
  }

  async set(text, voice, rate, format, chunkIndex, buffer) {
    const baseKey = this._generateCacheKey(text, voice, rate, format);
    const chunkKey = this._getChunkKey(baseKey, chunkIndex);
    
    this.l1.set(chunkKey, buffer);
    
    const filePath = path.join(this.audioDir, `${chunkKey}.mp3`);
    fs.writeFileSync(filePath, buffer);
  }

  async getPreview(voiceId) {
    let buffer = this.l1.get(`preview_${voiceId}`);
    if (buffer) return buffer;
    
    const filePath = path.join(this.previewDir, `${voiceId.toLowerCase()}.mp3`);
    if (fs.existsSync(filePath)) {
      buffer = fs.readFileSync(filePath);
      this.l1.set(`preview_${voiceId}`, buffer);
      return buffer;
    }
    
    return null;
  }

  async setPreview(voiceId, buffer) {
    this.l1.set(`preview_${voiceId}`, buffer);
    
    const filePath = path.join(this.previewDir, `${voiceId.toLowerCase()}.mp3`);
    fs.writeFileSync(filePath, buffer);
  }

  hasPreview(voiceId) {
    const filePath = path.join(this.previewDir, `${voiceId.toLowerCase()}.mp3`);
    return fs.existsSync(filePath);
  }

  async clear() {
    const l1Count = this.l1.clear();
    
    let diskCount = 0;
    let freedBytes = 0;
    
    const audioFiles = fs.readdirSync(this.audioDir);
    for (const file of audioFiles) {
      const filePath = path.join(this.audioDir, file);
      freedBytes += fs.statSync(filePath).size;
      fs.unlinkSync(filePath);
      diskCount++;
    }
    
    return {
      cleared: l1Count + diskCount,
      freedMB: (freedBytes / 1024 / 1024).toFixed(2)
    };
  }

  get size() {
    return this.l1.size;
  }
}

module.exports = { Cache, LRUCache };

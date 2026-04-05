const metrics = {
  requests: 0,
  cacheHits: 0,
  cacheMisses: 0,
  generations: 0,
  totalBytes: 0,
  responseTimes: [],
  chunkTimes: [],
  errors: 0,
  startTime: Date.now()
};

function recordRequest(responseTime) {
  metrics.requests++;
  metrics.responseTimes.push(responseTime);
  if (metrics.responseTimes.length > 1000) {
    metrics.responseTimes.shift();
  }
}

function recordCacheHit() {
  metrics.cacheHits++;
}

function recordCacheMiss() {
  metrics.cacheMisses++;
}

function recordGeneration(bytes, chunkTime) {
  metrics.generations++;
  metrics.totalBytes += bytes;
  metrics.chunkTimes.push(chunkTime);
  if (metrics.chunkTimes.length > 1000) {
    metrics.chunkTimes.shift();
  }
}

function recordError() {
  metrics.errors++;
}

function getStats() {
  const mem = process.memoryUsage();
  const heapUsed = Math.round(mem.heapUsed / 1024 / 1024);
  const heapTotal = Math.round(mem.heapTotal / 1024 / 1024);
  const rss = Math.round(mem.rss / 1024 / 1024);
  
  const avgResponse = metrics.responseTimes.length > 0
    ? Math.round(metrics.responseTimes.reduce((a, b) => a + b, 0) / metrics.responseTimes.length)
    : 0;
  
  const avgChunk = metrics.chunkTimes.length > 0
    ? Math.round(metrics.chunkTimes.reduce((a, b) => a + b, 0) / metrics.chunkTimes.length)
    : 0;
  
  const hitRate = metrics.requests > 0
    ? ((metrics.cacheHits / metrics.requests) * 100).toFixed(1) + '%'
    : '0%';
  
  const errorRate = metrics.requests > 0
    ? ((metrics.errors / metrics.requests) * 100).toFixed(1) + '%'
    : '0%';
  
  const uptime = Date.now() - metrics.startTime;
  
  return {
    requests: metrics.requests,
    cacheHits: metrics.cacheHits,
    cacheMisses: metrics.cacheMisses,
    hitRate,
    generations: metrics.generations,
    totalBytes: metrics.totalBytes,
    avgResponseTime: avgResponse,
    avgChunkTime: avgChunk,
    errorRate,
    memoryUsage: {
      heapUsed,
      heapTotal,
      rss
    },
    uptime
  };
}

function resetMetrics() {
  metrics.requests = 0;
  metrics.cacheHits = 0;
  metrics.cacheMisses = 0;
  metrics.generations = 0;
  metrics.totalBytes = 0;
  metrics.responseTimes = [];
  metrics.chunkTimes = [];
  metrics.errors = 0;
  metrics.startTime = Date.now();
}

module.exports = {
  metrics,
  recordRequest,
  recordCacheHit,
  recordCacheMiss,
  recordGeneration,
  recordError,
  getStats,
  resetMetrics
};

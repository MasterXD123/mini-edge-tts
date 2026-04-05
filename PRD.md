# 📄 PRD - mini-edge-tts v2.0
## Librería Ultra-Rápida de Text-to-Speech con Edge TTS

---

## 1. Resumen Ejecutivo

**mini-edge-tts** es una librería Node.js ultra-rápida que convierte texto a voz usando Microsoft Edge TTS. Diseñada para uso interno con énfasis en:

- ⚡ **Velocidad**: Cache instantáneo (RAM → Disco → Generar)
- 🧠 **Eficiencia**: Chunking inteligente por palabras
- 🔊 **Calidad**: Audio 48kbps mono
- 📦 **Simplicidad**: API limpia + CLI

---

## 2. Objetivos del Producto

| Objetivo | Métrica |
|----------|---------|
| Tiempo de respuesta (cache) | <10ms |
| Tiempo de respuesta (nuevo texto) | <3000ms |
| Cache hit ratio | >80% |
| Soporte de texto máximo | 5000 palabras |
| Disponibilidad | 99.9% |

---

## 3. Alcance

### ✅ Incluido

- 4 voces fijas (2 México, 2 España)
- Preview de voces con cache
- Chunking por palabras (250 palabras/chunk)
- Cache de dos niveles (RAM + Disco)
- CLI para terminal
- Métricas en tiempo real

### ❌ Excluido

- Frontend/web
- Múltiples idiomas (solo español)
- Streaming en tiempo real
- Autenticación
- Distribución masiva

---

## 4. Arquitectura

```
┌─────────────────────────────────────────────────────────────┐
│                        mini-edge-tts                        │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐     │
│  │    CLI     │    │  Librería  │    │   Cache    │     │
│  │  (bin/)    │◄──►│  (index)   │◄──►│  L1 + L2   │     │
│  └─────────────┘    └──────┬──────┘    └─────────────┘     │
│                           │                                 │
│                    ┌──────▼──────┐                         │
│                    │   Engine    │                         │
│                    │   TTS       │                         │
│                    └──────┬──────┘                         │
│                           │                                 │
│              ┌────────────┼────────────┐                     │
│              │            │            │                     │
│        ┌─────▼─────┐ ┌───▼────┐ ┌────▼─────┐             │
│        │  Voices   │ │Chunker │ │ Metrics  │             │
│        │ (4 fixed) │ │(words) │ │(realtime) │             │
│        └───────────┘ └────────┘ └──────────┘             │
└─────────────────────────────────────────────────────────────┘
```

---

## 5. Especificación de Voces

| ID Edge | Nombre | País | Género | Preview |
|--------|--------|------|--------|---------|
| `es-MX-DaliaNeural` | Dalia | México | ♀ F | "Hola soy Dalia de México" |
| `es-ES-AlvaroNeural` | Álvaro | España | ♂ M | "Hola soy Álvaro de España" |
| `es-ES-ElviraNeural` | Elvira | España | ♀ F | "Hola soy Elvira de España" |
| `es-AR-TomasNeural` | Tomás | Argentina | ♂ M | "Hola soy Tomás de Argentina" |

> **Nota:** Mario (es-MX-MarioNeural) no está disponible actualmente.

---

## 6. API de la Librería

### 6.1 getVoices()

```javascript
const voices = await edgeTTS.getVoices();
// → [{ id: 'Dalia', name: 'Dalia', country: 'México', gender: 'F', previewBuffer: <Buffer> }, ...]
```

### 6.2 getPreview(voiceId)

```javascript
const preview = await edgeTTS.getPreview('Mario');
// → <Buffer MP3>
```

### 6.3 speak(text, voice, options)

```javascript
// Texto corto (< 250 palabras) → Buffer
const audio = await edgeTTS.speak('Hola mundo', 'Mario');
// → <Buffer MP3>

// Texto largo (≥ 250 palabras) → AsyncGenerator
const generator = edgeTTS.speakChunks('Texto muy largo...', 'Mario');
for await (const chunk of generator) {
  console.log(chunk.id);     // 'hash', 'hash_p1', 'hash_p2'
  console.log(chunk.index);  // 0, 1, 2
  console.log(chunk.total);   // 3
  console.log(chunk.buffer); // <Buffer MP3>
}
```

### 6.4 speakBuffer(text, voice, options)

```javascript
// Siempre retorna un solo Buffer
const audio = await edgeTTS.speakBuffer('Texto largo...', 'Mario');
// → <Buffer MP3>
```

### 6.5 speakChunks(text, voice, options)

```javascript
// Siempre retorna AsyncGenerator
const generator = edgeTTS.speakChunks('Texto largo...', 'Mario');
for await (const chunk of generator) {
  // chunk = { id: string, index: number, total: number, buffer: Buffer }
}
```

### 6.6 getStats()

```javascript
const stats = edgeTTS.getStats();
// → { requests, cacheHits, cacheMisses, generations, avgResponseTime, avgChunkTime, errorRate, memoryUsage, uptime }
```

### 6.7 clearCache()

```javascript
await edgeTTS.clearCache();
// → { cleared: number, freedMB: number }
```

---

## 7. Opciones por Defecto

```javascript
const DEFAULT_OPTIONS = {
  rate: '+25%',                           // 1.25x velocidad
  maxWordsPerChunk: 250,                 // palabras por chunk
  cacheEnabled: true,
  cacheSize: 2000,
  timeout: 60000,
  outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
  voice: null,
  parallel: false,
  chunkDelay: 100                        // delay aleatorio 50-150ms entre chunks
};

// Tabla de velocidades
const RATE_OPTIONS = {
  '+0%': 1.0,    // normal
  '+25%': 1.25,  // default
  '+50%': 1.5,   // rápido
  '+75%': 1.75,
  '+100%': 2.0   // max
};
```

### 7.1 Delay Entre Chunks

Para evitar bloqueos por parte de Microsoft Edge TTS, la librería aplica un delay aleatorio entre la generación de cada chunk:

- **Valor:** 50-150ms (aleatorio)
- **Propósito:** Simular comportamiento humano y evitar detección de bots
- **Control:** Opción `chunkDelay` (0 para desactivar)
```

---

## 8. Chunking

### 8.1 Algoritmo

```
1. Dividir texto en palabras
2. Acumular hasta maxWords (250)
3. Cortar en final de oración si es posible
4. Si no, cortar por palabra
5. Asignar IDs: base, base_p1, base_p2, ...
```

### 8.2 Ejemplo

```
Texto: "Hola mundo. Este es un texto de prueba. Continuará."
maxWords = 10

Resultado:
- Chunk 0: "Hola mundo." (termina en punto)
- Chunk 1: "Este es un texto de prueba." (termina en punto)
- Chunk 2: "Continuará." (termina en punto)
```

### 8.3 IDs

```
Hash base: sha1(text + voice + rate + format)
Chunk 0: {hash}.mp3
Chunk 1: {hash}_p1.mp3
Chunk 2: {hash}_p2.mp3
```

---

## 9. Sistema de Cache

### 9.1 Estructura

```
cache/
├── previews/
│   ├── dalia.mp3
│   ├── mario.mp3
│   ├── alvaro.mp3
│   └── elvira.mp3
└── audio/
    ├── {hash}.mp3
    ├── {hash}_p1.mp3
    └── {hash}_p2.mp3
```

### 9.2 Flujo

```
1. Buscar L1 (RAM) → Hit → return
2. Buscar L2 (disco) → Hit → return + save L1
3. Generar TTS → return + save L1 + L2
```

---

## 10. CLI

### 10.1 Comandos

| Comando | Descripción |
|---------|-------------|
| `edge-tts speak "texto"` | Hablar texto |
| `edge-tts preview <voz>` | Reproducir preview |
| `edge-tts voices` | Listar voces |
| `edge-tts stats` | Ver métricas |
| `edge-tts config` | Ver configuración |
| `edge-tts config --voice <voz>` | Cambiar voz |
| `edge-tts config --rate <rate>` | Cambiar velocidad |
| `edge-tts clear-cache` | Limpiar cache |
| `edge-tts init` | Configuración inicial |

### 10.2 Opciones

| Opción | Alias | Default |
|--------|-------|---------|
| `--voice` | `-v` | config.voice |
| `--rate` | `-r` | config.rate |
| `--output` | `-o` | stdout |
| `--help` | `-h` | - |

---

## 11. Métricas

```javascript
{
  requests: 0,
  cacheHits: 0,
  cacheMisses: 0,
  generations: 0,
  totalBytes: 0,
  avgResponseTime: 0,
  avgChunkTime: 0,
  errorRate: 0,
  memoryUsage: { heapUsed, heapTotal, rss },
  uptime: 0
}
```

---

## 12. Configuración

Archivo: `~/.config/edge-tts.json`

```json
{
  "voice": "Mario",
  "rate": "+25%",
  "cacheSize": 2000,
  "maxWordsPerChunk": 250,
  "timeout": 60000
}
```

---

## 13. Limitaciones

| Límite | Valor |
|--------|-------|
| Texto máximo | 5000 palabras |
| Palabras/chunk | 250 |
| Cache RAM | 2000 entradas |
| Timeout/chunk | 60s |
| Formato | 48k mono |

---

## 14. Dependencias

```json
{
  "node": ">=18.0.0",
  "node-edge-tts": "^1.2.10",
  "commander": "^11.0.0"
}
```

---

## 15. Estructura de Archivos

```
mini-edge-tts/
├── package.json
├── index.js
├── src/
│   ├── voices.js
│   ├── engine.js
│   ├── cache.js
│   ├── chunker.js
│   ├── metrics.js
│   └── cli.js
├── bin/
│   └── edge-tts
└── cache/
    ├── previews/
    └── audio/
```

---

## 16. Casos de Uso

### Librería

```javascript
const edgeTTS = require('mini-edge-tts');
const audio = await edgeTTS.speak('Hola mundo', 'Mario');
fs.writeFileSync('output.mp3', audio);
```

### CLI

```bash
edge-tts speak "Hola mundo" -o output.mp3
edge-tts preview Mario
edge-tts stats
```

---

## 17. Plan de Implementación

| Fase | Descripción |
|------|-------------|
| 1 | Setup + voces |
| 2 | Cache L1 + L2 |
| 3 | Chunking |
| 4 | Engine TTS |
| 5 | Métricas |
| 6 | CLI |
| 7 | Exports |
| 8 | Testing |

---

## 18. Aprobaciones

- [ ] Plan aprobado
- [ ] Voces confirmadas
- [ ] Velocidad por defecto: +25%
- [ ] Chunking: 250 palabras
- [ ] Formato: 48k mono

---

**Documento creado:** 2026-04-04
**Versión:** 2.0.0

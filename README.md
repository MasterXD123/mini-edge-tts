# mini-edge-tts

Librería ultra-rápida de Text-to-Speech usando Microsoft Edge TTS.

## Características

- ⚡ **Cache instantáneo** (RAM + Disco)
- 🔊 **4 voces en español** (México, España, Argentina)
- 📝 **Chunking inteligente** (250 palabras/chunk)
- 🤖 **Delay anti-bloqueo** (50-150ms entre chunks)
- 🎯 **CLI fácil de usar**

## Instalación

```bash
# Local
npm install mini-edge-tts

# Global
npm install -g mini-edge-tts
```

## Uso como Librería

```javascript
const { EdgeTTSEngine } = require('mini-edge-tts');
const fs = require('fs');

const engine = new EdgeTTSEngine();

// Texto corto → Buffer
const audio = await engine.speakBuffer('Hola mundo', 'Dalia');
fs.writeFileSync('output.mp3', audio);

// Texto largo → Generator
for await (const chunk of engine.speakChunks('Texto muy largo...', 'Dalia')) {
  console.log(`Chunk ${chunk.index + 1}/${chunk.total}`);
  fs.appendFileSync('output.mp3', chunk.buffer);
}

// Obtener preview
const preview = await engine.getPreview('Dalia');
fs.writeFileSync('preview.mp3', preview);

// Métricas
console.log(engine.getStats());
```

## Voces Disponibles

| ID | Nombre | País | Género |
|----|--------|------|--------|
| `Dalia` | Dalia | México | ♀ F |
| `Alvaro` | Álvaro | España | ♂ M |
| `Elvira` | Elvira | España | ♀ F |
| `Tomas` | Tomás | Argentina | ♂ M |

## CLI

```bash
# Hablar texto
edge-tts speak "Hola mundo" -o output.mp3
edge-tts speak "Hola mundo" -v Dalia -r +50%

# Preview de voz
edge-tts preview Dalia -o preview.mp3

# Listar voces
edge-tts voices

# Ver métricas
edge-tts stats

# Limpiar cache
edge-tts clear-cache

# Configuración
edge-tts config -v Dalia
edge-tts config -r +50%
```

## Opciones

| Opción | Descripción | Default |
|--------|-------------|---------|
| `voice` | Voz a usar | `Dalia` |
| `rate` | Velocidad | `+25%` |
| `maxWordsPerChunk` | Palabras por chunk | `250` |
| `chunkDelay` | Delay entre chunks (ms) | `100` |
| `timeout` | Timeout por request (ms) | `60000` |

### Velocidades

- `+0%` → 1.0x (normal)
- `+25%` → 1.25x (default)
- `+50%` → 1.5x (rápido)
- `+100%` → 2.0x (máximo)

## API

### EdgeTTSEngine

```javascript
new EdgeTTSEngine(options)
```

#### Métodos

| Método | Descripción |
|--------|-------------|
| `speak(text, voice, options)` | Auto-detecta formato (Buffer o Generator) |
| `speakBuffer(text, voice, options)` | Siempre retorna Buffer |
| `speakChunks(text, voice, options)` | Siempre retorna AsyncGenerator |
| `getPreview(voiceId)` | Obtiene preview de voz |
| `getStats()` | Retorna métricas |
| `clearCache()` | Limpia cache |

## Funcionamiento Interno

### 1. Chunking
El texto se divide en chunks de 250 palabras (no caracteres). Cada chunk se procesa secuencialmente con un delay aleatorio de 50-150ms para evitar bloqueos.

### 2. Cache de Dos Niveles

```
L1 (RAM): Busca → Hit → return
L2 (Disco): Busca → Hit → return + save L1
Generar: TTS → return + save L1 + L2
```

### 3. Delay Anti-Bloqueo
```javascript
_randomDelay() {
  return Math.floor(Math.random() * 101) + 50; // 50-150ms
}
```

## Licencia

MIT

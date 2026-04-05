const { Command } = require('commander');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { EdgeTTSEngine } = require('./engine');
const { getAllVoices, getVoiceConfig } = require('./voices');

const CONFIG_DIR = path.join(os.homedir(), '.config');
const CONFIG_FILE = path.join(CONFIG_DIR, 'edge-tts.json');

function loadConfig() {
  if (fs.existsSync(CONFIG_FILE)) {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
  }
  return {
    voice: 'Dalia',
    rate: '+25%',
    cacheSize: 2000,
    maxWordsPerChunk: 250,
    timeout: 60000
  };
}

function saveConfig(config) {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

async function getVoicesWithPreviews(engine) {
  const voices = getAllVoices();
  const result = [];
  
  for (const voice of voices) {
    try {
      const previewBuffer = await engine.getPreview(voice.id);
      result.push({
        ...voice,
        previewBuffer
      });
    } catch (e) {
      result.push({
        ...voice,
        previewBuffer: null
      });
    }
  }
  
  return result;
}

async function initCLI() {
  const engine = new EdgeTTSEngine();
  const config = loadConfig();
  
  console.log('\n🔊 Generando previews de voces...\n');
  
  const voices = getAllVoices();
  for (const voice of voices) {
    try {
      await engine.getPreview(voice.id);
      console.log(`[${voice.name}] ✔`);
    } catch (e) {
      console.log(`[${voice.name}] ✘ ${e.message}`);
    }
  }
  
  console.log('\n📋 Voces disponibles:');
  voices.forEach((v, i) => {
    const gender = v.gender === 'F' ? '♀' : '♂';
    console.log(`${i + 1}) ${v.name} (${gender} ${v.country})`);
  });
  
  process.stdout.write('\nElige tu voz por defecto [1-4]: ');
  
  const stdin = process.stdin;
  stdin.setEncoding('utf-8');
  
  return new Promise((resolve) => {
    stdin.once('data', (line) => {
      const choice = parseInt(line.trim());
      if (choice >= 1 && choice <= 4) {
        config.voice = voices[choice - 1].id;
      }
      saveConfig(config);
      
      console.log(`\n⚡ Velocidad por defecto: +25% (1.25x)`);
      console.log('  Opciones: +0% (normal), +25% (default), +50% (1.5x), +100% (2x)');
      process.stdout.write('Deseas cambiar? (s/n): ');
      
      stdin.once('data', (line2) => {
        if (line2.trim().toLowerCase() === 's') {
          process.stdout.write('Ingresa velocidad (+/- %): ');
          stdin.once('data', (line3) => {
            config.rate = line3.trim();
            saveConfig(config);
            console.log('\n✅ Configuración guardada\n');
            resolve();
          });
        } else {
          saveConfig(config);
          console.log('\n✅ Configuración guardada\n');
          resolve();
        }
      });
    });
  });
}

async function main() {
  const program = new Command();
  
  program
    .name('edge-tts')
    .description('Ultra-fast Edge TTS CLI')
    .version('2.0.0');

  program
    .command('init')
    .description('Configuración inicial interactiva')
    .action(async () => {
      await initCLI();
    });

  program
    .command('speak')
    .description('Convertir texto a voz')
    .argument('<texto>', 'Texto a convertir')
    .option('-v, --voice <voz>', 'Voz a usar', loadConfig().voice)
    .option('-r, --rate <rate>', 'Velocidad', loadConfig().rate)
    .option('-o, --output <archivo>', 'Archivo de salida')
    .action(async (texto, options) => {
      const engine = new EdgeTTSEngine();
      try {
        const audio = await engine.speak(texto, options.voice, { rate: options.rate });
        
        if (options.output) {
          fs.writeFileSync(options.output, audio);
          console.log(`✅ Guardado en: ${options.output}`);
        } else {
          process.stdout.write(audio);
        }
      } catch (e) {
        console.error('❌ Error:', e.message);
        process.exit(1);
      }
    });

  program
    .command('preview')
    .description('Reproducir preview de voz')
    .argument('<voz>', 'ID de la voz')
    .option('-o, --output <archivo>', 'Guardar archivo')
    .action(async (voz, options) => {
      const engine = new EdgeTTSEngine();
      try {
        const audio = await engine.getPreview(voz);
        
        if (options.output) {
          fs.writeFileSync(options.output, audio);
          console.log(`✅ Guardado en: ${options.output}`);
        } else {
          process.stdout.write(audio);
        }
      } catch (e) {
        console.error('❌ Error:', e.message);
        process.exit(1);
      }
    });

  program
    .command('voices')
    .description('Listar voces disponibles')
    .option('-s, --show', 'Mostrar previews en base64')
    .action(async (options) => {
      const engine = new EdgeTTSEngine();
      const voices = await getVoicesWithPreviews(engine);
      
      voices.forEach((v, i) => {
        const gender = v.gender === 'F' ? '♀' : '♂';
        console.log(`${i + 1}) ${v.name} (${gender} ${v.country})`);
        
        if (options.show && v.previewBuffer) {
          console.log(`   Preview: ${v.previewBuffer.toString('base64').substring(0, 50)}...`);
        }
      });
    });

  program
    .command('stats')
    .description('Ver métricas')
    .action(() => {
      const engine = new EdgeTTSEngine();
      const stats = engine.getStats();
      
      console.log('\n📊 Métricas:');
      console.log(`  Requests: ${stats.requests}`);
      console.log(`  Cache Hits: ${stats.cacheHits}`);
      console.log(`  Cache Misses: ${stats.cacheMisses}`);
      console.log(`  Hit Rate: ${stats.hitRate}`);
      console.log(`  Generations: ${stats.generations}`);
      console.log(`  Avg Response: ${stats.avgResponseTime}ms`);
      console.log(`  Avg Chunk: ${stats.avgChunkTime}ms`);
      console.log(`  Error Rate: ${stats.errorRate}`);
      console.log(`  Memory: ${stats.memoryUsage.heapUsed}MB / ${stats.memoryUsage.heapTotal}MB`);
      console.log(`  Uptime: ${Math.floor(stats.uptime / 1000 / 60)}min\n`);
    });

  program
    .command('config')
    .description('Ver/cambiar configuración')
    .option('-v, --voice <voz>', 'Cambiar voz por defecto')
    .option('-r, --rate <rate>', 'Cambiar velocidad')
    .action((options) => {
      const config = loadConfig();
      
      if (options.voice) {
        config.voice = options.voice;
        saveConfig(config);
        console.log(`✅ Voz configurada: ${options.voice}`);
      }
      
      if (options.rate) {
        config.rate = options.rate;
        saveConfig(config);
        console.log(`✅ Velocidad configurada: ${options.rate}`);
      }
      
      if (!options.voice && !options.rate) {
        console.log('\n⚙️ Configuración actual:');
        console.log(`  Voz: ${config.voice}`);
        console.log(`  Velocidad: ${config.rate}`);
        console.log(`  Cache Size: ${config.cacheSize}\n`);
      }
    });

  program
    .command('clear-cache')
    .description('Limpiar cache')
    .action(async () => {
      const engine = new EdgeTTSEngine();
      const result = await engine.clearCache();
      console.log(`✅ Cache limpiado: ${result.cleared} entradas, ${result.freedMB}MB liberados`);
    });

  program.parse();
}

module.exports = { main, loadConfig, saveConfig };

function splitByWords(text, maxWords = 250) {
  const trimmed = text.trim();
  if (!trimmed) return [];
  
  const words = trimmed.split(/\s+/);
  if (words.length === 0) return [];
  
  const chunks = [];
  let currentChunk = [];
  let wordCount = 0;
  
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const cleanWord = word.replace(/[.,!?]+$/, '');
    const isSentenceEnd = /[.!?]$/.test(word);
    
    currentChunk.push(word);
    wordCount++;
    
    const shouldSplit = 
      wordCount >= maxWords ||
      (isSentenceEnd && wordCount >= 10 && i < words.length - 1);
    
    if (shouldSplit) {
      chunks.push(currentChunk.join(' '));
      currentChunk = [];
      wordCount = 0;
    }
  }
  
  if (currentChunk.length > 0) {
    chunks.push(currentChunk.join(' '));
  }
  
  return chunks.length > 0 ? chunks : [''];
}

function generateChunkIds(baseHash, totalChunks) {
  const ids = [];
  for (let i = 0; i < totalChunks; i++) {
    ids.push(i === 0 ? baseHash : `${baseHash}_p${i}`);
  }
  return ids;
}

module.exports = {
  splitByWords,
  generateChunkIds
};

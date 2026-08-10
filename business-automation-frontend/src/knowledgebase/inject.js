// src/knowledgebase/inject.js

import pdfFile from './BizNotify_Documentation.pdf';

let knowledgeChunks = [];
let isProcessed = false;

/**
 * Load and process PDF file
 */
async function loadAndProcessPDF() {
  if (isProcessed) return knowledgeChunks;

  try {
    console.log('Loading PDF knowledge base...');
    
    // Fetch the PDF file
    const response = await fetch(pdfFile);
    const arrayBuffer = await response.arrayBuffer();
    
    // Dynamically import pdf-parse
    const pdfParse = (await import('pdf-parse')).default;
    
    // Parse PDF to text
    const data = await pdfParse(Buffer.from(arrayBuffer));
    const text = data.text;
    
    console.log(`PDF loaded: ${text.length} characters extracted`);
    
    // Split into chunks by sections/topics
    knowledgeChunks = chunkByTopics(text);
    
    isProcessed = true;
    console.log(`Knowledge base ready: ${knowledgeChunks.length} chunks`);
    
    return knowledgeChunks;
  } catch (error) {
    console.error('Error loading PDF:', error);
    
    // If PDF fails to load, use minimal fallback
    knowledgeChunks = getMinimalFallback();
    isProcessed = true;
    return knowledgeChunks;
  }
}

/**
 * Split text into chunks by topics/sections
 */
function chunkByTopics(text) {
  const chunks = [];
  
  // Clean the text
  const cleanText = text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\s+/g, ' ')
    .trim();
  
  // Split by numbered sections or double newlines
  const sections = cleanText.split(/\n\n(?=[A-Z0-9])/);
  
  for (const section of sections) {
    if (section.trim().length > 50) { // Ignore very short sections
      chunks.push(section.trim());
    }
  }
  
  // If no sections found, split by character length
  if (chunks.length === 0) {
    let currentChunk = '';
    const words = cleanText.split(' ');
    
    for (const word of words) {
      if ((currentChunk + ' ' + word).length > 800) {
        chunks.push(currentChunk.trim());
        currentChunk = word;
      } else {
        currentChunk += (currentChunk ? ' ' : '') + word;
      }
    }
    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }
  }
  
  return chunks;
}

/**
 * Find relevant chunks based on query
 */
function findRelevantChunks(query, maxChunks = 3) {
  const queryWords = query.toLowerCase().split(/\s+/).filter(word => word.length > 2);
  
  const scoredChunks = knowledgeChunks.map((chunk, index) => {
    const chunkLower = chunk.toLowerCase();
    let score = 0;
    
    for (const word of queryWords) {
      const regex = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      const matches = chunkLower.match(regex);
      if (matches) {
        score += matches.length;
      }
    }
    
    // Bonus for title matches
    if (chunkLower.includes(queryWords.join(' '))) {
      score += 5;
    }
    
    return { chunk, index, score };
  });
  
  const relevant = scoredChunks
    .sort((a, b) => b.score - a.score)
    .slice(0, maxChunks)
    .filter(item => item.score > 0)
    .map(item => item.chunk);
  
  return relevant.length > 0 ? relevant : [knowledgeChunks[0]]; // Return first chunk if no match
}

/**
 * Minimal fallback if PDF fails
 */
function getMinimalFallback() {
  return [
    "BizNotify is a multi-channel business messaging platform supporting SMS, WhatsApp, and Email. It offers user registration with Gmail verification, subscription plans (Starter $49/mo, Professional $149/mo, Enterprise Custom), campaign management with scheduling, contact management with CSV import, mobile preview, response management, and weekly reports. Admin features include user management, subscription plan management, and contact message responses."
  ];
}

/**
 * Public API - Get relevant knowledge for a query
 */
export async function getRelevantKnowledge(query) {
  await loadAndProcessPDF();
  return findRelevantChunks(query);
}

/**
 * Get all knowledge chunks
 */
export async function getAllKnowledge() {
  await loadAndProcessPDF();
  return knowledgeChunks;
}

/**
 * Test function
 */
export async function testKnowledgeBase() {
  const chunks = await loadAndProcessPDF();
  console.log(`Total chunks: ${chunks.length}`);
  console.log('First chunk preview:', chunks[0]?.substring(0, 200));
  
  const testQueries = ['How do I create a campaign?', 'What is the pricing?'];
  for (const query of testQueries) {
    const relevant = await getRelevantKnowledge(query);
    console.log(`Query: "${query}" - Found ${relevant.length} chunks`);
  }
}
// src/services/groqService.js

import { getRelevantKnowledge } from '../knowledgebase/inject';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

const SYSTEM_PROMPT_BASE = `You are a helpful, friendly, and knowledgeable AI assistant for BizNotify. Answer questions naturally and use the provided knowledge base context when relevant. For non-BizNotify questions, answer conversationally. Keep responses concise and friendly.`;

export const generateAIResponse = async (userMessage, conversationHistory = []) => {
  try {
    const apiKey = import.meta.env.VITE_GROQ_API_KEY;
    
    if (!apiKey) {
      console.error('Groq API key not found');
      return null;
    }

    // Get relevant knowledge
    const relevantChunks = await getRelevantKnowledge(userMessage);
    
    // Build system prompt with context
    let systemPrompt = SYSTEM_PROMPT_BASE;
    if (relevantChunks.length > 0) {
      systemPrompt += '\n\nRELEVANT CONTEXT:\n' + relevantChunks.join('\n\n');
    }

    const messages = [
      { role: 'system', content: systemPrompt }
    ];

    // Add conversation history (last 6 messages)
    const recentHistory = conversationHistory.slice(-6);
    for (const msg of recentHistory) {
      messages.push({
        role: msg.sender === 'user' ? 'user' : 'assistant',
        content: msg.text
      });
    }

    // Add current user message
    messages.push({ role: 'user', content: userMessage });

    // Current active Groq models (as of 2025)
    const models = [
      'llama-3.3-70b-versatile',    // Latest Llama model
      'llama-3.1-8b-instant',       // Fast Llama model
      'llama3-70b-8192',            // Llama 3 70B
      'llama3-8b-8192',             // Llama 3 8B
      'mixtral-8x7b-32768',         // Mixtral
      'gemma2-9b-it'                // Gemma 2
    ];
    
    for (const model of models) {
      try {
        console.log(`Trying model: ${model}`);
        
        const response = await fetch(GROQ_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: model,
            messages: messages,
            temperature: 0.7,
            max_tokens: 300,
            top_p: 0.9,
            stream: false
          })
        });

        const data = await response.json();
        
        if (response.ok && data.choices?.[0]?.message?.content) {
          console.log(`Success with model: ${model}`);
          return data.choices[0].message.content;
        } else {
          const errorMsg = data.error?.message || 'Unknown error';
          console.warn(`Model ${model} failed: ${errorMsg}`);
          
          // If model is decommissioned, try next one
          if (errorMsg.includes('decommissioned')) {
            continue;
          }
          
          // For other errors, also try next model
          continue;
        }
      } catch (modelError) {
        console.warn(`Model ${model} error:`, modelError.message);
        continue;
      }
    }

    console.error('All models failed');
    return null;
      
  } catch (error) {
    console.error('Request failed:', error);
    return null;
  }
};
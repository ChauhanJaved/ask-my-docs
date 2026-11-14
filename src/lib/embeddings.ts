/**
 * Embedding Service supporting 768-dimensional models:
 * 1. Google Gemini (gemini-embedding-001 / text-embedding-004) with outputDimensionality: 768
 * 2. BAAI/bge-base-en-v1.5 via Hugging Face Serverless Inference API (768 dimensions)
 */

export type EmbeddingTaskType = 'query' | 'document';

export interface EmbeddingOptions {
  taskType?: EmbeddingTaskType;
  provider?: 'gemini' | 'huggingface' | 'auto';
}

function cleanApiKey(key?: string): string {
  if (!key) return '';
  return key.trim().replace(/^["']|["']$/g, '');
}

/**
 * Get the currently active embedding configuration metadata.
 */
export function getActiveEmbeddingConfig(): { provider: string; model: string; dimension: number } {
  const preferred = (process.env.EMBEDDING_PROVIDER || 'auto').toLowerCase();
  const hasGemini = Boolean(cleanApiKey(process.env.GEMINI_API_KEY));
  const hasHF = Boolean(cleanApiKey(process.env.HUGGINGFACE_API_KEY));

  if (preferred === 'gemini' || (preferred === 'auto' && hasGemini)) {
    return {
      provider: 'gemini',
      model: 'gemini-embedding-001',
      dimension: 768
    };
  }

  if (preferred === 'huggingface' || (preferred === 'auto' && hasHF)) {
    return {
      provider: 'huggingface',
      model: 'BAAI/bge-base-en-v1.5',
      dimension: 768
    };
  }

  return {
    provider: 'gemini',
    model: 'gemini-embedding-001',
    dimension: 768
  };
}

/**
 * Generates an embedding for a single text string (768 dimensions).
 */
export async function generateEmbedding(
  text: string,
  options: EmbeddingOptions = {}
): Promise<number[]> {
  const embeddings = await generateBatchEmbeddings([text], options);
  if (!embeddings[0]) {
    throw new Error('Failed to generate embedding: empty result returned');
  }
  return embeddings[0];
}

/**
 * Generates embeddings in batch for an array of text chunks (768 dimensions).
 */
export async function generateBatchEmbeddings(
  texts: string[],
  options: EmbeddingOptions = {}
): Promise<number[][]> {
  if (!texts || texts.length === 0) {
    return [];
  }

  const preferred = (options.provider || process.env.EMBEDDING_PROVIDER || 'auto').toLowerCase();
  const geminiKey = cleanApiKey(process.env.GEMINI_API_KEY);
  const hfKey = cleanApiKey(process.env.HUGGINGFACE_API_KEY);

  // If Gemini is requested or auto-selected
  if (preferred === 'gemini' || (preferred === 'auto' && geminiKey)) {
    try {
      return await embedWithGemini(texts, options.taskType || 'document', geminiKey);
    } catch (geminiError) {
      // If HuggingFace key is available, attempt fallback
      if (hfKey && preferred === 'auto') {
        console.warn('Gemini embedding failed, falling back to Hugging Face:', geminiError);
        return await embedWithHuggingFace(texts, options.taskType || 'document', hfKey);
      }
      throw geminiError;
    }
  }

  // If HuggingFace is requested or auto-selected
  if (preferred === 'huggingface' || (preferred === 'auto' && hfKey)) {
    try {
      return await embedWithHuggingFace(texts, options.taskType || 'document', hfKey);
    } catch (hfError) {
      if (geminiKey && preferred === 'auto') {
        console.warn('Hugging Face embedding failed, falling back to Gemini:', hfError);
        return await embedWithGemini(texts, options.taskType || 'document', geminiKey);
      }
      throw hfError;
    }
  }

  throw new Error(
    'No embedding API key found. Please set GEMINI_API_KEY or HUGGINGFACE_API_KEY in your environment.'
  );
}

/**
 * Google Gemini Embedding Implementation (768 dimensions via outputDimensionality)
 */
async function embedWithGemini(
  texts: string[],
  taskType: EmbeddingTaskType,
  apiKey: string
): Promise<number[][]> {
  const BATCH_SIZE = 50; // Gemini supports up to 100 requests per batch call
  const allEmbeddings: number[][] = [];
  const geminiTaskType = taskType === 'query' ? 'RETRIEVAL_QUERY' : 'RETRIEVAL_DOCUMENT';

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: batch.map(text => ({
            model: 'models/gemini-embedding-001',
            content: { parts: [{ text }] },
            taskType: geminiTaskType,
            outputDimensionality: 768
          }))
        })
      }
    );

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Gemini Embedding API error (${response.status}): ${errBody}`);
    }

    const data = await response.json();
    if (!data.embeddings || !Array.isArray(data.embeddings)) {
      throw new Error('Unexpected response structure from Gemini Embedding API');
    }

    for (const item of data.embeddings) {
      if (!item.values || item.values.length !== 768) {
        throw new Error(
          `Unexpected embedding dimensions from Gemini: expected 768, got ${item.values?.length}`
        );
      }
      allEmbeddings.push(item.values);
    }
  }

  return allEmbeddings;
}

/**
 * Hugging Face Serverless Inference API for BAAI/bge-base-en-v1.5 (768 dimensions)
 */
async function embedWithHuggingFace(
  texts: string[],
  taskType: EmbeddingTaskType,
  apiKey: string
): Promise<number[][]> {
  const BATCH_SIZE = 25;
  const allEmbeddings: number[][] = [];

  // Try router URL first, then fallback to direct api-inference URL
  const endpoints = [
    'https://router.huggingface.co/hf-inference/models/BAAI/bge-base-en-v1.5',
    'https://api-inference.huggingface.co/models/BAAI/bge-base-en-v1.5'
  ];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const formattedInputs = batch.map(text =>
      taskType === 'query' ? `Represent this sentence for searching relevant passages: ${text}` : text
    );

    let lastError: Error | null = null;
    let batchSuccess = false;

    for (const url of endpoints) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            inputs: formattedInputs,
            options: { wait_for_model: true }
          })
        });

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`Hugging Face API returned status ${response.status}: ${errText}`);
        }

        const data = await response.json();

        if (Array.isArray(data)) {
          if (Array.isArray(data[0])) {
            allEmbeddings.push(...(data as number[][]));
            batchSuccess = true;
            break;
          } else if (typeof data[0] === 'number') {
            allEmbeddings.push(data as number[]);
            batchSuccess = true;
            break;
          }
        }

        throw new Error('Unexpected response format from Hugging Face embedding endpoint');
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }

    if (!batchSuccess && lastError) {
      throw lastError;
    }
  }

  return allEmbeddings;
}

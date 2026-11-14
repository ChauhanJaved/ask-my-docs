-- ============================================================================
-- Migration: 768-Dimension Embeddings & match_documents RPC Function
-- Supports: Google Gemini (gemini-embedding-001 / text-embedding-004 @ 768 dims)
--           and BAAI/bge-base-en-v1.5 (768 dims)
-- ============================================================================

-- Ensure the vector extension is available
CREATE EXTENSION IF NOT EXISTS "vector";

-- 1. Drop existing HNSW index on embeddings (was 1536 dims)
DROP INDEX IF EXISTS idx_document_chunks_embedding;

-- 2. Clear out any legacy vectors with non-768 dimensions so the type alter succeeds
UPDATE document_chunks
SET embedding = NULL
WHERE embedding IS NOT NULL;

-- 3. Alter the embedding column to 768 dimensions
ALTER TABLE document_chunks
ALTER COLUMN embedding TYPE vector(768);

-- 4. Recreate the HNSW index for 768-dimension cosine distance
CREATE INDEX idx_document_chunks_embedding
ON document_chunks
USING hnsw (embedding vector_cosine_ops);

-- 5. Create or replace the match_documents RPC function for similarity search
CREATE OR REPLACE FUNCTION match_documents (
    query_embedding vector(768),
    match_count int DEFAULT 5,
    org_id uuid DEFAULT NULL
)
RETURNS TABLE (
    id uuid,
    document_id uuid,
    chunk_index int,
    content text,
    token_count int,
    similarity float,
    metadata jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT
        dc.id,
        dc.document_id,
        dc.chunk_index,
        dc.content,
        dc.token_count,
        1 - (dc.embedding <=> query_embedding) AS similarity,
        dc.metadata
    FROM document_chunks dc
    WHERE (org_id IS NULL OR dc.organization_id = org_id)
      AND dc.embedding IS NOT NULL
    ORDER BY dc.embedding <=> query_embedding
    LIMIT match_count;
END;
$$;

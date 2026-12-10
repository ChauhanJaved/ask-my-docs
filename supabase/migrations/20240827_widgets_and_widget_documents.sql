-- ============================================================================
-- Migration: Embeddable Widgets & Per-Widget Document Scoping (MVP)
-- ============================================================================

-- 1. Create widgets table (each organization can have 1+ widgets per plan quota)
CREATE TABLE IF NOT EXISTS public.widgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL DEFAULT 'Website Chatbot',
    bot_name TEXT NOT NULL DEFAULT 'FTChat Assistant',
    welcome_message TEXT NOT NULL DEFAULT 'Hi there! How can I help you today?',
    placeholder_text TEXT NOT NULL DEFAULT 'Ask a question...',
    primary_color TEXT NOT NULL DEFAULT '#6366f1',
    position TEXT NOT NULL DEFAULT 'bottom-right' CHECK (position IN ('bottom-right', 'bottom-left')),
    theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
    system_prompt TEXT NOT NULL DEFAULT 'You are a helpful AI assistant. Answer the user''s question based ONLY on the provided context. If the context doesn''t contain enough information to answer confidently, say you don''t know.',
    use_all_documents BOOLEAN NOT NULL DEFAULT true,
    allowed_domains TEXT[] NOT NULL DEFAULT '{}'::text[],
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_widgets_org_created ON public.widgets(organization_id, created_at DESC);

-- 2. Create widget_documents join table (many-to-many scoping of docs per widget)
CREATE TABLE IF NOT EXISTS public.widget_documents (
    widget_id UUID NOT NULL REFERENCES public.widgets(id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (widget_id, document_id)
);

CREATE INDEX IF NOT EXISTS idx_widget_documents_doc ON public.widget_documents(document_id);
CREATE INDEX IF NOT EXISTS idx_widget_documents_org ON public.widget_documents(organization_id);

-- 3. Link chat_sessions to widgets so chat logs can identify which widget handled the chat
ALTER TABLE public.chat_sessions
    ADD COLUMN IF NOT EXISTS widget_id UUID REFERENCES public.widgets(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_chat_sessions_widget ON public.chat_sessions(widget_id, created_at DESC);

-- 4. Updated_at trigger for widgets
CREATE OR REPLACE FUNCTION public.update_widgets_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_widgets_updated_at ON public.widgets;
CREATE TRIGGER tr_widgets_updated_at
    BEFORE UPDATE ON public.widgets
    FOR EACH ROW
    EXECUTE FUNCTION public.update_widgets_updated_at();

-- 5. Enable RLS on new tables
ALTER TABLE public.widgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.widget_documents ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies for widgets
DROP POLICY IF EXISTS "Widgets are viewable by organization members" ON public.widgets;
CREATE POLICY "Widgets are viewable by organization members"
ON public.widgets FOR SELECT
TO authenticated
USING (organization_id = (SELECT public.get_auth_user_org_id()));

DROP POLICY IF EXISTS "Widgets are insertable by org owners and admins" ON public.widgets;
CREATE POLICY "Widgets are insertable by org owners and admins"
ON public.widgets FOR INSERT
TO authenticated
WITH CHECK (
    organization_id = (SELECT public.get_auth_user_org_id())
    AND (SELECT public.is_org_admin_or_owner())
);

DROP POLICY IF EXISTS "Widgets are updatable by org owners and admins" ON public.widgets;
CREATE POLICY "Widgets are updatable by org owners and admins"
ON public.widgets FOR UPDATE
TO authenticated
USING (
    organization_id = (SELECT public.get_auth_user_org_id())
    AND (SELECT public.is_org_admin_or_owner())
)
WITH CHECK (
    organization_id = (SELECT public.get_auth_user_org_id())
    AND (SELECT public.is_org_admin_or_owner())
);

DROP POLICY IF EXISTS "Widgets are deletable by org owners and admins" ON public.widgets;
CREATE POLICY "Widgets are deletable by org owners and admins"
ON public.widgets FOR DELETE
TO authenticated
USING (
    organization_id = (SELECT public.get_auth_user_org_id())
    AND (SELECT public.is_org_admin_or_owner())
);

-- 7. RLS Policies for widget_documents
DROP POLICY IF EXISTS "Widget documents are viewable by organization members" ON public.widget_documents;
CREATE POLICY "Widget documents are viewable by organization members"
ON public.widget_documents FOR SELECT
TO authenticated
USING (organization_id = (SELECT public.get_auth_user_org_id()));

DROP POLICY IF EXISTS "Widget documents are insertable by org owners and admins" ON public.widget_documents;
CREATE POLICY "Widget documents are insertable by org owners and admins"
ON public.widget_documents FOR INSERT
TO authenticated
WITH CHECK (
    organization_id = (SELECT public.get_auth_user_org_id())
    AND (SELECT public.is_org_admin_or_owner())
    AND EXISTS (
        SELECT 1 FROM public.widgets w
        WHERE w.id = widget_documents.widget_id
          AND w.organization_id = widget_documents.organization_id
    )
    AND EXISTS (
        SELECT 1 FROM public.documents d
        WHERE d.id = widget_documents.document_id
          AND d.organization_id = widget_documents.organization_id
    )
);

DROP POLICY IF EXISTS "Widget documents are deletable by org owners and admins" ON public.widget_documents;
CREATE POLICY "Widget documents are deletable by org owners and admins"
ON public.widget_documents FOR DELETE
TO authenticated
USING (
    organization_id = (SELECT public.get_auth_user_org_id())
    AND (SELECT public.is_org_admin_or_owner())
);

-- 8. Update match_documents RPC to support optional doc_ids array filtering
--    - doc_ids IS NULL  => search across all 'ready' documents in org_id
--    - doc_ids = '{}'   => returns 0 rows
--    - doc_ids = [...]  => search strictly within those document IDs
DROP FUNCTION IF EXISTS public.match_documents(vector, integer, uuid);
DROP FUNCTION IF EXISTS public.match_documents(vector(768), integer, uuid);

CREATE OR REPLACE FUNCTION public.match_documents (
    query_embedding vector(768),
    match_count int DEFAULT 5,
    org_id uuid DEFAULT NULL,
    doc_ids uuid[] DEFAULT NULL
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
    FROM public.document_chunks dc
    INNER JOIN public.documents d ON d.id = dc.document_id
    WHERE (org_id IS NULL OR dc.organization_id = org_id)
      AND d.status = 'ready'
      AND (doc_ids IS NULL OR dc.document_id = ANY(doc_ids))
      AND dc.embedding IS NOT NULL
    ORDER BY dc.embedding <=> query_embedding
    LIMIT match_count;
END;
$$;

-- 9. Explicit least-privilege grants
REVOKE ALL ON public.widgets FROM anon;
REVOKE ALL ON public.widget_documents FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.widgets TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.widget_documents TO authenticated;
GRANT ALL ON public.widgets, public.widget_documents TO service_role;

REVOKE ALL ON FUNCTION public.match_documents(vector(768), integer, uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.match_documents(vector(768), integer, uuid, uuid[]) TO authenticated, service_role;

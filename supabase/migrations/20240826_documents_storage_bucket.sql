-- ============================================================================
-- Migration: Create 'documents' storage bucket and org-scoped RLS policies
-- ============================================================================

-- 1. Create private 'documents' bucket (10MB limit, allowed document MIME types)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'documents',
    'documents',
    false,
    10485760,
    ARRAY[
        'application/pdf',
        'text/plain',
        'text/markdown',
        'text/x-markdown',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
)
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Storage RLS policies scoped to the user's organization folder (<org_id>/<filename>)
DROP POLICY IF EXISTS "Org members can upload documents" ON storage.objects;
CREATE POLICY "Org members can upload documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = (SELECT public.get_auth_user_org_id()::text)
);

DROP POLICY IF EXISTS "Org members can read documents" ON storage.objects;
CREATE POLICY "Org members can read documents"
ON storage.objects FOR SELECT
TO authenticated
USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = (SELECT public.get_auth_user_org_id()::text)
);

DROP POLICY IF EXISTS "Org members can delete documents" ON storage.objects;
CREATE POLICY "Org members can delete documents"
ON storage.objects FOR DELETE
TO authenticated
USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = (SELECT public.get_auth_user_org_id()::text)
);

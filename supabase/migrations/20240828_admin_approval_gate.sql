-- ============================================================================
-- Migration: Admin-Approved Onboarding Gate & Platform Admin Support
-- ============================================================================

-- 1. Add approval gate and platform admin columns to public.profiles
--    Also ensure organization_id is nullable for Pattern A invited users prior to invite acceptance.
ALTER TABLE public.profiles
    ALTER COLUMN organization_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (approval_status IN ('pending', 'approved', 'rejected')),
    ADD COLUMN IF NOT EXISTS is_platform_admin BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS signup_note TEXT,
    ADD COLUMN IF NOT EXISTS signup_notified_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Backfill existing profiles so already-registered users retain access
UPDATE public.profiles
SET
    approval_status = 'approved',
    approved_at = COALESCE(approved_at, created_at)
WHERE approval_status = 'pending';

CREATE INDEX IF NOT EXISTS idx_profiles_approval_status
    ON public.profiles(approval_status, created_at DESC);

-- 2. Security helper functions for RLS policies
CREATE OR REPLACE FUNCTION public.is_approved_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = (SELECT auth.uid())
          AND approval_status = 'approved'
    );
$$;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = (SELECT auth.uid())
          AND is_platform_admin = true
    );
$$;

-- 3. Guard sensitive approval/admin columns against client-side tampering
CREATE OR REPLACE FUNCTION public.guard_profile_approval_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
    IF (NEW.approval_status IS DISTINCT FROM OLD.approval_status)
       OR (NEW.is_platform_admin IS DISTINCT FROM OLD.is_platform_admin)
       OR (NEW.signup_notified_at IS DISTINCT FROM OLD.signup_notified_at)
       OR (NEW.approved_at IS DISTINCT FROM OLD.approved_at)
       OR (NEW.approved_by IS DISTINCT FROM OLD.approved_by)
       OR (NEW.rejected_at IS DISTINCT FROM OLD.rejected_at)
       OR (NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason)
    THEN
        IF COALESCE(current_setting('request.jwt.claim.role', true), '') = 'service_role'
           OR current_user IN ('postgres', 'supabase_admin', 'service_role')
        THEN
            RETURN NEW;
        END IF;

        RAISE EXCEPTION 'Approval and platform admin fields can only be modified by server administrators.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_guard_profile_approval_columns ON public.profiles;
CREATE TRIGGER tr_guard_profile_approval_columns
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_profile_approval_columns();

-- 4. Update handle_new_user() trigger:
--    - Fix INSERT INTO public.organizations (remove obsolete 'plan' column dropped in 20240820)
--    - Start all new standalone signups in 'pending' approval_status
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    new_organization_id UUID;
    user_name TEXT;
    pending_invite RECORD;
    base_slug TEXT;
    final_slug TEXT;
    initial_note TEXT;
BEGIN
    user_name := COALESCE(
        NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
        NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''),
        NULLIF(trim(split_part(NEW.email, '@', 1)), ''),
        'User'
    );

    initial_note := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'signup_note', '')), '');

    IF NEW.email IS NOT NULL AND NEW.email != '' THEN
        SELECT * INTO pending_invite
        FROM public.invitations
        WHERE lower(email) = lower(NEW.email)
          AND status = 'pending'
          AND expires_at > now()
        ORDER BY created_at DESC
        LIMIT 1;
    END IF;

    IF pending_invite IS NOT NULL THEN
        -- Invited user: create un-onboarded profile without org yet.
        -- Accepting the invite sets approval_status = 'approved'.
        INSERT INTO public.profiles (
            id,
            organization_id,
            email,
            full_name,
            role,
            onboarding_completed,
            approval_status,
            signup_note
        ) VALUES (
            NEW.id,
            NULL,
            COALESCE(NEW.email, ''),
            user_name,
            'member',
            false,
            'pending',
            initial_note
        )
        ON CONFLICT (id) DO UPDATE
        SET email = EXCLUDED.email,
            full_name = EXCLUDED.full_name;
    ELSE
        -- Standalone signup: create default organization (free tier via org trigger)
        -- and start user in 'pending' approval_status until admin approves.
        base_slug := lower(trim(both '-' from regexp_replace(COALESCE(NEW.email, NEW.id::text), '[^a-zA-Z0-9]+', '-', 'g')));
        IF base_slug IS NULL OR base_slug = '' THEN
            base_slug := 'user';
        END IF;
        final_slug := base_slug || '-' || substring(replace(NEW.id::text, '-', ''), 1, 8);

        INSERT INTO public.organizations (name, slug)
        VALUES (
            user_name || '''s Organization',
            final_slug
        )
        RETURNING id INTO new_organization_id;

        INSERT INTO public.profiles (
            id,
            organization_id,
            email,
            full_name,
            role,
            onboarding_completed,
            approval_status,
            signup_note
        ) VALUES (
            NEW.id,
            new_organization_id,
            COALESCE(NEW.email, ''),
            user_name,
            'owner',
            false,
            'pending',
            initial_note
        )
        ON CONFLICT (id) DO UPDATE
        SET organization_id = COALESCE(public.profiles.organization_id, EXCLUDED.organization_id),
            email = EXCLUDED.email,
            full_name = EXCLUDED.full_name;
    END IF;

    RETURN NEW;
EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'handle_new_user failed: %', SQLERRM;
    RETURN NEW;
END;
$$;

-- 5. Restrictive RLS policies: block unapproved authenticated users from
--    reading or mutating workspace resources directly via Data API.
DROP POLICY IF EXISTS "Require approved user for documents" ON public.documents;
CREATE POLICY "Require approved user for documents"
ON public.documents AS RESTRICTIVE FOR ALL
TO authenticated
USING ((SELECT public.is_approved_user()))
WITH CHECK ((SELECT public.is_approved_user()));

DROP POLICY IF EXISTS "Require approved user for document_chunks" ON public.document_chunks;
CREATE POLICY "Require approved user for document_chunks"
ON public.document_chunks AS RESTRICTIVE FOR ALL
TO authenticated
USING ((SELECT public.is_approved_user()))
WITH CHECK ((SELECT public.is_approved_user()));

DROP POLICY IF EXISTS "Require approved user for chat_sessions" ON public.chat_sessions;
CREATE POLICY "Require approved user for chat_sessions"
ON public.chat_sessions AS RESTRICTIVE FOR ALL
TO authenticated
USING ((SELECT public.is_approved_user()))
WITH CHECK ((SELECT public.is_approved_user()));

DROP POLICY IF EXISTS "Require approved user for chat_messages" ON public.chat_messages;
CREATE POLICY "Require approved user for chat_messages"
ON public.chat_messages AS RESTRICTIVE FOR ALL
TO authenticated
USING ((SELECT public.is_approved_user()))
WITH CHECK ((SELECT public.is_approved_user()));

DROP POLICY IF EXISTS "Require approved user for widgets" ON public.widgets;
CREATE POLICY "Require approved user for widgets"
ON public.widgets AS RESTRICTIVE FOR ALL
TO authenticated
USING ((SELECT public.is_approved_user()))
WITH CHECK ((SELECT public.is_approved_user()));

DROP POLICY IF EXISTS "Require approved user for widget_documents" ON public.widget_documents;
CREATE POLICY "Require approved user for widget_documents"
ON public.widget_documents AS RESTRICTIVE FOR ALL
TO authenticated
USING ((SELECT public.is_approved_user()))
WITH CHECK ((SELECT public.is_approved_user()));

DROP POLICY IF EXISTS "Require approved user for usage_records" ON public.usage_records;
CREATE POLICY "Require approved user for usage_records"
ON public.usage_records AS RESTRICTIVE FOR ALL
TO authenticated
USING ((SELECT public.is_approved_user()))
WITH CHECK ((SELECT public.is_approved_user()));

DROP POLICY IF EXISTS "Require approved user to mutate organizations" ON public.organizations;
CREATE POLICY "Require approved user to mutate organizations"
ON public.organizations AS RESTRICTIVE FOR UPDATE
TO authenticated
USING ((SELECT public.is_approved_user()))
WITH CHECK ((SELECT public.is_approved_user()));

DROP POLICY IF EXISTS "Require approved user to delete organizations" ON public.organizations;
CREATE POLICY "Require approved user to delete organizations"
ON public.organizations AS RESTRICTIVE FOR DELETE
TO authenticated
USING ((SELECT public.is_approved_user()));

DROP POLICY IF EXISTS "Require approved user for invitations management" ON public.invitations;
CREATE POLICY "Require approved user for invitations management"
ON public.invitations AS RESTRICTIVE FOR ALL
TO authenticated
USING ((SELECT public.is_approved_user()))
WITH CHECK ((SELECT public.is_approved_user()));

DROP POLICY IF EXISTS "Require approved user for documents storage" ON storage.objects;
CREATE POLICY "Require approved user for documents storage"
ON storage.objects AS RESTRICTIVE FOR ALL
TO authenticated
USING (bucket_id <> 'documents' OR (SELECT public.is_approved_user()))
WITH CHECK (bucket_id <> 'documents' OR (SELECT public.is_approved_user()));

-- 6. Lock down EXECUTE privileges on SECURITY DEFINER functions (prevent anon RPC calls)
REVOKE ALL ON FUNCTION public.is_approved_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_approved_user() TO authenticated;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

REVOKE ALL ON FUNCTION public.guard_profile_approval_columns() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- 7. Enable Realtime on public.profiles for live approval status updates
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'profiles'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
    END IF;
END $$;

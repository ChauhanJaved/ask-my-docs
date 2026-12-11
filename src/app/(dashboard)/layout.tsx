import { createServerSupabaseClient } from "@/utils/supabase/server";
import { DashboardShell } from "@/components/dashboard-shell";
import { UserRole } from "@/lib/permissions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase
        .from("profiles")
        .select("full_name, role, avatar_url, is_platform_admin")
        .eq("id", user.id)
        .maybeSingle()
    : { data: null };

  const fullName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "User";

  const avatarUrl =
    profile?.avatar_url ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    null;

  const userEmail = user?.email || undefined;

  const getInitials = (name: string) => {
    if (!name) return "U";
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "U";
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  };

  const initials = getInitials(fullName);
  const userRole = (profile?.role as UserRole) || "member";
  const roleDisplay = userRole.charAt(0).toUpperCase() + userRole.slice(1);
  const isPlatformAdmin = profile?.is_platform_admin === true;

  return (
    <DashboardShell
      fullName={fullName}
      role={userRole}
      roleDisplay={roleDisplay}
      avatarUrl={avatarUrl}
      initials={initials}
      userEmail={userEmail}
      isPlatformAdmin={isPlatformAdmin}
    >
      {children}
    </DashboardShell>
  );
}



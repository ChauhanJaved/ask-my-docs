"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type StatusFilter = "pending" | "approved" | "rejected" | "all";

interface ApprovalUserRow {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  organization_id: string | null;
  organization_name: string | null;
  onboarding_completed: boolean;
  approval_status: "pending" | "approved" | "rejected";
  is_platform_admin: boolean;
  signup_note: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  rejection_reason: string | null;
  created_at: string;
}

interface Counts {
  pending: number;
  approved: number;
  rejected: number;
  all: number;
}

export default function AdminApprovalsPage() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");
  const [searchQuery, setSearchQuery] = useState("");
  const [users, setUsers] = useState<ApprovalUserRow[]>([]);
  const [counts, setCounts] = useState<Counts>({
    pending: 0,
    approved: 0,
    rejected: 0,
    all: 0,
  });
  const [loading, setLoading] = useState(true);
  const [actionUserId, setActionUserId] = useState<string | null>(null);

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<ApprovalUserRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [sendRejectEmail, setSendRejectEmail] = useState(true);

  const loadApprovals = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams({
          status: statusFilter,
          ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
        });
        const res = await fetch(`/api/admin/approvals?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load user approvals");
        }
        setUsers(data.users || []);
        setCounts(
          data.counts || { pending: 0, approved: 0, rejected: 0, all: 0 }
        );
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to load approval requests"
        );
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, searchQuery]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadApprovals(false);
    }, 150);
    return () => clearTimeout(timer);
  }, [loadApprovals]);

  const handleApprove = async (row: ApprovalUserRow) => {
    setActionUserId(row.id);
    try {
      const res = await fetch(`/api/admin/approvals/${row.id}/approve`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Approval failed");
      }

      if (data.emailSent) {
        toast.success(`Approved ${row.email} and sent notification email.`);
      } else {
        toast.warning(
          `Approved ${row.email}, but email failed: ${data.emailError || "Check send-email Edge Function"}`
        );
      }
      await loadApprovals(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to approve user");
    } finally {
      setActionUserId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;

    const target = rejectTarget;
    setActionUserId(target.id);
    try {
      const res = await fetch(`/api/admin/approvals/${target.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: rejectReason.trim() || null,
          sendEmail: sendRejectEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Rejection failed");
      }

      if (!sendRejectEmail || data.emailSent) {
        toast.success(`Updated ${target.email} to rejected.`);
      } else {
        toast.warning(
          `Rejected ${target.email}, but email failed: ${data.emailError || "Unknown error"}`
        );
      }

      setRejectTarget(null);
      setRejectReason("");
      await loadApprovals(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reject user");
    } finally {
      setActionUserId(null);
    }
  };

  const tabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: "pending", label: "Pending", count: counts.pending },
    { key: "approved", label: "Approved", count: counts.approved },
    { key: "rejected", label: "Rejected", count: counts.rejected },
    { key: "all", label: "All Users", count: counts.all },
  ];

  const formatDate = (iso: string | null) => {
    if (!iso) return "—";
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display text-neutral-950 dark:text-white">
            User Access Approvals
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Review new signups before granting access to the Free Trial dashboard.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => loadApprovals(true)}
          disabled={loading}
          className="gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2",
                  active
                    ? "bg-brand-600 text-white shadow-xs"
                    : "text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded-full text-[10px]",
                    active
                      ? "bg-white/20 text-white"
                      : "bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, email, note..."
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
        </div>
      </div>

      {/* Users List */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-12 flex items-center justify-center gap-2 text-sm text-neutral-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading requests...</span>
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-neutral-400 mx-auto" />
            <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
              No {statusFilter === "all" ? "" : statusFilter} users found
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {statusFilter === "pending"
                ? "You're all caught up — new signups requiring approval will appear here."
                : "Try changing the filter or search query."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {users.map((row) => {
              const busy = actionUserId === row.id;

              return (
                <div
                  key={row.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-neutral-50/70 dark:hover:bg-neutral-800/30 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-neutral-950 dark:text-white">
                        {row.full_name || "Unnamed User"}
                      </span>

                      {row.approval_status === "pending" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          <Clock className="w-3 h-3" />
                          Pending
                        </span>
                      )}
                      {row.approval_status === "approved" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          Approved
                        </span>
                      )}
                      {row.approval_status === "rejected" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300">
                          <XCircle className="w-3 h-3" />
                          Rejected
                        </span>
                      )}

                      {row.is_platform_admin && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                          Platform Admin
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                      <span className="inline-flex items-center gap-1 text-neutral-700 dark:text-neutral-300">
                        <Mail className="w-3.5 h-3.5" />
                        {row.email}
                      </span>
                      {row.organization_name && (
                        <span>Workspace: {row.organization_name}</span>
                      )}
                      <span>Signed up: {formatDate(row.created_at)}</span>
                      {row.approved_at && (
                        <span>Approved: {formatDate(row.approved_at)}</span>
                      )}
                    </div>

                    {row.signup_note && (
                      <div className="mt-2 text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800/70 rounded-lg px-3 py-2">
                        <span className="font-semibold">Use case: </span>
                        {row.signup_note}
                      </div>
                    )}

                    {row.rejection_reason && row.approval_status === "rejected" && (
                      <div className="mt-2 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 rounded-lg px-3 py-2">
                        <span className="font-semibold">Rejection note: </span>
                        {row.rejection_reason}
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  {!row.is_platform_admin && (
                    <div className="flex items-center gap-2 shrink-0">
                      {row.approval_status !== "approved" && (
                        <Button
                          size="sm"
                          onClick={() => handleApprove(row)}
                          disabled={busy}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                        >
                          {busy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <UserCheck className="w-3.5 h-3.5" />
                          )}
                          <span>Approve</span>
                        </Button>
                      )}

                      {row.approval_status !== "rejected" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setRejectTarget(row);
                            setRejectReason("");
                            setSendRejectEmail(true);
                          }}
                          disabled={busy}
                          className="text-red-600 border-red-200 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40 gap-1.5"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>
                            {row.approval_status === "approved" ? "Revoke" : "Reject"}
                          </span>
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reject Confirmation Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold font-display text-neutral-950 dark:text-white">
              {rejectTarget.approval_status === "approved"
                ? "Revoke Dashboard Access"
                : "Reject Access Request"}
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              Update <strong>{rejectTarget.email}</strong> to rejected status. They will no longer be able to access the dashboard.
            </p>

            <form onSubmit={handleConfirmReject} className="space-y-4">
              <div>
                <label
                  htmlFor="reject-reason"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
                >
                  Reason / Note (Optional)
                </label>
                <textarea
                  id="reject-reason"
                  rows={3}
                  maxLength={500}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Optional explanation shown to the user..."
                  className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-500 resize-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendRejectEmail}
                  onChange={(e) => setSendRejectEmail(e.target.checked)}
                  className="rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
                />
                <span>Send polite rejection email to user</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRejectTarget(null)}
                  disabled={actionUserId === rejectTarget.id}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={actionUserId === rejectTarget.id}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  {actionUserId === rejectTarget.id ? "Updating..." : "Confirm Reject"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

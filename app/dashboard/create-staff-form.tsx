"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Loader2, UserPlus } from "lucide-react";
import { createStaffAccount, type CreateStaffState } from "@/app/actions/auth";

const INITIAL_STATE: CreateStaffState = {};

export function CreateStaffForm() {
  const [state, formAction, isPending] = useActionState(
    createStaffAccount,
    INITIAL_STATE,
  );

  return (
    <form action={formAction} className="space-y-4">
      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-pink-300 bg-pink-50 px-3.5 py-2.5 text-sm text-pink-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-pink-600" />
          <span>{state.error}</span>
        </div>
      ) : null}

      {state.success ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-zinc-900/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-pink-400" />
          <span>{state.success}</span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <label
            htmlFor="staff-full-name"
            className="block text-xs font-semibold text-zinc-700"
          >
            Full Name
          </label>
          <input
            id="staff-full-name"
            name="fullName"
            type="text"
            required
            placeholder="e.g. Maria Santos"
            disabled={isPending}
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="new-staff-email"
            className="block text-xs font-semibold text-zinc-700"
          >
            Staff Email
          </label>
          <input
            id="new-staff-email"
            name="email"
            type="email"
            required
            placeholder="maria@saveforless.store"
            disabled={isPending}
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="new-staff-password"
            className="block text-xs font-semibold text-zinc-700"
          >
            Temporary Password
          </label>
          <input
            id="new-staff-password"
            name="password"
            type="password"
            required
            minLength={8}
            placeholder="Min. 8 characters"
            disabled={isPending}
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="new-staff-role"
            className="block text-xs font-semibold text-zinc-700"
          >
            Assigned Role
          </label>
          <select
            id="new-staff-role"
            name="role"
            defaultValue="cashier"
            disabled={isPending}
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
          >
            <option value="cashier">Cashier (POS)</option>
            <option value="stock_clerk">Stock Clerk (Inventory)</option>
            <option value="manager">Store Manager</option>
            <option value="admin">Administrator</option>
          </select>
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 disabled:opacity-60"
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-pink-400" />
            Creating Account...
          </>
        ) : (
          <>
            <UserPlus className="h-4 w-4 text-pink-400" />
            Create Staff Account
          </>
        )}
      </button>
    </form>
  );
}

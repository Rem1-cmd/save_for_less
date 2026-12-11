"use client";

import { useActionState, useState } from "react";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
} from "lucide-react";
import { signInStaff, type AuthActionState } from "@/app/actions/auth";

const INITIAL_STATE: AuthActionState = {};

interface StaffLoginFormProps {
  queryError?: string;
}

const QUERY_ERROR_MESSAGES: Record<string, string> = {
  inactive:
    "Your staff account is currently deactivated. Please contact a store administrator.",
  unassigned:
    "Your account has no assigned store role. Please contact a store administrator.",
};

export function StaffLoginForm({ queryError }: StaffLoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    signInStaff,
    INITIAL_STATE,
  );
  const [showPassword, setShowPassword] = useState(false);

  const errorMessage =
    state.error ?? (queryError ? QUERY_ERROR_MESSAGES[queryError] : undefined);

  return (
    <form action={formAction} className="space-y-5">
      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-pink-200 bg-pink-50 px-3.5 py-3 text-sm text-pink-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-pink-600" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="staff-email"
          className="block text-xs font-semibold text-zinc-700"
        >
          Staff Email
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            id="staff-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="name@gmail.com"
            disabled={isPending}
            className="w-full rounded-xl border border-zinc-300 bg-white py-3 pl-10 pr-4 text-sm text-zinc-950 placeholder:text-zinc-400 transition focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20 disabled:opacity-60"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="staff-password"
          className="block text-xs font-semibold text-zinc-700"
        >
          Password
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            id="staff-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            autoComplete="current-password"
            placeholder="Enter your staff password"
            disabled={isPending}
            className="w-full rounded-xl border border-zinc-300 bg-white py-3 pl-10 pr-11 text-sm text-zinc-950 placeholder:text-zinc-400 transition focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20 disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 transition hover:text-pink-600"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-pink-400" />
            Signing in...
          </>
        ) : (
          "Sign In"
        )}
      </button>

      <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-3 text-xs leading-relaxed text-zinc-600">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-pink-500" />
          <p>
            <strong className="font-semibold text-zinc-900">
              Employee Use Only.
            </strong>{" "}
            Store administrators create all staff accounts and assign roles.
          </p>
        </div>
      </div>
    </form>
  );
}

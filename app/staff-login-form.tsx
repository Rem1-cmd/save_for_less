"use client";

import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useActionState, useState } from "react";
import { signInUser } from "./actions/auth";

export default function StaffLoginForm() {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [state, formAction, pending] = useActionState(signInUser, {
    message: "",
  });

  return (
    <form action={formAction} className="mt-8 space-y-5">
      <div>
        <label
          className="mb-2 block text-sm font-medium text-[#30483b]"
          htmlFor="email"
        >
          Staff email
        </label>
        <input
          autoComplete="username"
          className="h-12 w-full rounded-xl border border-[#dfe5dd] bg-white px-4 text-sm text-[#173c2f] outline-none transition placeholder:text-[#a0aaa2] focus:border-[#3c7655] focus:ring-4 focus:ring-[#3c7655]/10"
          id="email"
          name="email"
          placeholder="you@example.com"
          required
          type="email"
        />
      </div>

      <div>
        <label
          className="mb-2 block text-sm font-medium text-[#30483b]"
          htmlFor="password"
        >
          Password
        </label>
        <div className="relative">
          <input
            autoComplete="current-password"
            className="h-12 w-full rounded-xl border border-[#dfe5dd] bg-white px-4 pr-12 text-sm text-[#173c2f] outline-none transition placeholder:text-[#a0aaa2] focus:border-[#3c7655] focus:ring-4 focus:ring-[#3c7655]/10"
            id="password"
            name="password"
            placeholder="Enter your password"
            required
            type={isPasswordVisible ? "text" : "password"}
          />
          <button
            aria-controls="password"
            aria-label={isPasswordVisible ? "Hide password" : "Show password"}
            aria-pressed={isPasswordVisible}
            className="absolute inset-y-0 right-0 inline-flex w-12 items-center justify-center rounded-r-xl text-[#748078] transition hover:text-[#24543d] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#3c7655]"
            onClick={() => setIsPasswordVisible((visible) => !visible)}
            title={isPasswordVisible ? "Hide password" : "Show password"}
            type="button"
          >
            {isPasswordVisible ? (
              <EyeOff aria-hidden="true" className="h-5 w-5" />
            ) : (
              <Eye aria-hidden="true" className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {state.message ? (
        <p
          aria-live="polite"
          className="rounded-lg bg-[#fff1ed] px-3 py-2 text-sm text-[#a33c2c]"
          role="alert"
        >
          {state.message}
        </p>
      ) : null}

      <button
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#24543d] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1b4532] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24543d] disabled:cursor-not-allowed disabled:opacity-65"
        disabled={pending}
        type="submit"
      >
        {pending ? "Logging in..." : "Log in to your account"}
        {!pending ? <ArrowRight aria-hidden="true" className="h-4 w-4" /> : null}
      </button>
    </form>
  );
}

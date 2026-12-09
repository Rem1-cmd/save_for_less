import { Check, LockKeyhole, ShoppingBasket } from "lucide-react";
import StaffLoginForm from "./staff-login-form";

function StoreMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-[13px] bg-current ${className}`}
    >
      <ShoppingBasket aria-hidden="true" className="h-5 w-5 text-white" />
    </span>
  );
}

export default function Page() {
  return (
    <main className="grid min-h-screen bg-[#f7f8f4] text-[#173c2f] lg:grid-cols-2">
      <section className="relative hidden min-h-screen overflow-hidden bg-[#173c2f] px-12 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-36 -top-32 h-[28rem] w-[28rem] rounded-full border border-white/10"
        >
          <div className="absolute inset-10 rounded-full border border-white/10" />
          <div className="absolute inset-20 rounded-full border border-white/10" />
        </div>
        <div className="relative flex items-center gap-3">
          <StoreMark className="h-10 w-10 text-[#d9a746]" />
          <div>
            <p className="text-sm font-bold tracking-[0.16em]">SAVE FOR LESS</p>
            <p className="mt-0.5 text-[10px] font-medium tracking-[0.22em] text-white/55">
              STORE OPERATIONS
            </p>
          </div>
        </div>

        <div className="relative max-w-lg py-16">
          <p className="mb-5 text-xs font-semibold tracking-[0.2em] text-[#e4bc6c]">
            THE TEAM BEHIND EVERY GOOD DAY
          </p>
          <h1 className="text-5xl font-semibold leading-[1.12] tracking-tight xl:text-6xl">
            Your store,
            <br />
            all in one place.
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-white/70">
            A simpler way for our team to manage sales, keep shelves stocked,
            and keep the day moving.
          </p>
          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3">
            {["Point of sale", "Stock management", "Daily operations"].map(
              (label) => (
                <span
                  className="inline-flex items-center gap-2 text-sm text-white/80"
                  key={label}
                >
                  <span className="text-[#e4bc6c]">
                    <Check aria-hidden="true" className="h-4 w-4 shrink-0" />
                  </span>
                  {label}
                </span>
              ),
            )}
          </div>
        </div>

        <p className="relative text-xs text-white/45">
          A workspace for the Save for Less team.
        </p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <StoreMark className="h-10 w-10 text-[#173c2f]" />
            <div>
              <p className="text-sm font-bold tracking-[0.16em]">
                SAVE FOR LESS
              </p>
              <p className="mt-0.5 text-[10px] font-medium tracking-[0.22em] text-[#718078]">
                STAFF PORTAL
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-[#e7eae3] bg-white p-7 shadow-[0_24px_70px_-38px_rgba(23,60,47,0.28)] sm:p-10">
            <div className="mb-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#edf4ee] text-[#285b43]">
              <LockKeyhole aria-hidden="true" className="h-6 w-6" />
            </div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[#728078]">
              EMPLOYEE ACCESS
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#173c2f]">
              Welcome back
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#748078]">
              Log in with the staff credentials provided by your manager.
            </p>

            <StaffLoginForm />

            <div className="mt-7 border-t border-[#edf0eb] pt-5 text-center">
              <p className="text-xs leading-5 text-[#849087]">
                Staff accounts are issued by your store administrator.
                <br />
                Need access? Contact your manager.
              </p>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-[#8b958d]">
            Authorized staff only
          </p>
        </div>
      </section>
    </main>
  );
}

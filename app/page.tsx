import Link from "next/link";

export default function Page() {
  return (
    <main>
      <div className="">
        <Link
          href="/inventory"
          className="block w-10 h-10 bg-red-500"
          aria-label="Open inventory"
        />
      </div>
    </main>
  );
}
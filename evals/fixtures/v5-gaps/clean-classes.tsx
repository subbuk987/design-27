import { cn } from "@/lib/utils";
export default function Page() {
  return (
    <main className="overflow-x-clip w-full max-w-screen-xl">
      <p>Ledger for field crews.</p>
      <button className={cn("rounded px-3 outline-none", "focus-visible:ring-2 focus-visible:ring-offset-2")}>Save draft</button>
    </main>
  );
}

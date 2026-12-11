import { cn } from "@/lib/utils";
export default function Page() {
  return (
    <main className="overflow-x-hidden w-screen">
      <a href="https://vercel.com?utm_source=create-next-app">Deploy</a>
      <p>Get started by editing app/page.tsx</p>
      <button className={cn("rounded px-3", "focus:outline-none")}>Save draft</button>
    </main>
  );
}

import { useState } from "react";
import { Search } from "lucide-react";
import type { DashboardSettings } from "@/lib/dashboard-types";
import { normalizeUrl } from "@/lib/site-utils";

const ENDPOINTS: Record<DashboardSettings["searchEngine"], string> = {
  google: "https://www.google.com/search?q=",
  duckduckgo: "https://duckduckgo.com/?q=",
  bing: "https://www.bing.com/search?q=",
};

export function SearchBar({ engine }: { engine: DashboardSettings["searchEngine"] }) {
  const [value, setValue] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = value.trim();
    if (!q) return;
    const looksLikeUrl = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(q) && !q.includes(" ");
    window.location.href = looksLikeUrl ? normalizeUrl(q) : ENDPOINTS[engine] + encodeURIComponent(q);
  };

  return (
    <form onSubmit={submit} className="w-full max-w-xl">
      <div className="glass-surface group flex items-center gap-3 rounded-full px-5 py-3 shadow-[0_20px_50px_-28px_oklch(0.15_0.02_260/80%)] transition-all duration-300 focus-within:bg-on-media/95 focus-within:shadow-[0_24px_60px_-26px_oklch(0.15_0.02_260/85%)]">
        <Search className="size-[1.05rem] shrink-0 text-on-media transition-colors group-focus-within:text-foreground" />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Search the web"
          aria-label="Search the web"
          className="w-full bg-transparent text-[0.95em] text-on-media outline-none placeholder:text-on-media-muted group-focus-within:text-foreground group-focus-within:placeholder:text-muted-foreground"
        />
      </div>
    </form>
  );
}

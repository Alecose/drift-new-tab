import { createFileRoute } from "@tanstack/react-router";
import { DashboardApp } from "@/components/dashboard/DashboardApp";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Drift New Tab — Your Calm Personal Dashboard" },
      {
        name: "description",
        content:
          "A minimal new-tab dashboard: scenic background, favorite shortcuts, web search, and floating widgets for stocks, crypto, news, weather and notes.",
      },
      { property: "og:title", content: "Drift New Tab — Your Calm Personal Dashboard" },
      {
        property: "og:description",
        content:
          "Shortcuts, search and draggable floating widgets over a full-screen scenic background. Fully customizable, saved on your device.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardApp,
});

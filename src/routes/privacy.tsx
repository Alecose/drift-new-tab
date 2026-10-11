import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — Drift New Tab" },
      { name: "description", content: "How Drift New Tab stores your dashboard locally, uses weather and market providers, and protects your private content." },
      { property: "og:title", content: "Privacy Policy — Drift New Tab" },
      { property: "og:description", content: "Drift New Tab’s privacy policy, external services, local data controls and Chrome Web Store Limited Use disclosure." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="dark min-h-screen bg-background font-body text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-6 py-6 sm:px-8">
          <Link to="/" className="flex items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-ring">
            <img src="/icons/icon32.png" alt="" width={32} height={32} />
            <span className="text-lg font-medium">Drift <span className="text-muted-foreground">New Tab</span></span>
          </Link>
          <Link to="/" className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to Drift
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-16 pt-12 sm:px-8 sm:pt-16">
        <div className="mb-5 flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="size-4" aria-hidden="true" /> Your privacy
        </div>
        <h1 className="text-4xl font-medium leading-tight sm:text-5xl">Privacy Policy</h1>
        <p className="mt-5 text-sm text-muted-foreground">Effective date: <time dateTime="2026-10-11">October 11, 2026</time></p>
        <p className="mt-8 text-lg leading-relaxed">Drift New Tab is a personal dashboard Chrome extension. Your dashboard is stored in your browser, not in a Drift account. This policy explains what stays on your device and what is sent when you use connected services.</p>

        <div className="mt-12 space-y-10 text-base leading-7 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-medium [&_p+p]:mt-3 [&_li]:pl-1 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
          <section aria-labelledby="local-data">
            <h2 id="local-data">1. Your data stays in your browser</h2>
            <p>Dashboard layouts, widget positions and sizes, widget settings, notes, drawings, shortcuts and shortcut groups, background choices and preferences are stored locally in your browser. The extension uses Chrome’s local extension storage (chrome.storage.local), with a localStorage backup or fallback. The web dashboard uses localStorage. Weather readings may also be cached locally.</p>
            <p>Notes and dashboard content are not transmitted to Drift’s developer. Drift does not provide a cloud account or upload your saved dashboard. If you choose to export a setup, the share code is generated locally. Anyone you choose to share that code with can read the content it includes, including notes; share it only with people you trust.</p>
          </section>

          <section aria-labelledby="weather-market">
            <h2 id="weather-market">2. Weather and market-data requests</h2>
            <p>Connected widgets send only the information needed to return the data you request. In the Chrome extension, these requests go directly to the providers over HTTPS, not through Drift’s developer.</p>
            <ul>
              <li><strong>Weather — Open-Meteo:</strong> a city name you enter may be sent to geocoding-api.open-meteo.com to find its coordinates. Selected latitude, longitude and temperature unit are sent to api.open-meteo.com to return weather data. This is the location configured for your weather widget, not collection of your browsing history.</li>
              <li><strong>Stocks and ticker search — Yahoo Finance:</strong> selected stock symbols, cryptocurrency ticker pairs, or company/coin names and symbols entered into search may be sent to query1.finance.yahoo.com or query2.finance.yahoo.com to return requested prices and matching tickers.</li>
              <li><strong>Cryptocurrency fallback providers — CoinGecko, Coinbase and Binance:</strong> if a price is unavailable from an earlier provider, Drift may send the selected coin ID to api.coingecko.com, its currency pair to api.coinbase.com, or its trading pair to api.binance.com to return the requested price and price change. These are fallback requests, not transfers of your notes or dashboard.</li>
            </ul>
            <p>Like other websites you contact, these providers can receive standard connection information, such as your IP address and request headers, and handle it under their own privacy policies.</p>
          </section>

          <section aria-labelledby="external-services">
            <h2 id="external-services">3. Other external services and content</h2>
            <ul>
              <li><strong>Website icons — Google:</strong> Drift requests favicon images from www.google.com/s2/favicons using a shortcut or website’s domain. This sends that domain to Google, not your browsing history or notes.</li>
              <li><strong>Web search — Google, DuckDuckGo or Bing:</strong> submitting a search opens the selected search engine with your search text. The search engine’s privacy policy applies.</li>
              <li><strong>Background images — Lovable-hosted assets:</strong> the extension loads library images from drift-new-tab.lovable.app. This requests an image, not an upload of your dashboard. A custom image URL contacts the host you select.</li>
              <li><strong>RSS feeds:</strong> a news widget contacts the feed URL you configure to retrieve its headlines.</li>
              <li><strong>Embedded websites, pasted HTML and external links:</strong> a Website widget may contact its selected URL to check whether embedding is allowed, and load the site in a frame. Pasted HTML may load external resources it references. Opening a shortcut or external link contacts that site.</li>
            </ul>
            <p>Embedded websites, external links, feeds, search engines and image hosts are governed by their own privacy policies. They may receive connection information or set their own cookies where the browser permits. Drift’s local-storage protection does not control data you enter directly into a third-party website.</p>
          </section>

          <section aria-labelledby="no-collection">
            <h2 id="no-collection">4. What Drift does not collect or do</h2>
            <p>Drift does not collect names, email addresses, authentication details, payment information or browsing history. The extension does not scan your browsing activity. Text you voluntarily type into a note stays local, even if it contains personal information.</p>
            <p>Drift does not sell user data, use it for advertising, or allow humans to read private user content. There is no developer-accessible store of your private dashboard content. Provider requests described above are for the features you use, not advertising or profiling by Drift.</p>
          </section>

          <section aria-labelledby="delete-data">
            <h2 id="delete-data">5. Deleting your locally stored data</h2>
            <p>Use <strong>Reset Everything</strong> in Drift’s settings and confirm the prompt to remove your saved layout, widgets, notes, drawings, shortcuts, groups, background choices and preferences and restore the default dashboard. Reset affects Drift’s saved dashboard, not other websites’ data.</p>
            <p>Reset Everything does not currently clear the separate local weather-reading cache. Uninstalling the Chrome extension removes its browser-managed extension storage. For the web dashboard, clear the site’s browser data to remove localStorage and caches. Exported files or share codes you saved or sent elsewhere must be deleted separately; neither reset nor uninstall can recall copies you shared or delete data held by third-party services.</p>
          </section>

          <section aria-labelledby="limited-use">
            <h2 id="limited-use">6. Chrome Web Store Limited Use disclosure</h2>
            <p>Drift’s use of information received from Chrome APIs complies with the <a href="https://developer.chrome.com/docs/webstore/program-policies/user-data" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-muted-foreground">Chrome Web Store User Data Policy</a>, including its Limited Use requirements. Information is used only to provide or improve Drift’s user-facing features. It is not sold, used for advertising, or made available for humans to read private user content.</p>
          </section>

          <section aria-labelledby="policy-page">
            <h2 id="policy-page">7. This privacy page</h2>
            <p>This page is public and does not require login. It does not add analytics, tracking scripts or cookies. Standard hosting infrastructure may process connection information to deliver the page over HTTPS.</p>
          </section>

          <section aria-labelledby="contact">
            <h2 id="contact">8. Contact</h2>
            <p>For privacy questions, contact: <span className="break-words font-medium">[DIN SUPPORTMAIL]</span></p>
          </section>
        </div>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-3xl flex-wrap justify-between gap-3 px-6 py-6 text-sm text-muted-foreground sm:px-8">
          <span>Drift New Tab</span>
          <span>Privacy Policy · October 11, 2026</span>
        </div>
      </footer>
    </div>
  );
}
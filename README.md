# Scenic Start Page

Build a polished personal browser dashboard / new-tab-style web app inspired by the user's attached Brave screenshot in this conversation. The visual goal is extremely clean and minimal: full-screen scenic background image and lightweight floating UI. At the top-center, show a row of favorite website shortcuts with favicon-style circular icons and labels, plus an Add button. Below that, centered Google-style search bar. Add a small floating clock/date area. The key feature is customizable floating widgets with NO card backgrounds by default: users should be able to add, remove, drag and resize widgets. First widget types: Stock ticker (symbol, price, percentage change with up/down indicator), Crypto ticker, Website/embed widget where the user pastes a URL; if the URL cannot be embedded because of browser/site restrictions, show a clean shortcut/fallback instead, RSS/news feed, Clock, Weather, Notes. Widgets should have transparent/no-background text by default, with optional subtle glass background toggle. Include a simple settings/customization panel to change background image, overlay darkness, widget opacity, font scale, and layout. Persist customization in localStorage. Make the default layout visually close to the user's screenshot: large landscape nature background, centered shortcuts near top, centered search, and a few small floating market tickers near the lower-middle. Avoid generic dashboard cards, excessive borders, gradients, or a dense admin-panel look. Use tasteful typography and smooth hover/drag animations. Make it desktop-first but responsive. Use a clean component architecture so future widget types can be added easily. The app should be functional, not a static mockup.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://drift-new-tab.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/bca77db5-5b53-454f-be4e-1dbfd334b40d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

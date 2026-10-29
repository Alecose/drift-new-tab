<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the privacy policy as a public, server-rendered `/privacy` content route independent of DashboardApp, so reading it never initializes dashboard storage or widget network requests.
- Workspace launches use a pure URL planner and injected tab operations, with a dashboard-local confirmation/toast UI, so the website never opens popup floods and tests can verify failures without Chrome.
- Use the MV3 `tabs` permission only to compare current-window URL metadata locally; do not expand host permissions for HTTP network access or retain/transmit tab metadata.
- Keep workspace launch preferences in a sanitized nested settings object and preserve group flags in versioned migration/share allow-lists, so legacy configurations remain lossless.
- Serialize dashboard writes and await the latest snapshot before workspace closure, so a slow prior save cannot overwrite newer edits.

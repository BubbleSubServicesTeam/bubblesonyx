<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## ONYX additions
- Accounts are required: `/` redirects signed-out visitors to `/auth`; per-user settings (voice, edges/orb display, proactive) live in `public.profiles` because they must follow the user across devices.
- The Live voice is chosen per call via `/api/live?voice=` and validated against `LIVE_VOICES` on the server, because the voice is fixed per session and clients must not inject arbitrary values.
- Proactive talk is a client `app.nudge` after 30s of silence, rate-limited in the relay (25s gap, 8 per call) so it cannot run up voice costs.
- Hand poses (point/knuckle/fist/open) and the 67 gesture are pure rules in `src/lib/gestures.ts`; a pose acts only after `IntentTracker` sees it held steadily on a near hand, so accidental movements are ignored.
- Timer length is taken from the user's own words (`timerSecondsFromSpeech`) when present, overriding the model, because the model mis-sized timers.
- Windows keep below `TOP_SAFE` so nothing hides under the top status bar.

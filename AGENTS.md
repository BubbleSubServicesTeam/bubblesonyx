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
- No interval-based proactive nudges; relay ignores legacy app.nudge and applies quiet state to voice delivery so silence is not a trigger.
- Hand poses (point/knuckle/fist/open) and the 67 gesture are pure rules in `src/lib/gestures.ts`; a pose acts only after `IntentTracker` sees it held steadily on a near hand, so accidental movements are ignored.
- Timer length is taken from the user's own words (`timerSecondsFromSpeech`) when present, overriding the model, because the model mis-sized timers.
- Windows keep below `TOP_SAFE` so nothing hides under the top status bar.
- Voice options share one browser-safe catalog used by settings and server validation to prevent mismatched choices.
- Typed and spoken tasks share answerQuestion; authenticated typed calls return the same visible result format so tools work without microphone access.
- Timers use deadline-based wall-clock seconds and retain their component identity across answers to avoid accelerated or restarted countdowns.
- Tavily search runs server-side through its linked connector and carries verified source URLs into answer citations; no credentials enter browser code.
- Ambient sounds are generated locally with Web Audio and stopped on unmount to avoid external media dependencies or paid generation.
- Music and story playback shows official Spotify/Apple Music/TIDAL/YouTube embed players built by `mediaEmbed`, because only those hosts' embed URLs load inside the page; no direct device playback control.
- No typed input in the workspace: ONYX is voice-only by product decision.
- The voice session auto-reopens (bounded retries) when it ends without the user stopping it, so ONYX stays available continuously.
- Bubble sign-in uses Cloud's custom OIDC provider with a same-origin public `/auth` return address; configure its issuer and credentials in Cloud Auth settings rather than project secrets to keep account validation managed.

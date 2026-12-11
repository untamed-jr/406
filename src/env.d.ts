interface ImportMetaEnv {
  readonly PUBLIC_SUPABASE_URL?: string;
  readonly PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Worker bindings, read on the server through `import { env } from 'cloudflare:workers'`.
declare namespace Cloudflare {
  interface Env {
    PUBLIC_SUPABASE_URL?: string;
    PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
    /** Secret. Set with `wrangler secret put`; never in the repo or a PUBLIC_ variable. */
    SUPABASE_SECRET_KEY?: string;
    /** Where invite links point, e.g. a preview URL. Defaults to the built `site`. */
    SITE_URL?: string;
    /** The public iCalendar (.ics) address of the lodge's Google Calendar, for /calendar/. */
    CALENDAR_ICS_URL?: string;
  }
}

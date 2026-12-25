import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Both values are meant to be public. What each person can see is decided by the rules in supabase/migrations.
const URL = "https://ekbmhhjmsdfpnjtlqzyp.supabase.co";
const PUBLISHABLE_KEY = "sb_publishable_l9sdCL9BGmr47wfEqam4iQ_NG2G9eWT";

let client: SupabaseClient | undefined;
/** Made on first use in the browser, because the pages are built ahead of time without one. */
export const supabase = () => (client ??= createClient(URL, PUBLISHABLE_KEY));

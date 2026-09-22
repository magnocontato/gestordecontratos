
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://uadxwbgogghfrbzljtsq.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_hoWqIdDkTlip8q0AL7Y3Xw_tMTNa2EU';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

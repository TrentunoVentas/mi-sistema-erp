import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';// Reemplaza con tus credenciales de Project Settings -> API en Supabase

const SUPABASE_URL = 'https://qaxteqynqtudlhyxnlqf.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_PGEfzLbFs9xAr6s5qT3qQQ_mZWxTnd7';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://qmhriazoyrqvlchwwiru.supabase.co';

const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_kgIjgX8NocIwgTyvG3A0Yg_wJhsd7cR';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'ozara-express-auth-token',
  },
});

export async function getCurrentUserProfile() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();
  if (error || !data) {
    const meta = user.user_metadata || {};
    return {
      id: user.id,
      email: user.email || '',
      displayName: meta.full_name || meta.name || user.email?.split('@')[0] || 'Ozara User',
      avatarUrl: meta.avatar_url || meta.picture || '',
      phone: meta.phone || '',
    };
  }
  return data;
}

export async function upsertUserProfile(userId: string, profileData: Record<string, any>) {
  const allowed: Record<string, any> = {
    id: userId,
    updatedAt: Date.now(),
  };
  const cols = [
    'displayName',
    'phone',
    'whatsapp',
    'country',
    'district',
    'experience',
    'avatarUrl',
    'savedIds',
  ];
  for (const col of cols) {
    if (profileData[col] !== undefined) {
      allowed[col] = profileData[col];
    }
  }
  const { error } = await supabase
    .from('users')
    .upsert(allowed, { onConflict: 'id' });
  if (error) {
    console.error('Error upserting user profile:', error);
  }
}

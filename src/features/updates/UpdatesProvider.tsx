import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { supabaseConfigured } from '@/lib/supabase';
import { fetchIsEditor, fetchPosts, type SitePost } from '@/lib/siteUpdates';

type UpdatesContextType = {
  /** Posts the current visitor may see. Drafts are included only for editors. */
  posts: SitePost[];
  loading: boolean;
  /** True when the signed-in account is on the approved list in the database. */
  isEditor: boolean;
  reload: () => Promise<void>;
};

const UpdatesContext = createContext<UpdatesContextType | undefined>(undefined);

/** Loads the Updates space once for the whole site and reloads it when someone signs in or out. */
export function UpdatesProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  const [posts, setPosts] = useState<SitePost[]>([]);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [isEditor, setIsEditor] = useState(false);

  const reload = useCallback(async () => {
    if (!supabaseConfigured) return;
    try {
      setPosts(await fetchPosts());
    } catch (error) {
      // The rest of the site still works without the feed.
      console.warn('Could not load updates.', error);
    }
  }, []);

  useEffect(() => {
    // Wait for the stored session, otherwise an editor would briefly be treated as a visitor.
    if (authLoading || !supabaseConfigured) return;
    let active = true;

    (async () => {
      const [editor, loaded] = await Promise.all([
        userId ? fetchIsEditor(userId).catch(() => false) : Promise.resolve(false),
        fetchPosts().catch((error) => {
          console.warn('Could not load updates.', error);
          return null;
        }),
      ]);
      if (!active) return;
      setIsEditor(editor);
      if (loaded) setPosts(loaded);
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [authLoading, userId]);

  const value = useMemo(() => ({ posts, loading, isEditor, reload }), [posts, loading, isEditor, reload]);

  return <UpdatesContext.Provider value={value}>{children}</UpdatesContext.Provider>;
}

export function useUpdates() {
  const ctx = useContext(UpdatesContext);
  if (!ctx) throw new Error('useUpdates must be used within UpdatesProvider');
  return ctx;
}

'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Home() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const login = () =>
    supabase.auth.signInWithOAuth({
      provider: 'discord',
      options: { redirectTo: window.location.origin },
    });

  const logout = () => supabase.auth.signOut();

  if (loading) return <p>Đang tải...</p>;

  return (
    <main>
      <h1>NRP Việt Nam</h1>
      {user ? (
        <>
          <p>Xin chào, {user.user_metadata?.full_name || user.user_metadata?.name || 'người chơi'}!</p>
          <button onClick={logout}>Đăng xuất</button>
        </>
      ) : (
        <button onClick={login}>Đăng nhập bằng Discord</button>
      )}
    </main>
  );
}

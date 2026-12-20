'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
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

  if (loading) {
    return (
      <main className="container">
        <p className="lead">Đang tải...</p>
      </main>
    );
  }

  const meta = user?.user_metadata || {};
  const name = meta.full_name || meta.name || 'người chơi';

  return (
    <main className="container">
      <h1 className="title">NRP Việt Nam</h1>
      <p className="lead">
        Dẫn dắt một quốc gia qua đầu thế kỷ 20. Thế giới bắt đầu từ năm 1901.
      </p>
      {user ? (
        <div className="card">
          <p className="card-text">Xin chào, {name}.</p>
          <Link href="/profile" className="btn btn-quiet">
            Xem hồ sơ
          </Link>
        </div>
      ) : (
        <div className="card">
          <p className="card-text">Đăng nhập bằng Discord để vào chơi.</p>
          <button className="btn btn-discord" onClick={login}>
            Đăng nhập bằng Discord
          </button>
        </div>
      )}
    </main>
  );
}

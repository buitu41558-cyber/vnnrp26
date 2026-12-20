'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

export default function Profile() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
  }, []);

  if (loading) return <p>Đang tải...</p>;

  if (!user) {
    return (
      <main>
        <p>Bạn chưa đăng nhập.</p>
        <a href="/">Về trang chủ để đăng nhập</a>
      </main>
    );
  }

  const meta = user.user_metadata || {};
  const name = meta.full_name || meta.name || 'Người chơi';
  const avatar = meta.avatar_url || meta.picture;

  return (
    <main>
      <h1>Hồ sơ</h1>
      {avatar && (
        <img
          src={avatar}
          alt="Avatar"
          width={96}
          height={96}
          style={{ borderRadius: '50%' }}
        />
      )}
      <h2>{name}</h2>
      <p>Vai: (sẽ làm ở bước B)</p>
      <a href="/">Về trang chủ</a>
    </main>
  );
}

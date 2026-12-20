'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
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

  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  if (loading) {
    return (
      <main className="container">
        <p className="lead">Đang tải...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="container">
        <h1 className="title">Hồ sơ</h1>
        <p className="lead">Bạn cần đăng nhập để xem hồ sơ.</p>
        <Link href="/" className="btn btn-discord">
          Về trang chủ để đăng nhập
        </Link>
      </main>
    );
  }

  const meta = user.user_metadata || {};
  const name = meta.full_name || meta.name || 'Người chơi';
  const avatar = meta.avatar_url || meta.picture;

  return (
    <main className="container">
      <h1 className="title">Hồ sơ</h1>
      <p className="lead">Thông tin lấy từ tài khoản Discord của bạn.</p>
      <div className="card">
        <div className="profile-head">
          {avatar && <img className="avatar" src={avatar} alt="Avatar" />}
          <h2>{name}</h2>
        </div>
        <div className="row">
          <span className="row-label">Vai</span>
          <span className="badge">Chưa phân vai</span>
        </div>
      </div>
      <div className="stack">
        <button className="btn btn-danger" onClick={logout}>
          Đăng xuất
        </button>
      </div>
    </main>
  );
}

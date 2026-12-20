'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

const TYPES = [
  { value: 'registration', label: 'Đăng ký quốc gia' },
  { value: 'army', label: 'Quân đội' },
  { value: 'society', label: 'Xã hội' },
  { value: 'government', label: 'Chính quyền' },
];

const SUBTYPES = [
  { value: 'land', label: 'Lục quân' },
  { value: 'air', label: 'Không quân' },
  { value: 'navy', label: 'Hải quân' },
];

const STATUS = {
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Bị từ chối',
  revision: 'Cần sửa',
};

function typeLabel(type) {
  if (type === 'news') return 'News (báo) quốc gia';
  return TYPES.find((t) => t.value === type)?.label || type;
}

function subtypeLabel(subtype) {
  return SUBTYPES.find((s) => s.value === subtype)?.label || '';
}

export default function FeatPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState('registration');
  const [subtype, setSubtype] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState(null);
  const [feats, setFeats] = useState([]);

  const loadFeats = async () => {
    const { data, error } = await supabase
      .from('feats')
      .select('id, type, subtype, title, status, created_at')
      .order('created_at', { ascending: false });
    if (!error) setFeats(data || []);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      setLoading(false);
      if (u) loadFeats();
    });
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);
    if (type === 'army' && !subtype) {
      setMessage({ kind: 'error', text: 'Hãy chọn lục quân, không quân hoặc hải quân.' });
      return;
    }
    setSending(true);
    const { error } = await supabase.from('feats').insert({
      type,
      subtype: type === 'army' ? subtype : null,
      title: title.trim(),
      content: content.trim(),
    });
    setSending(false);
    if (error) {
      setMessage({ kind: 'error', text: 'Gửi thất bại: ' + error.message });
      return;
    }
    setTitle('');
    setContent('');
    setSubtype('');
    setMessage({ kind: 'ok', text: 'Đã gửi feat, đang chờ duyệt.' });
    loadFeats();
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
        <h1 className="title">Gửi feat</h1>
        <p className="lead">Bạn cần đăng nhập để gửi feat.</p>
        <Link href="/" className="btn btn-discord">
          Về trang chủ để đăng nhập
        </Link>
      </main>
    );
  }

  return (
    <main className="container">
      <h1 className="title">Gửi feat</h1>
      <p className="lead">Feat sẽ ở trạng thái chờ duyệt cho đến khi Feater xem xét.</p>

      <div className="card">
        {message && (
          <div className={'message ' + (message.kind === 'ok' ? 'message-ok' : 'message-error')}>
            {message.text}
          </div>
        )}
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="type">Loại feat</label>
            <select id="type" value={type} onChange={(e) => setType(e.target.value)}>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {type === 'army' && (
            <div className="field">
              <label htmlFor="subtype">Quân chủng</label>
              <select id="subtype" value={subtype} onChange={(e) => setSubtype(e.target.value)}>
                <option value="">Chọn quân chủng</option>
                {SUBTYPES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="field">
            <label htmlFor="title">Tiêu đề</label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              minLength={3}
              maxLength={150}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="content">Nội dung</label>
            <textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
            />
          </div>

          <button className="btn btn-discord" type="submit" disabled={sending}>
            {sending ? 'Đang gửi...' : 'Gửi feat'}
          </button>
        </form>
      </div>

      <h2 className="section-title">Feat của bạn</h2>
      {feats.length === 0 ? (
        <p className="lead">Bạn chưa gửi feat nào.</p>
      ) : (
        <ul className="list">
          {feats.map((f) => (
            <li key={f.id} className="list-item">
              <div>
                <div className="list-title">{f.title}</div>
                <div className="list-meta">
                  {typeLabel(f.type)}
                  {f.subtype ? ' · ' + subtypeLabel(f.subtype) : ''}
                </div>
              </div>
              <span className="badge">{STATUS[f.status] || f.status}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

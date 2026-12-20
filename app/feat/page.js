'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

const OPEN_TYPES = [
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

const MAX_BYTES = 5 * 1024 * 1024;

function typeLabel(type) {
  if (type === 'registration') return 'Đăng ký quốc gia';
  if (type === 'news') return 'News (báo) quốc gia';
  return OPEN_TYPES.find((t) => t.value === type)?.label || type;
}

function subtypeLabel(subtype) {
  return SUBTYPES.find((s) => s.value === subtype)?.label || '';
}

function fileExt(file) {
  return (file.name.split('.').pop() || 'jpg').toLowerCase();
}

export default function FeatPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [feats, setFeats] = useState([]);
  const [type, setType] = useState('army');
  const [subtype, setSubtype] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [files, setFiles] = useState([]);
  const [fileKey, setFileKey] = useState(0);
  const [flagFile, setFlagFile] = useState(null);
  const [flagKey, setFlagKey] = useState(0);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState(null);

  const loadFeats = async () => {
    const { data, error } = await supabase
      .from('feats')
      .select('id, type, subtype, title, status, flag_url, image_urls, created_at')
      .order('created_at', { ascending: false });
    if (!error) setFeats(data || []);
    setLoaded(true);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      setLoading(false);
      if (u) loadFeats();
    });
  }, []);

  const registration = feats.find((f) => f.type === 'registration' && f.status !== 'rejected');
  const mode = !registration ? 'register' : registration.status === 'approved' ? 'open' : 'locked';
  const effectiveType = mode === 'register' ? 'registration' : type;

  const fail = (text) => setMessage({ kind: 'error', text });

  const onFilesChange = (e) => {
    const chosen = Array.from(e.target.files || []);
    if (chosen.length > 5) {
      fail('Tối đa 5 ảnh cho mỗi feat.');
      setFiles([]);
      setFileKey((k) => k + 1);
      return;
    }
    if (chosen.some((f) => f.size > MAX_BYTES)) {
      fail('Mỗi ảnh tối đa 5 MB.');
      setFiles([]);
      setFileKey((k) => k + 1);
      return;
    }
    setMessage(null);
    setFiles(chosen);
  };

  const onFlagChange = (e) => {
    const chosen = (e.target.files || [])[0] || null;
    if (chosen && chosen.size > MAX_BYTES) {
      fail('Ảnh cờ tối đa 5 MB.');
      setFlagFile(null);
      setFlagKey((k) => k + 1);
      return;
    }
    setMessage(null);
    setFlagFile(chosen);
  };

  const uploadImage = async (file, prefix) => {
    const path = user.id + '/' + prefix + crypto.randomUUID() + '.' + fileExt(file);
    const { error } = await supabase.storage
      .from('feat-images')
      .upload(path, file, { contentType: file.type });
    if (error) return { error };
    return { url: supabase.storage.from('feat-images').getPublicUrl(path).data.publicUrl };
  };

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);

    if (effectiveType === 'army' && !subtype) {
      fail('Hãy chọn lục quân, không quân hoặc hải quân.');
      return;
    }
    if (effectiveType === 'registration' && !flagFile) {
      fail('Đăng ký quốc gia bắt buộc phải có ảnh cờ.');
      return;
    }

    setSending(true);

    let flagUrl = null;
    if (effectiveType === 'registration') {
      const res = await uploadImage(flagFile, 'flag-');
      if (res.error) {
        setSending(false);
        fail('Tải ảnh cờ thất bại: ' + res.error.message);
        return;
      }
      flagUrl = res.url;
    }

    const imageUrls = [];
    for (const file of files) {
      const res = await uploadImage(file, '');
      if (res.error) {
        setSending(false);
        fail('Tải ảnh thất bại: ' + res.error.message);
        return;
      }
      imageUrls.push(res.url);
    }

    const { error } = await supabase.from('feats').insert({
      type: effectiveType,
      subtype: effectiveType === 'army' ? subtype : null,
      title: title.trim(),
      content: content.trim(),
      flag_url: flagUrl,
      image_urls: imageUrls,
    });
    setSending(false);

    if (error) {
      if (error.code === '23505') {
        fail('Bạn đã có một đăng ký quốc gia rồi.');
      } else {
        fail('Gửi thất bại: ' + error.message);
      }
      return;
    }

    setTitle('');
    setContent('');
    setSubtype('');
    setFiles([]);
    setFileKey((k) => k + 1);
    setFlagFile(null);
    setFlagKey((k) => k + 1);
    setMessage({ kind: 'ok', text: 'Đã gửi, đang chờ duyệt.' });
    loadFeats();
  };

  if (loading || (user && !loaded)) {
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

  const isRegister = mode === 'register';

  return (
    <main className="container">
      <h1 className="title">{isRegister ? 'Đăng ký quốc gia' : 'Gửi feat'}</h1>
      <p className="lead">
        {isRegister && 'Mỗi người chỉ đăng ký một quốc gia. Khi đăng ký được duyệt, bạn mới gửi được các feat khác.'}
        {mode === 'locked' && 'Các feat khác sẽ mở khóa khi đăng ký quốc gia của bạn được duyệt.'}
        {mode === 'open' && 'Feat sẽ ở trạng thái chờ duyệt cho đến khi Feater xem xét.'}
      </p>

      {mode === 'locked' && (
        <div className="card">
          <p className="card-text">
            Đăng ký quốc gia &quot;{registration.title}&quot;:{' '}
            <strong>{STATUS[registration.status]}</strong>.
          </p>
          <p className="list-meta">
            {registration.status === 'revision'
              ? 'Feater yêu cầu sửa đăng ký. Tính năng sửa sẽ có ở bước sau.'
              : 'Hãy đợi Feater xem xét.'}
          </p>
        </div>
      )}

      {mode !== 'locked' && (
        <div className="card">
          {message && (
            <div className={'message ' + (message.kind === 'ok' ? 'message-ok' : 'message-error')}>
              {message.text}
            </div>
          )}
          <form onSubmit={submit}>
            {mode === 'open' && (
              <div className="field">
                <label htmlFor="type">Loại feat</label>
                <select id="type" value={type} onChange={(e) => setType(e.target.value)}>
                  {OPEN_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {effectiveType === 'army' && (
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
              <label htmlFor="title">{isRegister ? 'Tên quốc gia' : 'Tiêu đề'}</label>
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

            {isRegister && (
              <div className="field">
                <label htmlFor="flag">Cờ quốc gia (bắt buộc, tối đa 5 MB)</label>
                <input
                  key={flagKey}
                  id="flag"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={onFlagChange}
                  required
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="content">{isRegister ? 'Lore và thông tin quốc gia' : 'Nội dung'}</label>
              <textarea
                id="content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="images">Ảnh đính kèm (tối đa 5 ảnh, mỗi ảnh 5 MB)</label>
              <input
                key={fileKey}
                id="images"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={onFilesChange}
              />
            </div>

            <button className="btn btn-discord" type="submit" disabled={sending}>
              {sending ? 'Đang gửi...' : isRegister ? 'Gửi đăng ký' : 'Gửi feat'}
            </button>
          </form>
        </div>
      )}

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
                {(f.flag_url || (f.image_urls && f.image_urls.length > 0)) && (
                  <div className="thumbs">
                    {f.flag_url && <img src={f.flag_url} alt="Cờ" className="thumb" />}
                    {(f.image_urls || []).map((u) => (
                      <img key={u} src={u} alt="" className="thumb" />
                    ))}
                  </div>
                )}
              </div>
              <span className="badge">{STATUS[f.status] || f.status}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

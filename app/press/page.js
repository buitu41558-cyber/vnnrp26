'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

const TOPICS = [
  { value: 'war', label: 'Chiến tranh' },
  { value: 'economy', label: 'Kinh tế' },
  { value: 'politics', label: 'Chính trị' },
  { value: 'life', label: 'Đời sống' },
];

const MAX_BYTES = 5 * 1024 * 1024;

function topicLabel(value) {
  return TOPICS.find((t) => t.value === value)?.label || value;
}

export default function PressPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [channels, setChannels] = useState([]);
  const [posts, setPosts] = useState([]);
  const [hasCountry, setHasCountry] = useState(false);
  const [message, setMessage] = useState(null);

  const [chName, setChName] = useState('');
  const [chTopic, setChTopic] = useState('war');
  const [chSending, setChSending] = useState(false);

  const [postChannel, setPostChannel] = useState('');
  const [pTitle, setPTitle] = useState('');
  const [pContent, setPContent] = useState('');
  const [pFiles, setPFiles] = useState([]);
  const [fileKey, setFileKey] = useState(0);
  const [pSending, setPSending] = useState(false);

  const loadAll = async () => {
    const [ch, po, reg] = await Promise.all([
      supabase
        .from('press_channels')
        .select('id, owner_id, name, country_name, topic, created_at')
        .order('created_at', { ascending: true }),
      supabase
        .from('press_posts')
        .select('id, title, content, image_urls, created_at, press_channels(name, country_name, topic)')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('feats')
        .select('id')
        .eq('type', 'registration')
        .eq('status', 'approved')
        .limit(1),
    ]);
    setChannels(ch.data || []);
    setPosts(po.data || []);
    setHasCountry((reg.data || []).length > 0);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      setLoading(false);
      if (u) loadAll();
    });
  }, []);

  const fail = (text) => setMessage({ kind: 'error', text });

  const createChannel = async (e) => {
    e.preventDefault();
    setMessage(null);
    setChSending(true);
    const { error } = await supabase
      .from('press_channels')
      .insert({ name: chName.trim(), topic: chTopic });
    setChSending(false);
    if (error) {
      fail('Lập kênh thất bại: ' + error.message);
      return;
    }
    setChName('');
    setMessage({ kind: 'ok', text: 'Đã lập kênh báo chí.' });
    loadAll();
  };

  const onFilesChange = (e) => {
    const chosen = Array.from(e.target.files || []);
    if (chosen.length > 5) {
      fail('Tối đa 5 ảnh cho mỗi bài.');
      setPFiles([]);
      setFileKey((k) => k + 1);
      return;
    }
    if (chosen.some((f) => f.size > MAX_BYTES)) {
      fail('Mỗi ảnh tối đa 5 MB.');
      setPFiles([]);
      setFileKey((k) => k + 1);
      return;
    }
    setMessage(null);
    setPFiles(chosen);
  };

  const myChannels = user ? channels.filter((c) => c.owner_id === user.id) : [];
  const channelId = postChannel || (myChannels[0] ? myChannels[0].id : '');

  const createPost = async (e) => {
    e.preventDefault();
    setMessage(null);
    if (!channelId) {
      fail('Hãy chọn kênh để đăng.');
      return;
    }
    setPSending(true);
    const imageUrls = [];
    for (const file of pFiles) {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const path = user.id + '/' + crypto.randomUUID() + '.' + ext;
      const { error: upErr } = await supabase.storage
        .from('feat-images')
        .upload(path, file, { contentType: file.type });
      if (upErr) {
        setPSending(false);
        fail('Tải ảnh thất bại: ' + upErr.message);
        return;
      }
      imageUrls.push(supabase.storage.from('feat-images').getPublicUrl(path).data.publicUrl);
    }
    const { error } = await supabase.from('press_posts').insert({
      channel_id: channelId,
      title: pTitle.trim(),
      content: pContent.trim(),
      image_urls: imageUrls,
    });
    setPSending(false);
    if (error) {
      fail('Đăng bài thất bại: ' + error.message);
      return;
    }
    setPTitle('');
    setPContent('');
    setPFiles([]);
    setFileKey((k) => k + 1);
    setMessage({ kind: 'ok', text: 'Đã đăng bài.' });
    loadAll();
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
        <h1 className="title">Báo chí</h1>
        <p className="lead">Bạn cần đăng nhập để xem và đăng báo.</p>
        <Link href="/" className="btn btn-discord">
          Về trang chủ để đăng nhập
        </Link>
      </main>
    );
  }

  return (
    <main className="container">
      <h1 className="title">Báo chí</h1>
      <p className="lead">Mỗi quốc gia được lập tối đa 4 kênh báo chí.</p>

      {message && (
        <div className={'message ' + (message.kind === 'ok' ? 'message-ok' : 'message-error')}>
          {message.text}
        </div>
      )}

      <h2 className="section-title">Bài mới nhất</h2>
      {posts.length === 0 ? (
        <p className="lead">Chưa có bài báo nào.</p>
      ) : (
        <div>
          {posts.map((p) => (
            <article key={p.id} className="post">
              <div className="list-title">{p.title}</div>
              <div className="list-meta">
                {p.press_channels?.name}
                {p.press_channels?.country_name ? ' · ' + p.press_channels.country_name : ''}
                {p.press_channels?.topic ? ' · ' + topicLabel(p.press_channels.topic) : ''}
              </div>
              <p className="post-body">{p.content}</p>
              {p.image_urls && p.image_urls.length > 0 && (
                <div className="thumbs">
                  {p.image_urls.map((u) => (
                    <img key={u} src={u} alt="" className="thumb" />
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <h2 className="section-title">Các kênh báo chí</h2>
      {channels.length === 0 ? (
        <p className="lead">Chưa có kênh báo chí nào.</p>
      ) : (
        <ul className="list">
          {channels.map((c) => (
            <li key={c.id} className="list-item">
              <div>
                <div className="list-title">{c.name}</div>
                <div className="list-meta">{c.country_name}</div>
              </div>
              <span className="badge">{topicLabel(c.topic)}</span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="section-title">Kênh của bạn</h2>
      {!hasCountry && (
        <div className="card">
          <p className="card-text">
            Bạn cần có đăng ký quốc gia được duyệt mới lập được kênh báo chí.
          </p>
          <Link href="/feat" className="btn btn-quiet">
            Đến trang Feat
          </Link>
        </div>
      )}

      {hasCountry && myChannels.length < 4 && (
        <div className="card">
          <p className="card-text">Lập kênh mới ({myChannels.length}/4)</p>
          <form onSubmit={createChannel}>
            <div className="field">
              <label htmlFor="chName">Tên kênh</label>
              <input
                id="chName"
                type="text"
                value={chName}
                onChange={(e) => setChName(e.target.value)}
                minLength={3}
                maxLength={60}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="chTopic">Chủ đề</label>
              <select id="chTopic" value={chTopic} onChange={(e) => setChTopic(e.target.value)}>
                {TOPICS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <button className="btn btn-discord" type="submit" disabled={chSending}>
              {chSending ? 'Đang lập...' : 'Lập kênh'}
            </button>
          </form>
        </div>
      )}

      {hasCountry && myChannels.length >= 4 && (
        <p className="lead">Quốc gia của bạn đã lập đủ 4 kênh.</p>
      )}

      {myChannels.length > 0 && (
        <>
          <h2 className="section-title">Đăng bài</h2>
          <div className="card">
            <form onSubmit={createPost}>
              <div className="field">
                <label htmlFor="postChannel">Kênh</label>
                <select
                  id="postChannel"
                  value={channelId}
                  onChange={(e) => setPostChannel(e.target.value)}
                >
                  {myChannels.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({topicLabel(c.topic)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="pTitle">Tiêu đề</label>
                <input
                  id="pTitle"
                  type="text"
                  value={pTitle}
                  onChange={(e) => setPTitle(e.target.value)}
                  minLength={3}
                  maxLength={150}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="pContent">Nội dung</label>
                <textarea
                  id="pContent"
                  value={pContent}
                  onChange={(e) => setPContent(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="pImages">Ảnh đính kèm (tối đa 5 ảnh, mỗi ảnh 5 MB)</label>
                <input
                  key={fileKey}
                  id="pImages"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  onChange={onFilesChange}
                />
              </div>
              <button className="btn btn-discord" type="submit" disabled={pSending}>
                {pSending ? 'Đang đăng...' : 'Đăng bài'}
              </button>
            </form>
          </div>
        </>
      )}
    </main>
  );
}

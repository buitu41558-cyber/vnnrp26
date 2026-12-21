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
const DEFAULT_TITLE = 'Tổng thống';
const MAX_POP = 15000000; // người
const MAX_GDP = 35000000000;
const MAX_PERCAP = 2334; // GDP bình quân tối đa (35 tỷ / 15 triệu, làm tròn lên)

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

function perCapita(pop, gdp) {
  if (!(pop > 0) || !(gdp > 0)) return null;
  return gdp / pop;
}

function fmt(n, digits = 0) {
  return Number(n).toLocaleString('vi-VN', { maximumFractionDigits: digits });
}

export default function FeatPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [feats, setFeats] = useState([]);
  const [editing, setEditing] = useState(null);
  const [type, setType] = useState('army');
  const [subtype, setSubtype] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [regime, setRegime] = useState('');
  const [ideology, setIdeology] = useState('');
  const [leaderName, setLeaderName] = useState('');
  const [leaderTitle, setLeaderTitle] = useState('');
  const [popInput, setPopInput] = useState('');
  const [gdpInput, setGdpInput] = useState('');
  const [files, setFiles] = useState([]);
  const [fileKey, setFileKey] = useState(0);
  const [flagFile, setFlagFile] = useState(null);
  const [flagKey, setFlagKey] = useState(0);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState(null);

  const loadFeats = async () => {
    const { data, error } = await supabase
      .from('feats')
      .select(
        'id, type, subtype, title, content, status, flag_url, image_urls, population, gdp, regime, ideology, leader_name, leader_title, created_at'
      )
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
  const effectiveType = editing ? editing.type : mode === 'register' ? 'registration' : type;
  const isRegisterForm = effectiveType === 'registration';
  const showForm = Boolean(editing) || mode !== 'locked';

  const popN = Number(popInput || 0);
  const gdpN = Number(gdpInput || 0);
  const pc = perCapita(popN, gdpN);
  const pcTooHigh = pc !== null && pc > MAX_PERCAP;

  const fail = (text) => setMessage({ kind: 'error', text });

  const onNumberChange = (setter, max) => (e) => {
    const digits = e.target.value.replace(/\D/g, '');
    if (digits === '') {
      setter('');
      return;
    }
    const n = Number(digits);
    setter(n > max ? '0' : String(n));
  };

  const shown = (v) => (v === '' ? '' : Number(v).toLocaleString('vi-VN'));

  const accountName = () => {
    const meta = (user && user.user_metadata) || {};
    return meta.full_name || meta.name || 'Người chơi';
  };

  const resetForm = () => {
    setSubtype('');
    setTitle('');
    setContent('');
    setRegime('');
    setIdeology('');
    setLeaderName('');
    setLeaderTitle('');
    setPopInput('');
    setGdpInput('');
    setFiles([]);
    setFileKey((k) => k + 1);
    setFlagFile(null);
    setFlagKey((k) => k + 1);
  };

  const startEdit = (f) => {
    resetForm();
    setEditing(f);
    setType(f.type);
    setSubtype(f.subtype || '');
    setTitle(f.title || '');
    setContent(f.content || '');
    setRegime(f.regime || '');
    setIdeology(f.ideology || '');
    setLeaderName(f.leader_name || '');
    setLeaderTitle(f.leader_title || '');
    setPopInput(f.population ? String(f.population) : '');
    setGdpInput(f.gdp != null ? String(f.gdp) : '');
    setMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditing(null);
    resetForm();
    setMessage(null);
  };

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

    if (isRegisterForm) {
      if (!regime.trim() || !ideology.trim()) {
        fail('Bắt buộc ghi chế độ và hệ tư tưởng.');
        return;
      }
      if (!(popN > 0 && popN <= MAX_POP)) {
        fail('Bắt buộc ghi dân số (lớn hơn 0, tối đa ' + fmt(MAX_POP) + ' người).');
        return;
      }
      if (!(gdpN > 0 && gdpN <= MAX_GDP)) {
        fail('Bắt buộc ghi GDP (lớn hơn 0, tối đa ' + fmt(MAX_GDP) + ').');
        return;
      }
      if (pcTooHigh) {
        fail('GDP bình quân vượt mức tối đa (khoảng ' + fmt(MAX_PERCAP - 1) + '). Hãy giảm GDP hoặc tăng dân số.');
        return;
      }
      if (!editing && !flagFile) {
        fail('Đăng ký quốc gia bắt buộc phải có ảnh cờ.');
        return;
      }
    }

    setSending(true);

    let flagUrl = null;
    if (isRegisterForm && flagFile) {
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

    const numbers = isRegisterForm
      ? {
          population: popN,
          gdp: gdpN,
          regime: regime.trim(),
          ideology: ideology.trim(),
          leader_name: leaderName.trim() || accountName(),
          leader_title: leaderTitle.trim() || DEFAULT_TITLE,
        }
      : {};

    if (editing) {
      const payload = {
        subtype: effectiveType === 'army' ? subtype : null,
        title: title.trim(),
        content: content.trim(),
        status: 'pending',
        ...numbers,
      };
      if (flagUrl) payload.flag_url = flagUrl;
      if (files.length > 0) payload.image_urls = imageUrls;

      const { data, error } = await supabase
        .from('feats')
        .update(payload)
        .eq('id', editing.id)
        .select('id');
      setSending(false);
      if (error) {
        fail('Lưu chỉnh sửa thất bại: ' + error.message);
        return;
      }
      if (!data || data.length === 0) {
        fail('Không chỉnh sửa được feat này (có thể đã được duyệt hoặc bị từ chối).');
        return;
      }
      setEditing(null);
      resetForm();
      setMessage({ kind: 'ok', text: 'Đã lưu chỉnh sửa, feat quay lại trạng thái chờ duyệt.' });
      loadFeats();
      return;
    }

    const { error } = await supabase.from('feats').insert({
      type: effectiveType,
      subtype: effectiveType === 'army' ? subtype : null,
      title: title.trim(),
      content: content.trim(),
      flag_url: flagUrl,
      image_urls: imageUrls,
      ...numbers,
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

    resetForm();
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

  const heading = editing ? 'Chỉnh sửa feat' : isRegisterForm ? 'Đăng ký quốc gia' : 'Gửi feat';

  return (
    <main className="container">
      <h1 className="title">{heading}</h1>
      <p className="lead">
        {editing && 'Sau khi lưu, feat quay lại trạng thái chờ duyệt.'}
        {!editing && mode === 'register' && 'Mỗi người chỉ đăng ký một quốc gia. Khi đăng ký được duyệt, bạn mới gửi được các feat khác.'}
        {!editing && mode === 'locked' && 'Các feat khác sẽ mở khóa khi đăng ký quốc gia của bạn được duyệt.'}
        {!editing && mode === 'open' && 'Feat sẽ ở trạng thái chờ duyệt cho đến khi Feater xem xét.'}
      </p>

      {mode === 'locked' && !editing && (
        <div className="card">
          <p className="card-text">
            Đăng ký quốc gia &quot;{registration.title}&quot;:{' '}
            <strong>{STATUS[registration.status]}</strong>.
          </p>
          <p className="list-meta">
            Bạn có thể bấm Chỉnh sửa ở danh sách bên dưới trong lúc chờ duyệt.
          </p>
        </div>
      )}

      {showForm && (
        <div className="card">
          {message && (
            <div className={'message ' + (message.kind === 'ok' ? 'message-ok' : 'message-error')}>
              {message.text}
            </div>
          )}
          <form onSubmit={submit}>
            {mode === 'open' && !editing && (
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
              <label htmlFor="title">{isRegisterForm ? 'Tên quốc gia' : 'Tiêu đề'}</label>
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

            {isRegisterForm && (
              <div className="field">
                <label htmlFor="flag">
                  {editing ? 'Đổi cờ quốc gia (không chọn thì giữ cờ cũ)' : 'Cờ quốc gia (bắt buộc, tối đa 5 MB)'}
                </label>
                <input
                  key={flagKey}
                  id="flag"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={onFlagChange}
                  required={!editing}
                />
              </div>
            )}

            {isRegisterForm && (
              <>
                <div className="field">
                  <label htmlFor="regime">Chế độ - bắt buộc</label>
                  <input
                    id="regime"
                    type="text"
                    value={regime}
                    onChange={(e) => setRegime(e.target.value)}
                    maxLength={100}
                    placeholder="Ví dụ: quân chủ lập hiến"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="ideology">Hệ tư tưởng - bắt buộc</label>
                  <input
                    id="ideology"
                    type="text"
                    value={ideology}
                    onChange={(e) => setIdeology(e.target.value)}
                    maxLength={100}
                    placeholder="Ví dụ: dân tộc chủ nghĩa"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="leaderName">Lãnh đạo (không bắt buộc, bỏ trống sẽ lấy tên tài khoản của bạn)</label>
                  <input
                    id="leaderName"
                    type="text"
                    value={leaderName}
                    onChange={(e) => setLeaderName(e.target.value)}
                    maxLength={100}
                    placeholder={accountName()}
                  />
                </div>
                <div className="field">
                  <label htmlFor="leaderTitle">Chức vị (không bắt buộc, bỏ trống sẽ là {DEFAULT_TITLE})</label>
                  <input
                    id="leaderTitle"
                    type="text"
                    value={leaderTitle}
                    onChange={(e) => setLeaderTitle(e.target.value)}
                    maxLength={100}
                    placeholder={DEFAULT_TITLE}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pop">Dân số (người, tối đa {fmt(MAX_POP)}) - bắt buộc</label>
                  <input
                    id="pop"
                    type="text"
                    inputMode="numeric"
                    placeholder="Ví dụ: 12.000.000"
                    value={shown(popInput)}
                    onChange={onNumberChange(setPopInput, MAX_POP)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="gdp">GDP (tối đa {fmt(MAX_GDP)}) - bắt buộc</label>
                  <input
                    id="gdp"
                    type="text"
                    inputMode="numeric"
                    placeholder="Ví dụ: 30.000.000.000"
                    value={shown(gdpInput)}
                    onChange={onNumberChange(setGdpInput, MAX_GDP)}
                    required
                  />
                </div>
                <div className="field">
                  <label>GDP bình quân đầu người (tự tính, không chỉnh được)</label>
                  <div className={'readout' + (pcTooHigh ? ' readout-warn' : '')}>
                    {pc === null ? '—' : fmt(pc)}
                  </div>
                  {pcTooHigh && (
                    <span className="list-meta">
                      Vượt mức tối đa (khoảng {fmt(MAX_PERCAP - 1)}). Hãy giảm GDP hoặc tăng dân số.
                    </span>
                  )}
                </div>
              </>
            )}

            <div className="field">
              <label htmlFor="content">{isRegisterForm ? 'Lore và thông tin quốc gia' : 'Nội dung'}</label>
              <textarea
                id="content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="images">
                {editing
                  ? 'Đổi ảnh đính kèm (tối đa 5 ảnh, không chọn thì giữ ảnh cũ)'
                  : 'Ảnh đính kèm (tối đa 5 ảnh, mỗi ảnh 5 MB)'}
              </label>
              <input
                key={fileKey}
                id="images"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={onFilesChange}
              />
            </div>

            <div className="stack">
              <button className="btn btn-discord" type="submit" disabled={sending || (isRegisterForm && !(popN > 0 && gdpN > 0))}>
                {sending
                  ? 'Đang gửi...'
                  : editing
                  ? 'Lưu chỉnh sửa'
                  : isRegisterForm
                  ? 'Gửi đăng ký'
                  : 'Gửi feat'}
              </button>
              {editing && (
                <button className="btn btn-quiet" type="button" onClick={cancelEdit}>
                  Hủy chỉnh sửa
                </button>
              )}
            </div>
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
                {f.type === 'registration' && f.population && f.gdp != null && (
                  <div className="list-meta">
                    Dân số {fmt(f.population)} · GDP {fmt(f.gdp)} · Bình quân{' '}
                    {fmt(perCapita(f.population, f.gdp))}
                  </div>
                )}
                {f.type === 'registration' && (f.regime || f.ideology) && (
                  <div className="list-meta">
                    {f.regime ? 'Chế độ: ' + f.regime : ''}
                    {f.regime && f.ideology ? ' · ' : ''}
                    {f.ideology ? 'Hệ tư tưởng: ' + f.ideology : ''}
                  </div>
                )}
                {f.type === 'registration' && f.leader_name && (
                  <div className="list-meta">
                    Lãnh đạo: {f.leader_name}
                    {f.leader_title ? ' (' + f.leader_title + ')' : ''}
                  </div>
                )}
                {(f.flag_url || (f.image_urls && f.image_urls.length > 0)) && (
                  <div className="thumbs">
                   
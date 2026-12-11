import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  UploadCloud,
  Calendar,
  Clock,
  Film,
  Copy,
  Image as ImageIcon,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import { PlatformMultiSelect } from '../../components/common/PlatformIcons';
import { resolveMediaInfo } from '../../utils/mediaResolver';

export default function QuickUploadPage() {
  const { brandSlug } = useParams();
  const navigate = useNavigate();
  const {
    brands,
    activeBrandId,
    setActiveBrandId,
    createContentItem,
    scheduleItem,
    fetchBrands,
    hasFetchedBrands,
  } = usePlannerStore();

  const ownedBrands = brands.filter((b) => b.isOwner !== false);

  const matchedBrand =
    (brandSlug &&
      ownedBrands.find(
        (b) =>
          b.slug === brandSlug ||
          b.handle?.replace(/^@/, '') === brandSlug ||
          String(b.id) === brandSlug
      )) ||
    ownedBrands.find((b) => String(b.id) === String(activeBrandId)) ||
    ownedBrands[0] ||
    null;

  const [selectedBrandId, setSelectedBrandId] = useState(matchedBrand?.id || '');
  const [title, setTitle] = useState('');
  const [contentType, setContentType] = useState('reel');
  const [platforms, setPlatforms] = useState(['instagram']);
  const [scheduledDate, setScheduledDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [publishTime, setPublishTime] = useState('12:00');
  const [mediaUrl, setMediaUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!hasFetchedBrands && brands.length === 0 && fetchBrands) {
      fetchBrands();
    }
  }, [hasFetchedBrands, brands.length, fetchBrands]);

  useEffect(() => {
    if (matchedBrand?.id && !selectedBrandId) {
      setSelectedBrandId(matchedBrand.id);
    }
  }, [matchedBrand?.id, selectedBrandId]);

  const activeBrand = ownedBrands.find((b) => String(b.id) === String(selectedBrandId)) || matchedBrand;
  const mediaPreview = mediaUrl.trim() ? resolveMediaInfo(mediaUrl.trim(), contentType) : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeBrand) {
      toast.error('Please onboard a brand first.');
      navigate('/brand-onboard');
      return;
    }
    if (!title.trim()) {
      toast.error('Post title is required.');
      return;
    }
    if (!scheduledDate) {
      toast.error('Scheduled date is compulsory.');
      return;
    }

    setIsSubmitting(true);
    try {
      setActiveBrandId(activeBrand.id);
      const parsedHashtags = hashtags
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean);

      const mediaList = mediaUrl.trim()
        ? [
            {
              url: mediaUrl.trim(),
              type: contentType === 'reel' ? 'video' : 'image',
              isCover: true,
            },
          ]
        : [];

      const created = await createContentItem({
        brandId: activeBrand.id,
        title: title.trim(),
        contentType,
        platforms,
        suggestedDate: scheduledDate,
        status: 'assigned',
        caption: caption.trim(),
        hashtags: parsedHashtags,
        media: mediaList,
      });

      if (created) {
        await scheduleItem(created.id || created._id, scheduledDate, publishTime || '12:00');
      }

      toast.success(`Uploaded & scheduled to ${activeBrand.name}!`);
      const targetSlug = activeBrand.slug || activeBrand.handle?.replace(/^@/, '') || activeBrand.id;
      navigate(`/${targetSlug}/content-planner`);
    } catch (err) {
      toast.error(err.message || 'Failed to upload post.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (hasFetchedBrands && ownedBrands.length === 0) {
    return (
      <div style={{ flex: 1, padding: '40px 24px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            maxWidth: 460,
            width: '100%',
            background: '#FFFFFF',
            borderRadius: 16,
            padding: 32,
            border: '1px solid rgba(20, 33, 61, 0.14)',
            textAlign: 'center',
          }}
        >
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#000000', marginBottom: 8 }}>
            No Owned Brands Found
          </h2>
          <p style={{ fontSize: '0.9rem', color: '#14213D', marginBottom: 20 }}>
            Create a brand workspace first before uploading content.
          </p>
          <button
            type="button"
            onClick={() => navigate('/brand-onboard')}
            style={{
              minHeight: 44,
              padding: '10px 20px',
              borderRadius: 10,
              background: '#FCA311',
              color: '#14213D',
              fontWeight: 700,
              fontSize: '0.9rem',
            }}
          >
            Onboard a Brand
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '24px 20px 48px' }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, gap: 12 }}>
          <button
            type="button"
            onClick={() =>
              activeBrand
                ? navigate(`/${activeBrand.slug || activeBrand.id}/content-planner`)
                : navigate('/dashboard')
            }
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 10,
              background: '#FFFFFF',
              border: '1px solid rgba(20, 33, 61, 0.2)',
              color: '#14213D',
              fontWeight: 600,
              fontSize: '0.84rem',
            }}
          >
            <ArrowLeft size={15} /> Back to Planner
          </button>

          <span
            style={{
              fontSize: '0.76rem',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: 999,
              background: '#14213D',
              color: '#FCA311',
            }}
          >
            One-Click Quick Upload
          </span>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{
            background: '#FFFFFF',
            borderRadius: 18,
            border: '1px solid rgba(20, 33, 61, 0.14)',
            boxShadow: '0 12px 28px -4px rgba(20, 33, 61, 0.12)',
            padding: '28px',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 14, borderBottom: '1px solid rgba(20, 33, 61, 0.1)' }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: '#FCA311',
                color: '#14213D',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <UploadCloud size={22} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#000000' }}>Upload Content Post</h1>
              <p style={{ fontSize: '0.84rem', color: '#14213D' }}>
                Select platforms, pick a date, paste your Google Drive link, and schedule in one step.
              </p>
            </div>
          </div>

          {/* Brand & Format */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#14213D' }}>Brand Workspace *</label>
              <select
                value={selectedBrandId}
                onChange={(e) => setSelectedBrandId(e.target.value)}
                required
                style={{
                  minHeight: 44,
                  padding: '0 12px',
                  borderRadius: 10,
                  border: '1px solid rgba(20, 33, 61, 0.25)',
                  background: '#FFFFFF',
                  color: '#000000',
                  fontWeight: 600,
                }}
              >
                {ownedBrands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.handle})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#14213D' }}>Content Format *</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                {[
                  { id: 'reel', label: 'Reel', Icon: Film },
                  { id: 'carousel', label: 'Carousel', Icon: Copy },
                  { id: 'single', label: 'Image', Icon: ImageIcon },
                ].map(({ id, label, Icon }) => {
                  const active = contentType === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setContentType(id)}
                      style={{
                        minHeight: 44,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        borderRadius: 10,
                        border: active ? '1.5px solid #14213D' : '1px solid rgba(20, 33, 61, 0.2)',
                        background: active ? '#14213D' : '#FFFFFF',
                        color: active ? '#FFFFFF' : '#14213D',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                      }}
                    >
                      <Icon size={14} /> {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Platform Multi-Selector */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#14213D' }}>
              Target Platforms (Multi-Select) *
            </label>
            <PlatformMultiSelect value={platforms} onChange={setPlatforms} />
          </div>

          {/* Title */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#14213D' }}>Post Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Product Launch Teaser Reel"
              style={{
                minHeight: 44,
                padding: '10px 14px',
                borderRadius: 10,
                border: '1px solid rgba(20, 33, 61, 0.25)',
                fontSize: '0.92rem',
                color: '#000000',
              }}
            />
          </div>

          {/* Compulsory Scheduled Date & Publish Time */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#14213D', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={14} /> Scheduled Date *
              </label>
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                style={{
                  minHeight: 44,
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: '1px solid rgba(20, 33, 61, 0.25)',
                  fontSize: '0.9rem',
                  color: '#000000',
                }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#14213D', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={14} /> Publish Time
              </label>
              <input
                type="time"
                value={publishTime}
                onChange={(e) => setPublishTime(e.target.value)}
                style={{
                  minHeight: 44,
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: '1px solid rgba(20, 33, 61, 0.25)',
                  fontSize: '0.9rem',
                  color: '#000000',
                }}
              />
            </div>
          </div>

          {/* Google Drive Link + Preview */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#14213D' }}>
              Google Drive Media Link
            </label>
            <input
              type="url"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="https://drive.google.com/file/d/.../view"
              style={{
                minHeight: 44,
                padding: '10px 14px',
                borderRadius: 10,
                border: '1px solid rgba(20, 33, 61, 0.25)',
                fontSize: '0.9rem',
                color: '#000000',
              }}
            />
            {mediaPreview?.thumbnailUrl && (
              <div
                style={{
                  marginTop: 8,
                  padding: 10,
                  borderRadius: 10,
                  background: '#F5F5F5',
                  border: '1px solid rgba(20, 33, 61, 0.14)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <img
                  src={mediaPreview.thumbnailUrl}
                  alt="Drive preview"
                  referrerPolicy="no-referrer"
                  style={{ width: 64, height: 64, borderRadius: 8, objectFit: 'cover' }}
                />
                <div style={{ flex: 1, fontSize: '0.8rem', color: '#14213D' }}>
                  <div style={{ fontWeight: 700 }}>Media link detected</div>
                  <a
                    href={mediaUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: '#14213D', display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'underline' }}
                  >
                    Open in Drive <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Caption & Hashtags */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#14213D' }}>Caption</label>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write your caption..."
              style={{
                padding: '10px 14px',
                borderRadius: 10,
                border: '1px solid rgba(20, 33, 61, 0.25)',
                fontSize: '0.9rem',
                color: '#000000',
                resize: 'vertical',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#14213D' }}>
              Hashtags (comma separated)
            </label>
            <input
              type="text"
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              placeholder="marketing, launch, content"
              style={{
                minHeight: 44,
                padding: '10px 14px',
                borderRadius: 10,
                border: '1px solid rgba(20, 33, 61, 0.25)',
                fontSize: '0.9rem',
                color: '#000000',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              minHeight: 48,
              borderRadius: 12,
              background: '#FCA311',
              color: '#14213D',
              fontWeight: 800,
              fontSize: '0.96rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              marginTop: 6,
            }}
          >
            <CheckCircle2 size={18} />
            <span>{isSubmitting ? 'Uploading & Scheduling...' : 'Upload & Schedule Post'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

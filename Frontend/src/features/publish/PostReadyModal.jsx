import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  X,
  Copy,
  Check,
  Download,
  ExternalLink,
  Share2,
  CheckCircle2,
  Send,
} from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import { PlatformGlyph, PLATFORMS } from '../../components/common/PlatformIcons';
import { resolveMediaInfo, getDownloadUrl } from '../../utils/mediaResolver';
import styles from './PostReadyModal.module.css';

const PLATFORM_SPECS = {
  instagram: {
    name: 'Instagram',
    actionLabel: 'Copy & Open Instagram',
    tip: 'Your caption + hashtags are copied automatically. Paste into Instagram after selecting your downloaded media.',
    getLaunchUrl: () => 'https://www.instagram.com/',
  },
  youtube: {
    name: 'YouTube',
    actionLabel: 'Copy & Open YouTube Studio',
    tip: 'Use the Title, Description, and Comma-separated Tags below when uploading your Short or Video in YouTube Studio.',
    getLaunchUrl: () => 'https://studio.youtube.com/',
  },
  facebook: {
    name: 'Facebook',
    actionLabel: 'Copy & Open Facebook',
    tip: 'Your post copy + hashtags are copied automatically. Paste into Facebook Create Post and attach your media.',
    getLaunchUrl: () => 'https://www.facebook.com/',
  },
  linkedin: {
    name: 'LinkedIn',
    actionLabel: 'Open Pre-filled LinkedIn Post',
    tip: 'LinkedIn supports direct text prefill! Clicking launch opens LinkedIn with your post text already filled in.',
    getLaunchUrl: (fullText) =>
      `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(fullText)}`,
  },
};

export function PostReadyView({ contentId, onClose, standalone = false }) {
  const navigate = useNavigate();
  const {
    contentItems,
    assignments,
    brands,
    updateContentItem,
  } = usePlannerStore();

  const item = contentItems.find((i) => String(i.id || i._id) === String(contentId));
  const assignment = assignments.find((a) => String(a.contentItemId) === String(contentId));
  const brand = brands.find((b) => String(b.id || b._id) === String(item?.brandId));

  const itemPlatforms =
    Array.isArray(item?.platforms) && item.platforms.length > 0
      ? item.platforms
      : [item?.platform || 'instagram'];

  const [selectedPlatform, setSelectedPlatform] = useState(itemPlatforms[0] || 'instagram');
  const [copiedKey, setCopiedKey] = useState('');
  const [isMarkingPublished, setIsMarkingPublished] = useState(false);

  if (!item) {
    return (
      <div className={standalone ? styles.standalonePage : styles.overlay}>
        <div className={`${styles.card} ${standalone ? styles.standaloneCard : ''}`}>
          <div className={styles.header}>
            <h2 className={styles.title}>Post Ready Handoff</h2>
            {onClose && (
              <button type="button" className={styles.closeBtn} onClick={onClose}>
                <X size={18} />
              </button>
            )}
          </div>
          <div className={styles.body}>
            <p className={styles.previewText}>Post not found or still loading.</p>
            {standalone && (
              <button type="button" className={styles.publishedBtn} onClick={() => navigate('/dashboard')}>
                Back to Dashboard
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const tagsList = (Array.isArray(item.hashtags) ? item.hashtags : String(item.hashtags || '').split(/\s+/))
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.startsWith('#') ? t : `#${t}`));
  const tagsString = tagsList.join(' ');
  const ytTagsString = tagsList.map((t) => t.replace(/^#/, '')).join(', ');

  const fullCaption = [item.caption || '', tagsString].filter(Boolean).join('\n\n');
  const mediaList = item.media?.length ? item.media : item.mediaUrl ? [{ url: item.mediaUrl }] : [];
  const rawUrl = mediaList[0]?.url || item.coverImage || item.mediaUrl || '';
  const mediaInfo = resolveMediaInfo(rawUrl, item.contentType);
  const downloadUrl = rawUrl ? getDownloadUrl(rawUrl) : '';

  const spec = PLATFORM_SPECS[selectedPlatform] || PLATFORM_SPECS.instagram;

  const copyField = async (key, text, label) => {
    try {
      await navigator.clipboard.writeText(text || '');
      setCopiedKey(key);
      toast.success(`${label} copied!`);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      toast.error('Clipboard permission denied.');
    }
  };

  const handleLaunchPlatform = async () => {
    try {
      await navigator.clipboard.writeText(fullCaption || item.title || '');
      toast.success(`Copied ready post for ${spec.name}! Opening ${spec.name}...`);
    } catch {
      toast(`Opening ${spec.name}...`);
    }
    const launchUrl = spec.getLaunchUrl(fullCaption || item.title || '');
    window.open(launchUrl, '_blank', 'noopener,noreferrer');
  };

  const handleNativeShare = async () => {
    if (!navigator.share) {
      toast.error('Native app share is only supported on mobile or compatible browsers.');
      return;
    }
    try {
      await navigator.share({
        title: item.title,
        text: fullCaption,
        url: rawUrl || undefined,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const handleMarkPublished = async () => {
    setIsMarkingPublished(true);
    try {
      await updateContentItem(item.id || item._id, { status: 'published' });
      toast.success('Marked as Published!');
      if (onClose) onClose();
    } catch {
      toast.error('Failed to update status.');
    } finally {
      setIsMarkingPublished(false);
    }
  };

  return (
    <div className={standalone ? styles.standalonePage : styles.overlay} onClick={!standalone ? onClose : undefined}>
      <div
        className={`${styles.card} ${standalone ? styles.standaloneCard : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <div className={styles.headerTitleGroup}>
            <span className={styles.badge}>Post Ready</span>
            <h2 className={styles.title}>{item.title}</h2>
          </div>
          {onClose ? (
            <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          ) : (
            <button type="button" className={styles.closeBtn} onClick={() => navigate(-1)} aria-label="Back">
              <X size={18} />
            </button>
          )}
        </div>

        <div className={styles.platformTabs}>
          {PLATFORMS.map((p) => {
            const isSelected = selectedPlatform === p.id;
            const isTargeted = itemPlatforms.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                className={`${styles.platformTab} ${isSelected ? styles.activeTab : ''}`}
                onClick={() => setSelectedPlatform(p.id)}
              >
                <PlatformGlyph platform={p.id} size={16} />
                <span>{p.label}{isTargeted ? ' •' : ''}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.body}>
          <div className={styles.tipBanner}>
            <strong>{spec.name} Ready Mode:</strong> {spec.tip}
            {brand?.name && ` (${brand.name}${assignment?.scheduledDate ? ` • ${assignment.scheduledDate}` : ''})`}
          </div>

          {selectedPlatform === 'youtube' && (
            <div className={styles.fieldCard}>
              <div className={styles.fieldTop}>
                <span className={styles.fieldLabel}>YouTube Title</span>
                <button
                  type="button"
                  className={styles.copyBtn}
                  onClick={() => copyField('ytTitle', item.title, 'Title')}
                >
                  {copiedKey === 'ytTitle' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'ytTitle' ? 'Copied' : 'Copy Title'}</span>
                </button>
              </div>
              <p className={styles.previewText}>{item.title}</p>
            </div>
          )}

          <div className={styles.fieldCard}>
            <div className={styles.fieldTop}>
              <span className={styles.fieldLabel}>
                {selectedPlatform === 'youtube' ? 'Description + Hashtags' : 'Caption + Hashtags'}
              </span>
              <button
                type="button"
                className={styles.copyBtn}
                onClick={() => copyField('caption', fullCaption, 'Caption & Hashtags')}
              >
                {copiedKey === 'caption' ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedKey === 'caption' ? 'Copied' : 'Copy Ready Text'}</span>
              </button>
            </div>
            <p className={styles.previewText}>{fullCaption || 'No caption added yet.'}</p>
          </div>

          {selectedPlatform === 'youtube' && ytTagsString && (
            <div className={styles.fieldCard}>
              <div className={styles.fieldTop}>
                <span className={styles.fieldLabel}>YouTube Studio Tags (Comma-separated)</span>
                <button
                  type="button"
                  className={styles.copyBtn}
                  onClick={() => copyField('ytTags', ytTagsString, 'YouTube Tags')}
                >
                  {copiedKey === 'ytTags' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'ytTags' ? 'Copied' : 'Copy Tags'}</span>
                </button>
              </div>
              <p className={styles.previewText}>{ytTagsString}</p>
            </div>
          )}

          {rawUrl && (
            <div className={styles.fieldCard}>
              <div className={styles.mediaRow}>
                <div className={styles.mediaMeta}>
                  {mediaInfo.thumbnailUrl && (
                    <img src={mediaInfo.thumbnailUrl} alt={item.title} className={styles.mediaThumb} />
                  )}
                  <div>
                    <div className={styles.fieldLabel}>Media Deliverable ({item.contentType?.toUpperCase()})</div>
                    <div style={{ fontSize: '0.78rem', color: '#4B5563', marginTop: 4 }}>
                      Download file or open Drive link before uploading to {spec.name}.
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <a
                    href={downloadUrl || rawUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.secondaryBtn}
                    style={{ textDecoration: 'none' }}
                  >
                    <Download size={14} />
                    <span>Download Media</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className={styles.actionsBar}>
          <div className={styles.primaryGroup}>
            <button type="button" className={styles.launchBtn} onClick={handleLaunchPlatform}>
              <Send size={15} />
              <span>{spec.actionLabel}</span>
              <ExternalLink size={14} />
            </button>

            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
              <button type="button" className={styles.secondaryBtn} onClick={handleNativeShare}>
                <Share2 size={14} />
                <span>Share to App</span>
              </button>
            )}
          </div>

          <button
            type="button"
            className={styles.publishedBtn}
            onClick={handleMarkPublished}
            disabled={isMarkingPublished || item.status === 'published'}
          >
            <CheckCircle2 size={15} />
            <span>
              {item.status === 'published'
                ? 'Published'
                : isMarkingPublished
                ? 'Updating...'
                : 'Mark as Published'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PostReadyModal() {
  const { postReadyItemId, closePostReady } = usePlannerStore();
  if (!postReadyItemId) return null;
  return <PostReadyView contentId={postReadyItemId} onClose={closePostReady} />;
}

export function PostReadyRoutePage() {
  const { contentId } = useParams();
  return <PostReadyView contentId={contentId} standalone />;
}

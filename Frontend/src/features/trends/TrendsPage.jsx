import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  TrendingUp,
  Sparkles,
  RefreshCw,
  Copy,
  Plus,
  ExternalLink,
  Hash,
} from 'lucide-react';
import { api } from '../../services/api';
import { usePlannerStore } from '../../store/usePlannerStore';
import { PlatformMultiSelect } from '../../components/common/PlatformIcons';
import { SkeletonBlock } from '../../components/common/Skeletons';
import styles from './TrendsPage.module.css';

const REGIONS = [
  { code: 'IN', label: 'India (IN)' },
  { code: 'US', label: 'United States (US)' },
  { code: 'GB', label: 'United Kingdom (GB)' },
  { code: 'AE', label: 'UAE (AE)' },
  { code: 'AU', label: 'Australia (AU)' },
];

const AI_MODELS = [
  { id: 'delta', label: 'Delta (Auto)' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'grok', label: 'Grok' },
  { id: 'qwen', label: 'Qwen' },
];

export default function TrendsPage() {
  const navigate = useNavigate();
  const {
    brands,
    activeBrandId,
    getActiveBrand,
    openEditorWithDraft,
    fetchBrands,
    hasFetchedBrands,
  } = usePlannerStore();

  const activeBrand = getActiveBrand();

  const [geo, setGeo] = useState('IN');
  const [liveTrends, setLiveTrends] = useState([]);
  const [isLoadingLive, setIsLoadingLive] = useState(true);
  const [liveUpdatedAt, setLiveUpdatedAt] = useState('');

  const [topic, setTopic] = useState('');
  const [selectedModel, setSelectedModel] = useState('delta');
  const [platforms, setPlatforms] = useState(['instagram']);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  useEffect(() => {
    if (!hasFetchedBrands && brands.length === 0 && fetchBrands) {
      fetchBrands();
    }
  }, [hasFetchedBrands, brands.length, fetchBrands]);

  const loadLiveTrends = async (region = geo) => {
    setIsLoadingLive(true);
    try {
      const res = await api.trends.getLive({ geo: region });
      setLiveTrends(res.data?.data || []);
      setLiveUpdatedAt(res.data?.updatedAt || '');
    } catch {
      toast.error('Could not load live Google Trends right now.');
    } finally {
      setIsLoadingLive(false);
    }
  };

  useEffect(() => {
    loadLiveTrends(geo);
  }, [geo]);

  const handleGenerateAi = async (customTopic = null) => {
    setIsGeneratingAi(true);
    try {
      const res = await api.trends.generateSuggestions({
        brandId: activeBrand?.id || activeBrand?._id || activeBrandId,
        brandName: activeBrand?.name || 'My Brand',
        brandTagline: activeBrand?.tagline || '',
        brandBio: activeBrand?.bio || '',
        topic: typeof customTopic === 'string' ? customTopic : topic,
        platforms,
        model: selectedModel,
      });
      setAiResult(res.data);
      if (res.data?.warning) {
        toast(res.data.warning);
      } else {
        toast.success(`Generated fresh ideas using ${res.data?.modelUsed || selectedModel}!`);
      }
    } catch {
      toast.error('Failed to generate suggestions.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  useEffect(() => {
    if (activeBrand?.id || brands.length > 0) {
      handleGenerateAi('');
    }
  }, [activeBrand?.id]);

  const copyTag = async (tagText, label = 'Hashtag') => {
    try {
      await navigator.clipboard.writeText(tagText);
      toast.success(`${label} copied!`);
    } catch {
      toast.error('Clipboard access denied.');
    }
  };

  const handleUseInPost = (draft) => {
    if (!activeBrand) {
      toast.error('Please onboard a brand first.');
      navigate('/brand-onboard');
      return;
    }
    openEditorWithDraft({
      title: draft.title || '',
      contentType: draft.contentType || 'reel',
      platforms: Array.isArray(draft.platforms) && draft.platforms.length ? draft.platforms : platforms,
      caption: draft.caption || draft.hook || '',
      hashtags: Array.isArray(draft.hashtags) ? draft.hashtags.join(' ') : draft.hashtags || '',
    });
    const slug = activeBrand.slug || activeBrand.handle?.replace(/^@/, '') || activeBrand.id;
    navigate(`/${slug}/content-planner`);
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <div className={styles.badge}>
            <TrendingUp size={13} />
            <span>Trends & AI Studio</span>
          </div>
          <h1 className={styles.title}>Latest Trends, Hashtags & Content Ideas</h1>
          <p className={styles.subtitle}>
            Real-time Google Trends paired with Hugging Face AI suggestions
            {activeBrand?.name ? ` for ${activeBrand.name}` : ''}.
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className={styles.controlsCard}>
        <div className={styles.field}>
          <label className={styles.label}>Topic / Niche Focus</label>
          <input
            type="text"
            className={styles.input}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={activeBrand?.tagline || 'e.g. AI tools, skincare, fitness reels...'}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>Trends Region</label>
          <select className={styles.select} value={geo} onChange={(e) => setGeo(e.target.value)}>
            {REGIONS.map((r) => (
              <option key={r.code} value={r.code}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>AI Model</label>
          <select
            className={styles.select}
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
          >
            {AI_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>Target Platforms</label>
          <PlatformMultiSelect value={platforms} onChange={setPlatforms} />
        </div>

        <button
          type="button"
          className={styles.generateBtn}
          onClick={() => handleGenerateAi()}
          disabled={isGeneratingAi}
        >
          <Sparkles size={16} />
          <span>{isGeneratingAi ? 'Generating...' : 'Generate Ideas'}</span>
        </button>
      </div>

      {/* Split Results Grid */}
      <div className={styles.sectionGrid}>
        {/* Option A: Live Trends RSS */}
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <TrendingUp size={18} color="#FCA311" />
              <span>Live Trends ({geo})</span>
            </h2>
            <button
              type="button"
              className={styles.refreshBtn}
              onClick={() => loadLiveTrends(geo)}
              disabled={isLoadingLive}
            >
              <RefreshCw size={13} className={isLoadingLive ? 'spin' : ''} />
              <span>{isLoadingLive ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>

          {liveUpdatedAt && (
            <span style={{ fontSize: '0.74rem', color: '#6B7280' }}>
              Updated: {new Date(liveUpdatedAt).toLocaleTimeString()}
            </span>
          )}

          {isLoadingLive ? (
            <div className={styles.trendList}>
              {[0, 1, 2, 3].map((idx) => (
                <SkeletonBlock key={idx} height={116} radius={12} />
              ))}
            </div>
          ) : liveTrends.length === 0 ? (
            <p style={{ fontSize: '0.85rem', color: '#6B7280' }}>
              No live trends available for this region right now.
            </p>
          ) : (
            <div className={styles.trendList}>
              {liveTrends.map((trend) => (
                <div key={trend.id} className={styles.trendCard}>
                  <div className={styles.trendTop}>
                    <h3 className={styles.trendTitle}>{trend.title}</h3>
                    <span className={styles.trafficPill}>{trend.traffic}</span>
                  </div>

                  {trend.newsTitle && (
                    <a
                      href={trend.newsUrl || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.newsLink}
                    >
                      <span>{trend.newsTitle}</span>
                      <ExternalLink size={12} />
                    </a>
                  )}

                  <div className={styles.tagsRow}>
                    {trend.hashtags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        className={styles.tagChip}
                        onClick={() => copyTag(tag)}
                        title="Click to copy hashtag"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>

                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      className={styles.refreshBtn}
                      onClick={() => {
                        setTopic(trend.title);
                        handleGenerateAi(trend.title);
                      }}
                    >
                      <Sparkles size={12} />
                      <span>AI Ideas for This</span>
                    </button>

                    <button
                      type="button"
                      className={styles.useBtn}
                      onClick={() =>
                        handleUseInPost({
                          title: trend.title,
                          contentType: trend.suggestedFormat || 'reel',
                          caption: trend.hook,
                          hashtags: trend.hashtags,
                        })
                      }
                    >
                      <Plus size={13} />
                      <span>Use in Post</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Option B: AI Ideas & Hashtag Vault */}
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <Sparkles size={18} color="#FCA311" />
              <span>AI Suggestions & Hashtag Vault</span>
            </h2>
            {aiResult?.modelUsed && (
              <span className={styles.trafficPill}>
                {aiResult.source === 'ai' ? `AI: ${aiResult.modelUsed}` : 'Smart Templates'}
              </span>
            )}
          </div>

          {isGeneratingAi ? (
            <div className={styles.trendList}>
              {[0, 1, 2].map((idx) => (
                <SkeletonBlock key={idx} height={140} radius={12} />
              ))}
            </div>
          ) : (
            <>
              {/* Hashtag Vault */}
              {aiResult?.trendingHashtags && (
                <div className={styles.vaultGroup}>
                  <div className={styles.vaultHeader}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Hash size={13} />
                      <span>Recommended Hashtag Sets</span>
                    </span>
                    <button
                      type="button"
                      className={styles.refreshBtn}
                      onClick={() => {
                        const all = [
                          ...(aiResult.trendingHashtags.broad || []),
                          ...(aiResult.trendingHashtags.niche || []),
                          ...(aiResult.trendingHashtags.community || []),
                        ].join(' ');
                        copyTag(all, 'All hashtags');
                      }}
                    >
                      <Copy size={12} />
                      <span>Copy All</span>
                    </button>
                  </div>
                  <div className={styles.tagsRow}>
                    {[
                      ...(aiResult.trendingHashtags.broad || []),
                      ...(aiResult.trendingHashtags.niche || []),
                      ...(aiResult.trendingHashtags.community || []),
                    ].map((tag, idx) => (
                      <button
                        key={`${tag}-${idx}`}
                        type="button"
                        className={styles.tagChip}
                        onClick={() => copyTag(tag)}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Post Ideas */}
              <div className={styles.trendList}>
                {(aiResult?.ideas || []).map((idea, idx) => (
                  <div key={idx} className={styles.trendCard}>
                    <div className={styles.trendTop}>
                      <h3 className={styles.trendTitle}>{idea.title}</h3>
                      <span className={styles.trafficPill}>
                        {(idea.contentType || 'reel').toUpperCase()}
                      </span>
                    </div>

                    {idea.hook && <p className={styles.ideaHook}>Hook: "{idea.hook}"</p>}
                    {idea.caption && <p className={styles.ideaCaption}>{idea.caption}</p>}

                    {Array.isArray(idea.hashtags) && idea.hashtags.length > 0 && (
                      <div className={styles.tagsRow}>
                        {idea.hashtags.map((tag, tIdx) => (
                          <button
                            key={`${tag}-${tIdx}`}
                            type="button"
                            className={styles.tagChip}
                            onClick={() => copyTag(tag)}
                          >
                            {tag}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className={styles.cardActions}>
                      <button
                        type="button"
                        className={styles.refreshBtn}
                        onClick={() =>
                          copyTag(
                            `${idea.caption || ''}\n\n${(idea.hashtags || []).join(' ')}`,
                            'Caption & hashtags'
                          )
                        }
                      >
                        <Copy size={12} />
                        <span>Copy Post</span>
                      </button>

                      <button
                        type="button"
                        className={styles.useBtn}
                        onClick={() => handleUseInPost(idea)}
                      >
                        <Plus size={13} />
                        <span>Use in Post</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

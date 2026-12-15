import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { Brand } from '../models/Brand.js';

const router = express.Router();

// Simple in-memory cache for live trends RSS (10 minutes per geo)
const liveTrendsCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

function decodeXmlEntities(str = '') {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function extractTag(xmlBlock, tagName) {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = xmlBlock.match(new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`, 'i'));
  return match ? decodeXmlEntities(match[1]) : '';
}

function toHashtag(phrase) {
  const cleaned = String(phrase || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');
  return cleaned ? `#${cleaned}` : '';
}

function buildTrendHashtags(title, geo) {
  const tags = new Set();
  const mainTag = toHashtag(title);
  if (mainTag) tags.add(mainTag);
  const words = String(title || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 3);
  if (words[0]) tags.add(`#${words[0].toLowerCase()}`);
  tags.add('#TrendingNow');
  if (geo && geo !== 'GLOBAL') tags.add(`#Trending${geo}`);
  tags.add('#ViralContent');
  return Array.from(tags).slice(0, 5);
}

async function fetchGoogleTrendsRss(geo = 'IN') {
  const normalizedGeo = /^[A-Z]{2}$/.test(String(geo).toUpperCase())
    ? String(geo).toUpperCase()
    : 'US';
  const rssUrl = `https://trends.google.com/trending/rss?geo=${normalizedGeo}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(rssUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; DeltaContentManager/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });
    if (!response.ok) {
      throw new Error(`Google Trends RSS responded with ${response.status}`);
    }
    const xml = await response.text();
    const itemMatches = xml.match(/<item>([\s\S]*?)<\/item>/gi) || [];

    return itemMatches.slice(0, 15).map((block, idx) => {
      const title = extractTag(block, 'title');
      const traffic = extractTag(block, 'ht:approx_traffic') || 'Trending';
      const pubDate = extractTag(block, 'pubDate');
      const newsTitle = extractTag(block, 'ht:news_item_title');
      const newsUrl = extractTag(block, 'ht:news_item_url');
      const picture = extractTag(block, 'ht:picture');

      return {
        id: `trend-${normalizedGeo}-${idx}`,
        title,
        traffic,
        pubDate,
        newsTitle,
        newsUrl,
        picture,
        hashtags: buildTrendHashtags(title, normalizedGeo),
        suggestedFormat: idx % 3 === 0 ? 'reel' : idx % 3 === 1 ? 'carousel' : 'single',
        hook: `Here is what everyone is searching about ${title} today — and what it means for you:`,
      };
    });
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * GET /api/trends/live?geo=IN
 * Fetches real-time trending topics and derived hashtags from Google Trends RSS.
 */
router.get('/live', authenticate, async (req, res) => {
  const geo = String(req.query.geo || 'IN').toUpperCase();
  const cacheKey = geo === 'GLOBAL' ? 'US' : geo;
  const cached = liveTrendsCache.get(cacheKey);

  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return res.json({
      success: true,
      cached: true,
      geo: cacheKey,
      updatedAt: new Date(cached.fetchedAt).toISOString(),
      data: cached.items,
    });
  }

  try {
    const items = await fetchGoogleTrendsRss(cacheKey);
    liveTrendsCache.set(cacheKey, { items, fetchedAt: Date.now() });
    return res.json({
      success: true,
      cached: false,
      geo: cacheKey,
      updatedAt: new Date().toISOString(),
      data: items,
    });
  } catch (err) {
    if (cached) {
      return res.json({
        success: true,
        cached: true,
        stale: true,
        geo: cacheKey,
        updatedAt: new Date(cached.fetchedAt).toISOString(),
        data: cached.items,
      });
    }
    return res.status(502).json({
      success: false,
      message: err.message || 'Unable to fetch live trends right now.',
      data: [],
    });
  }
});

function buildFallbackSuggestions({ brandName, topic, platforms = ['instagram'] }) {
  const focus = topic || brandName || 'your brand';
  const cleanTag = toHashtag(focus) || '#BrandGrowth';
  const targetPlatforms = Array.isArray(platforms) && platforms.length > 0 ? platforms : ['instagram'];

  return {
    ideas: [
      {
        title: `3 Mistakes People Make With ${focus}`,
        hook: `Stop scrolling if you are still making this mistake with ${focus}...`,
        contentType: 'reel',
        platforms: targetPlatforms,
        caption: `Most creators overcomplicate ${focus}. Here is the simple 3-step framework we use every week to get consistent results.\n\nSave this post so you can apply it on your next upload!`,
        hashtags: [cleanTag, '#ContentStrategy', '#SocialMediaTips', '#ReelsGrowth', '#CreatorTips'],
        whyItWorks: 'Contrarian problem-solution hooks drive high saves and watch-time.',
      },
      {
        title: `${focus}: Step-by-Step Breakdown`,
        hook: `Save this checklist before your next ${focus} launch.`,
        contentType: 'carousel',
        platforms: targetPlatforms,
        caption: `Swipe through the exact workflow we follow for ${focus}:\n1. Hook in the first 2 seconds\n2. Deliver one clear takeaway\n3. End with a save-worthy CTA`,
        hashtags: [cleanTag, '#CarouselPost', '#MarketingTips', '#DigitalStrategy', '#GrowthHacks'],
        whyItWorks: 'Educational carousels encourage swipes and bookmarks across Instagram and LinkedIn.',
      },
      {
        title: `Behind the Scenes of ${focus}`,
        hook: `What building ${focus} actually looks like behind the camera.`,
        contentType: 'single',
        platforms: targetPlatforms,
        caption: `Real progress beats polished perfection. Here is a quick look at what we are shipping this week for ${focus}.`,
        hashtags: [cleanTag, '#BehindTheScenes', '#BuildInPublic', '#BrandStory', '#DailyProgress'],
        whyItWorks: 'Authentic founder/brand updates build trust and comments.',
      },
    ],
    trendingHashtags: {
      broad: ['#TrendingNow', '#SocialMediaMarketing', '#ContentCreator', '#DigitalMarketing', '#ViralReels'],
      niche: [cleanTag, '#ContentCalendar', '#BrandBuilding', '#CreatorEconomy', '#GrowthMarketing'],
      community: ['#SmallBusinessGrowth', '#CreativeStudio', '#BuildInPublic', '#MarketingCommunity'],
    },
  };
}

/**
 * POST /api/trends/suggestions
 * Calls the configured Hugging Face OpenAI-compatible endpoint for brand-tailored ideas & hashtags.
 */
router.post('/suggestions', authenticate, async (req, res) => {
  const {
    brandId,
    brandName: reqBrandName,
    brandTagline: reqTagline,
    brandBio: reqBio,
    topic = '',
    platforms = ['instagram'],
    model,
  } = req.body || {};

  let brandContext = {
    name: reqBrandName || 'My Brand',
    tagline: reqTagline || '',
    bio: reqBio || '',
  };

  if (brandId) {
    try {
      const brandDoc = await Brand.findById(brandId).select('name tagline bio handle').lean();
      if (brandDoc) {
        brandContext = {
          name: brandDoc.name || brandContext.name,
          tagline: brandDoc.tagline || brandContext.tagline,
          bio: brandDoc.bio || brandContext.bio,
        };
      }
    } catch {
      // Ignore invalid ObjectId and use request metadata
    }
  }

  const endpoint = (process.env.AI_MODEL_ENDPOINT || 'https://itwala-dhruv-delta.hf.space/v1').replace(/\/+$/, '');
  const apiKey = process.env.AI_MODEL_API_KEY || '';
  const selectedModel = String(model || process.env.AI_MODEL_NAME || 'delta').trim();

  if (!endpoint || !apiKey) {
    const fallback = buildFallbackSuggestions({
      brandName: brandContext.name,
      topic,
      platforms,
    });
    return res.json({
      success: true,
      source: 'fallback',
      modelUsed: 'rule-based',
      ...fallback,
    });
  }

  const systemPrompt =
    'You are a senior social media strategist. Return ONLY valid JSON with no markdown fences or extra prose. ' +
    'Schema: {"ideas":[{"title":"string","hook":"string","contentType":"reel|carousel|single","platforms":["instagram"],"caption":"string","hashtags":["#tag"],"whyItWorks":"string"}],"trendingHashtags":{"broad":["#tag"],"niche":["#tag"],"community":["#tag"]}}';

  const userPrompt = [
    `Brand: ${brandContext.name}`,
    brandContext.tagline ? `Tagline: ${brandContext.tagline}` : '',
    brandContext.bio ? `Bio: ${brandContext.bio}` : '',
    topic ? `Focus Topic / Trend: ${topic}` : 'Focus: Current high-engagement social content',
    `Target Platforms: ${Array.isArray(platforms) && platforms.length ? platforms.join(', ') : 'instagram'}`,
    'Generate 4 actionable post ideas and 3 tiers of relevant trending hashtags (5 tags each).',
  ]
    .filter(Boolean)
    .join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const aiResponse = await fetch(`${endpoint}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: selectedModel,
        temperature: 0.7,
        max_tokens: 1100,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!aiResponse.ok) {
      throw new Error(`AI endpoint returned HTTP ${aiResponse.status}`);
    }

    const json = await aiResponse.json();
    const rawContent = json?.choices?.[0]?.message?.content || '';
    const cleanedJson = rawContent
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    const parsed = JSON.parse(cleanedJson);
    const ideas = Array.isArray(parsed?.ideas) ? parsed.ideas : [];
    const trendingHashtags = parsed?.trendingHashtags || { broad: [], niche: [], community: [] };

    if (ideas.length === 0) {
      throw new Error('AI response did not contain ideas array');
    }

    return res.json({
      success: true,
      source: 'ai',
      modelUsed: selectedModel,
      ideas,
      trendingHashtags,
    });
  } catch (err) {
    const errMsg = err?.message || 'AI request failed';
    console.warn('[Trends AI Fallback]', errMsg);
    const fallback = buildFallbackSuggestions({
      brandName: brandContext.name,
      topic,
      platforms,
    });
    const isAuthError = errMsg.includes('401') || errMsg.includes('403');
    return res.json({
      success: true,
      source: 'fallback',
      modelUsed: selectedModel,
      warning: isAuthError
        ? 'AI API key rejected (401). Set your full AI_MODEL_API_KEY in Backend/.env; showing smart strategy templates.'
        : 'AI model unavailable or warming up; showing smart strategy templates.',
      ...fallback,
    });
  } finally {
    clearTimeout(timeout);
  }
});

export default router;

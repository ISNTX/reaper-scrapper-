'use strict';

/**
 * SEO Audit Module
 * Checks meta tags, headings, canonical, robots, Open Graph, Twitter cards, structured data
 */
function auditSEO($, pageData, url) {
  const findings = [];
  const suggestions = [];
  let score = 100;

  // --- Title ---
  const title = $('title').first().text().trim();
  if (!title) {
    findings.push({ status: 'fail', label: 'Title Tag', description: 'Page is missing a <title> tag.' });
    suggestions.push('Add a descriptive <title> tag (50–60 characters).');
    score -= 15;
  } else if (title.length < 10) {
    findings.push({ status: 'warning', label: 'Title Tag', description: `Title is very short (${title.length} chars): "${title}"` });
    suggestions.push('Expand the title to 50–60 characters for better SEO.');
    score -= 5;
  } else if (title.length > 60) {
    findings.push({ status: 'warning', label: 'Title Tag', description: `Title is too long (${title.length} chars) — may be truncated in SERPs.` });
    suggestions.push('Shorten the title to under 60 characters.');
    score -= 3;
  } else {
    findings.push({ status: 'pass', label: 'Title Tag', description: `Title found (${title.length} chars): "${title}"` });
  }

  // --- Meta Description ---
  const metaDesc = $('meta[name="description"]').attr('content') || '';
  if (!metaDesc) {
    findings.push({ status: 'fail', label: 'Meta Description', description: 'Missing meta description.' });
    suggestions.push('Add a meta description (150–160 characters).');
    score -= 10;
  } else if (metaDesc.length < 50) {
    findings.push({ status: 'warning', label: 'Meta Description', description: `Meta description too short (${metaDesc.length} chars).` });
    suggestions.push('Expand meta description to 150–160 characters.');
    score -= 4;
  } else if (metaDesc.length > 160) {
    findings.push({ status: 'warning', label: 'Meta Description', description: `Meta description too long (${metaDesc.length} chars).` });
    suggestions.push('Shorten meta description to under 160 characters.');
    score -= 2;
  } else {
    findings.push({ status: 'pass', label: 'Meta Description', description: `Meta description found (${metaDesc.length} chars).` });
  }

  // --- H1 ---
  const h1Tags = $('h1');
  if (h1Tags.length === 0) {
    findings.push({ status: 'fail', label: 'H1 Heading', description: 'No <h1> tag found.' });
    suggestions.push('Add exactly one <h1> tag representing the main topic of the page.');
    score -= 10;
  } else if (h1Tags.length > 1) {
    findings.push({ status: 'warning', label: 'H1 Heading', description: `Multiple <h1> tags found (${h1Tags.length}).` });
    suggestions.push('Use only one <h1> tag per page.');
    score -= 5;
  } else {
    findings.push({ status: 'pass', label: 'H1 Heading', description: `Single H1 found: "${h1Tags.first().text().trim().slice(0, 80)}"` });
  }

  // --- Heading Hierarchy ---
  const headings = {};
  ['h1','h2','h3','h4','h5','h6'].forEach(t => { headings[t] = $(t).length; });
  findings.push({
    status: 'pass',
    label: 'Heading Structure',
    description: `H1:${headings.h1} H2:${headings.h2} H3:${headings.h3} H4:${headings.h4} H5:${headings.h5} H6:${headings.h6}`,
  });

  // --- Canonical URL ---
  const canonical = $('link[rel="canonical"]').attr('href');
  if (!canonical) {
    findings.push({ status: 'warning', label: 'Canonical URL', description: 'No canonical URL specified.' });
    suggestions.push('Add <link rel="canonical" href="..."> to avoid duplicate content issues.');
    score -= 5;
  } else {
    findings.push({ status: 'pass', label: 'Canonical URL', description: `Canonical: ${canonical}` });
  }

  // --- Robots Meta ---
  const robotsMeta = $('meta[name="robots"]').attr('content') || '';
  if (robotsMeta.toLowerCase().includes('noindex')) {
    findings.push({ status: 'warning', label: 'Robots Meta', description: `Page is set to noindex: "${robotsMeta}"` });
    suggestions.push('Remove noindex if you want this page to appear in search results.');
    score -= 10;
  } else if (robotsMeta) {
    findings.push({ status: 'pass', label: 'Robots Meta', description: `Robots meta: "${robotsMeta}"` });
  } else {
    findings.push({ status: 'pass', label: 'Robots Meta', description: 'No robots meta (defaults to index, follow).' });
  }

  // --- Open Graph ---
  const ogTitle = $('meta[property="og:title"]').attr('content');
  const ogDesc = $('meta[property="og:description"]').attr('content');
  const ogImage = $('meta[property="og:image"]').attr('content');
  const ogUrl = $('meta[property="og:url"]').attr('content');

  if (!ogTitle || !ogDesc || !ogImage) {
    const missing = [!ogTitle && 'og:title', !ogDesc && 'og:description', !ogImage && 'og:image'].filter(Boolean);
    findings.push({ status: 'warning', label: 'Open Graph Tags', description: `Missing OG tags: ${missing.join(', ')}` });
    suggestions.push('Add Open Graph meta tags for better social media sharing.');
    score -= 5;
  } else {
    findings.push({ status: 'pass', label: 'Open Graph Tags', description: 'og:title, og:description, og:image all present.' });
  }

  // --- Twitter Cards ---
  const twitterCard = $('meta[name="twitter:card"]').attr('content');
  const twitterTitle = $('meta[name="twitter:title"]').attr('content');
  if (!twitterCard) {
    findings.push({ status: 'warning', label: 'Twitter Card', description: 'No Twitter Card meta tags found.' });
    suggestions.push('Add Twitter Card meta tags for better Twitter sharing.');
    score -= 3;
  } else {
    findings.push({ status: 'pass', label: 'Twitter Card', description: `Twitter card type: "${twitterCard}"` });
  }

  // --- Structured Data / Schema Markup ---
  const jsonLdScripts = $('script[type="application/ld+json"]');
  if (jsonLdScripts.length === 0) {
    findings.push({ status: 'warning', label: 'Structured Data', description: 'No JSON-LD structured data found.' });
    suggestions.push('Add Schema.org structured data to improve rich snippet eligibility.');
    score -= 5;
  } else {
    findings.push({ status: 'pass', label: 'Structured Data', description: `${jsonLdScripts.length} JSON-LD block(s) found.` });
  }

  // --- Meta Keywords (deprecated but informational) ---
  const metaKeywords = $('meta[name="keywords"]').attr('content');
  if (metaKeywords) {
    findings.push({ status: 'pass', label: 'Meta Keywords', description: `Meta keywords present (deprecated but present): "${metaKeywords.slice(0, 80)}"` });
  } else {
    findings.push({ status: 'pass', label: 'Meta Keywords', description: 'No meta keywords (they are deprecated by major search engines).' });
  }

  // --- Lang Attribute ---
  const lang = $('html').attr('lang');
  if (!lang) {
    findings.push({ status: 'warning', label: 'Language Attribute', description: 'Missing lang attribute on <html> element.' });
    suggestions.push('Add lang attribute to <html> (e.g., lang="en") for accessibility and SEO.');
    score -= 3;
  } else {
    findings.push({ status: 'pass', label: 'Language Attribute', description: `lang="${lang}"` });
  }

  // --- Images with alt text for SEO ---
  const allImgs = $('img');
  const imgsWithAlt = $('img[alt]');
  const imgsWithoutAlt = allImgs.length - imgsWithAlt.length;
  if (imgsWithoutAlt > 0) {
    findings.push({ status: 'warning', label: 'Image Alt Text (SEO)', description: `${imgsWithoutAlt} of ${allImgs.length} images missing alt attributes.` });
    suggestions.push('Add descriptive alt text to all images for image search optimization.');
    score -= Math.min(5, imgsWithoutAlt);
  } else if (allImgs.length > 0) {
    findings.push({ status: 'pass', label: 'Image Alt Text (SEO)', description: `All ${allImgs.length} images have alt attributes.` });
  }

  // Content analysis
  const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
  const wordCount = bodyText ? bodyText.split(/\s+/).filter(w => w.length > 0).length : 0;
  findings.push({ status: wordCount > 300 ? 'pass' : 'warning', label: 'Word Count', description: `Approximately ${wordCount} words on page.` });
  if (wordCount < 300) {
    suggestions.push('Consider adding more content. Pages with at least 300 words tend to rank better.');
    score -= 5;
  }

  score = Math.max(0, score);
  return { score, findings, suggestions };
}

module.exports = { auditSEO };

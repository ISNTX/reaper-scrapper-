'use strict';

const axios = require('axios');
const cheerio = require('cheerio');

const { auditSEO } = require('./seo');
const { auditPerformance } = require('./performance');
const { auditAccessibility } = require('./accessibility');
const { auditSecurity } = require('./security');
const { auditLinks } = require('./links');
const { auditMobile } = require('./mobile');

const WEIGHTS = {
  seo: 0.20,
  performance: 0.25,
  accessibility: 0.20,
  security: 0.20,
  links: 0.10,
  mobile: 0.05,
};

/**
 * Fetch a page and return { html, headers, statusCode, responseTime, contentLength }
 * Only HTTP and HTTPS schemes are permitted.
 */
async function fetchPage(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported URL scheme: ${parsed.protocol}`);
  }
  const start = Date.now();
  const response = await axios.get(url, {
    timeout: 20000,
    maxRedirects: 5,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (compatible; ReaperAudit/1.0; +https://github.com/ISNTX/reaper-scrapper-)',
      Accept:
        'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.5',
    },
    validateStatus: () => true,
  });

  const responseTime = Date.now() - start;
  const html = typeof response.data === 'string' ? response.data : String(response.data);
  const contentLength =
    parseInt(response.headers['content-length'] || '0', 10) ||
    Buffer.byteLength(html, 'utf8');

  return {
    html,
    headers: response.headers,
    statusCode: response.status,
    responseTime,
    contentLength,
    finalUrl: response.request?.res?.responseUrl || url,
  };
}

/**
 * Main audit entry point.
 */
async function runAudit(url) {
  const pageData = await fetchPage(url);
  const $ = cheerio.load(pageData.html);

  const [seo, performance, accessibility, security, links, mobile] =
    await Promise.allSettled([
      auditSEO($, pageData, url),
      auditPerformance($, pageData, url),
      auditAccessibility($, pageData, url),
      auditSecurity($, pageData, url),
      auditLinks($, pageData, url),
      auditMobile($, pageData, url),
    ]);

  function extract(result, name) {
    if (result.status === 'fulfilled') return result.value;
    console.error(`${name} audit failed:`, result.reason?.message);
    return { score: 0, findings: [{ status: 'fail', description: `${name} audit errored: ${result.reason?.message}` }], suggestions: [] };
  }

  const categories = {
    seo: extract(seo, 'SEO'),
    performance: extract(performance, 'Performance'),
    accessibility: extract(accessibility, 'Accessibility'),
    security: extract(security, 'Security'),
    links: extract(links, 'Links'),
    mobile: extract(mobile, 'Mobile'),
  };

  const overallScore = Math.round(
    Object.entries(WEIGHTS).reduce((sum, [key, weight]) => {
      return sum + (categories[key]?.score ?? 0) * weight;
    }, 0)
  );

  return {
    url,
    finalUrl: pageData.finalUrl,
    auditedAt: new Date().toISOString(),
    overallScore,
    categories,
    meta: {
      statusCode: pageData.statusCode,
      responseTime: pageData.responseTime,
      contentLength: pageData.contentLength,
    },
  };
}

module.exports = { runAudit };

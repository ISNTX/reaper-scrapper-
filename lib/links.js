'use strict';

const axios = require('axios');
const { URL } = require('url');

const USER_AGENT = 'Mozilla/5.0 (compatible; ReaperAudit/1.0; +https://github.com/ISNTX/reaper-scrapper-)';
const MAX_LINKS_TO_CHECK = 30;
const LINK_TIMEOUT = 8000;

/**
 * Link Checker Module
 * Finds broken links (4xx/5xx), redirect chains, external vs internal link counts
 */
async function auditLinks($, pageData, url) {
  const findings = [];
  const suggestions = [];
  let score = 100;

  const baseUrl = new URL(url);
  const allLinks = [];

  // Gather all <a href> links
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href')?.trim();
    if (!href || href.startsWith('#') || /^(mailto|tel|javascript|data|vbscript):/i.test(href)) return;

    try {
      const resolved = new URL(href, url).href;
      allLinks.push({
        href,
        resolved,
        text: $(el).text().trim().slice(0, 60) || '(no text)',
        isInternal: new URL(resolved).hostname === baseUrl.hostname,
      });
    } catch {
      // Invalid URL
    }
  });

  const uniqueLinks = Array.from(new Map(allLinks.map(l => [l.resolved, l])).values());
  const internalLinks = uniqueLinks.filter(l => l.isInternal);
  const externalLinks = uniqueLinks.filter(l => !l.isInternal);

  findings.push({
    status: 'pass',
    label: 'Link Counts',
    description: `${uniqueLinks.length} unique links: ${internalLinks.length} internal, ${externalLinks.length} external.`,
  });

  // Check links for broken ones (limit to MAX_LINKS_TO_CHECK)
  const linksToCheck = uniqueLinks.slice(0, MAX_LINKS_TO_CHECK);
  const brokenLinks = [];
  const redirectLinks = [];

  const checkResults = await Promise.allSettled(
    linksToCheck.map(link => checkLink(link))
  );

  checkResults.forEach((result, i) => {
    const link = linksToCheck[i];
    if (result.status === 'rejected') {
      brokenLinks.push({ ...link, statusCode: 'ERR', error: result.reason?.message });
      return;
    }
    const { statusCode, finalUrl, redirectCount } = result.value;
    if (statusCode >= 400) {
      brokenLinks.push({ ...link, statusCode });
    } else if (redirectCount > 2) {
      redirectLinks.push({ ...link, statusCode, redirectCount, finalUrl });
    }
  });

  const checkedCount = linksToCheck.length;
  const uncheckedCount = uniqueLinks.length - checkedCount;

  // Broken links
  if (brokenLinks.length > 0) {
    const examples = brokenLinks.slice(0, 5).map(l => `${l.resolved} (${l.statusCode})`).join(', ');
    findings.push({
      status: 'fail',
      label: 'Broken Links',
      description: `${brokenLinks.length} broken link(s) found: ${examples}`,
    });
    suggestions.push('Fix or remove all broken links (4xx/5xx). Broken links harm user experience and SEO.');
    score -= Math.min(30, brokenLinks.length * 6);
  } else {
    findings.push({
      status: 'pass',
      label: 'Broken Links',
      description: `No broken links found among ${checkedCount} checked link(s).`,
    });
  }

  // Redirect chains
  if (redirectLinks.length > 0) {
    const examples = redirectLinks.slice(0, 3).map(l => `${l.resolved} → ${l.redirectCount} redirects`).join(', ');
    findings.push({
      status: 'warning',
      label: 'Redirect Chains',
      description: `${redirectLinks.length} link(s) have redirect chains (>2 hops): ${examples}`,
    });
    suggestions.push('Minimize redirect chains to reduce page load time. Update links to point directly to the final URL.');
    score -= Math.min(15, redirectLinks.length * 3);
  } else {
    findings.push({ status: 'pass', label: 'Redirect Chains', description: 'No redirect chains detected (>2 hops).' });
  }

  // External links without rel="noopener"
  let unsafeExternalLinks = 0;
  $('a[href][target="_blank"]').each((_, el) => {
    const rel = $(el).attr('rel') || '';
    if (!rel.includes('noopener') && !rel.includes('noreferrer')) {
      unsafeExternalLinks++;
    }
  });

  if (unsafeExternalLinks > 0) {
    findings.push({
      status: 'warning',
      label: 'Unsafe External Links',
      description: `${unsafeExternalLinks} link(s) open in new tab without rel="noopener noreferrer".`,
    });
    suggestions.push('Add rel="noopener noreferrer" to all <a target="_blank"> links to prevent reverse tabnapping attacks.');
    score -= Math.min(10, unsafeExternalLinks * 2);
  } else {
    findings.push({ status: 'pass', label: 'Unsafe External Links', description: 'All external links with target="_blank" use rel="noopener".' });
  }

  if (uncheckedCount > 0) {
    findings.push({
      status: 'pass',
      label: 'Link Check Coverage',
      description: `Checked ${checkedCount} of ${uniqueLinks.length} links. ${uncheckedCount} links were not checked (limit reached).`,
    });
  }

  score = Math.max(0, score);
  return { score, findings, suggestions };
}

async function checkLink(link) {
  let finalUrl = link.resolved;
  let redirectCount = 0;
  let statusCode = 0;

  try {
    const response = await axios.head(link.resolved, {
      timeout: LINK_TIMEOUT,
      maxRedirects: 5,
      headers: { 'User-Agent': USER_AGENT },
      validateStatus: () => true,
    });

    statusCode = response.status;
    finalUrl = response.request?.res?.responseUrl || link.resolved;

    // Count redirects by comparing final URL
    if (finalUrl !== link.resolved) {
      redirectCount = (response.request?.redirects?.length || 0) + 1;
    }

    // HEAD may be disallowed; try GET
    if (statusCode === 405 || statusCode === 501) {
      const getResponse = await axios.get(link.resolved, {
        timeout: LINK_TIMEOUT,
        maxRedirects: 5,
        headers: { 'User-Agent': USER_AGENT },
        validateStatus: () => true,
        responseType: 'stream',
      });
      statusCode = getResponse.status;
      getResponse.data.destroy();
    }
  } catch (err) {
    throw new Error(err.message);
  }

  return { statusCode, finalUrl, redirectCount };
}

module.exports = { auditLinks };

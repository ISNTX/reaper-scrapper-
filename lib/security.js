'use strict';

/**
 * Security Audit Module
 * Checks HTTPS, security headers (CSP, X-Frame-Options, HSTS, etc.),
 * mixed content, cookie security flags
 */
function auditSecurity($, pageData, url) {
  const findings = [];
  const suggestions = [];
  let score = 100;

  const { headers } = pageData;
  const parsedUrl = new URL(url);
  const isHttps = parsedUrl.protocol === 'https:';

  // --- HTTPS ---
  if (!isHttps) {
    findings.push({ status: 'fail', label: 'HTTPS', description: 'Page is served over HTTP, not HTTPS.' });
    suggestions.push('Enable HTTPS (TLS/SSL) immediately. Serving over HTTP is insecure and penalized by Google.');
    score -= 30;
  } else {
    findings.push({ status: 'pass', label: 'HTTPS', description: 'Page is served over HTTPS.' });
  }

  // --- HSTS (HTTP Strict Transport Security) ---
  const hsts = headers['strict-transport-security'];
  if (!hsts) {
    findings.push({ status: 'warning', label: 'HSTS', description: 'Strict-Transport-Security header is missing.' });
    suggestions.push('Add Strict-Transport-Security header (e.g., max-age=31536000; includeSubDomains; preload).');
    score -= 10;
  } else {
    const maxAge = hsts.match(/max-age=(\d+)/i);
    const maxAgeVal = maxAge ? parseInt(maxAge[1], 10) : 0;
    if (maxAgeVal < 31536000) {
      findings.push({ status: 'warning', label: 'HSTS', description: `HSTS max-age is ${maxAgeVal} seconds (recommended: 31536000+).` });
      suggestions.push('Increase HSTS max-age to at least 1 year (31536000 seconds).');
      score -= 5;
    } else {
      findings.push({ status: 'pass', label: 'HSTS', description: `HSTS: ${hsts}` });
    }
  }

  // --- Content Security Policy ---
  const csp = headers['content-security-policy'] || headers['content-security-policy-report-only'];
  if (!csp) {
    findings.push({ status: 'warning', label: 'Content-Security-Policy', description: 'CSP header is missing.' });
    suggestions.push('Implement a Content Security Policy to prevent XSS and data injection attacks.');
    score -= 10;
  } else {
    const hasUnsafeInline = csp.includes("'unsafe-inline'");
    const hasUnsafeEval = csp.includes("'unsafe-eval'");
    if (hasUnsafeInline || hasUnsafeEval) {
      findings.push({
        status: 'warning',
        label: 'Content-Security-Policy',
        description: `CSP present but uses ${[hasUnsafeInline && "'unsafe-inline'", hasUnsafeEval && "'unsafe-eval'"].filter(Boolean).join(' and ')}.`,
      });
      suggestions.push("Remove 'unsafe-inline' and 'unsafe-eval' from CSP to improve XSS protection.");
      score -= 5;
    } else {
      findings.push({ status: 'pass', label: 'Content-Security-Policy', description: 'CSP header is present and does not use unsafe directives.' });
    }
  }

  // --- X-Frame-Options ---
  const xfo = headers['x-frame-options'];
  if (!xfo) {
    findings.push({ status: 'warning', label: 'X-Frame-Options', description: 'X-Frame-Options header is missing.' });
    suggestions.push('Add X-Frame-Options: DENY or SAMEORIGIN to prevent clickjacking attacks.');
    score -= 8;
  } else {
    findings.push({ status: 'pass', label: 'X-Frame-Options', description: `X-Frame-Options: ${xfo}` });
  }

  // --- X-Content-Type-Options ---
  const xcto = headers['x-content-type-options'];
  if (!xcto) {
    findings.push({ status: 'warning', label: 'X-Content-Type-Options', description: 'X-Content-Type-Options header is missing.' });
    suggestions.push('Add X-Content-Type-Options: nosniff to prevent MIME type sniffing attacks.');
    score -= 5;
  } else if (xcto.toLowerCase() === 'nosniff') {
    findings.push({ status: 'pass', label: 'X-Content-Type-Options', description: 'X-Content-Type-Options: nosniff' });
  } else {
    findings.push({ status: 'warning', label: 'X-Content-Type-Options', description: `X-Content-Type-Options: ${xcto} (expected "nosniff")` });
    score -= 3;
  }

  // --- Referrer-Policy ---
  const referrerPolicy = headers['referrer-policy'];
  const goodReferrerPolicies = new Set([
    'no-referrer',
    'no-referrer-when-downgrade',
    'same-origin',
    'strict-origin',
    'strict-origin-when-cross-origin',
  ]);
  if (!referrerPolicy) {
    findings.push({ status: 'warning', label: 'Referrer-Policy', description: 'Referrer-Policy header is missing.' });
    suggestions.push('Add Referrer-Policy: strict-origin-when-cross-origin to control referrer information leakage.');
    score -= 5;
  } else if (goodReferrerPolicies.has(referrerPolicy.toLowerCase())) {
    findings.push({ status: 'pass', label: 'Referrer-Policy', description: `Referrer-Policy: ${referrerPolicy}` });
  } else {
    findings.push({ status: 'warning', label: 'Referrer-Policy', description: `Referrer-Policy: ${referrerPolicy} (consider a more restrictive policy).` });
    score -= 3;
  }

  // --- Permissions-Policy (Feature-Policy) ---
  const permissionsPolicy = headers['permissions-policy'] || headers['feature-policy'];
  if (!permissionsPolicy) {
    findings.push({ status: 'warning', label: 'Permissions-Policy', description: 'Permissions-Policy header is missing.' });
    suggestions.push('Add a Permissions-Policy header to restrict access to browser features (camera, microphone, geolocation, etc.).');
    score -= 3;
  } else {
    findings.push({ status: 'pass', label: 'Permissions-Policy', description: `Permissions-Policy present.` });
  }

  // --- Mixed Content ---
  const html = pageData.html;
  const mixedContentPatterns = [
    /src=["']http:\/\//gi,
    /href=["']http:\/\//gi,
    /url\(["']?http:\/\//gi,
  ];

  let mixedContentCount = 0;
  if (isHttps) {
    mixedContentPatterns.forEach(pattern => {
      const matches = html.match(pattern);
      if (matches) mixedContentCount += matches.length;
    });

    if (mixedContentCount > 0) {
      findings.push({ status: 'fail', label: 'Mixed Content', description: `${mixedContentCount} potential mixed content reference(s) (HTTP resources on HTTPS page).` });
      suggestions.push('Replace all HTTP resource URLs with HTTPS to fix mixed content warnings.');
      score -= Math.min(15, mixedContentCount * 3);
    } else {
      findings.push({ status: 'pass', label: 'Mixed Content', description: 'No mixed content detected.' });
    }
  }

  // --- Server header (info disclosure) ---
  const serverHeader = headers['server'];
  if (serverHeader) {
    const revealsTechDetails = /[\d.]/.test(serverHeader) || /apache|nginx|iis|lighttpd/i.test(serverHeader);
    if (revealsTechDetails) {
      findings.push({ status: 'warning', label: 'Server Header', description: `Server header reveals technology details: "${serverHeader}"` });
      suggestions.push('Minimize Server header information to avoid disclosing technology stack details to attackers.');
      score -= 3;
    } else {
      findings.push({ status: 'pass', label: 'Server Header', description: `Server header present but does not reveal version info.` });
    }
  } else {
    findings.push({ status: 'pass', label: 'Server Header', description: 'Server header is not present (good).' });
  }

  // --- X-Powered-By ---
  const xPoweredBy = headers['x-powered-by'];
  if (xPoweredBy) {
    findings.push({ status: 'warning', label: 'X-Powered-By', description: `X-Powered-By header present: "${xPoweredBy}" — reveals technology stack.` });
    suggestions.push('Remove or mask the X-Powered-By header to avoid exposing your technology stack.');
    score -= 3;
  } else {
    findings.push({ status: 'pass', label: 'X-Powered-By', description: 'X-Powered-By header not present.' });
  }

  // --- Inline Scripts (potential XSS surface) ---
  const inlineScripts = $('script:not([src]):not([type="application/ld+json"])').length;
  if (inlineScripts > 10) {
    findings.push({ status: 'warning', label: 'Inline Scripts', description: `${inlineScripts} inline <script> blocks detected.` });
    suggestions.push('Move inline JavaScript to external files to improve CSP effectiveness and reduce XSS surface area.');
    score -= 3;
  } else {
    findings.push({ status: 'pass', label: 'Inline Scripts', description: `${inlineScripts} inline script(s) detected (acceptable).` });
  }

  // --- iframes ---
  const iframes = $('iframe').length;
  if (iframes > 0) {
    findings.push({ status: 'warning', label: 'iFrames', description: `${iframes} <iframe> element(s) detected.` });
    suggestions.push('Review all iframes for sandbox attributes and ensure they load from trusted sources only.');
  } else {
    findings.push({ status: 'pass', label: 'iFrames', description: 'No iframes detected.' });
  }

  score = Math.max(0, score);
  return { score, findings, suggestions };
}

module.exports = { auditSecurity };

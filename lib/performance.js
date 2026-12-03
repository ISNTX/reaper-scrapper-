'use strict';

/**
 * Performance Audit Module
 * Checks page load time, page size, image optimization, CSS/JS minification, render-blocking resources
 */
function auditPerformance($, pageData, url) {
  const findings = [];
  const suggestions = [];
  let score = 100;

  const { responseTime, contentLength } = pageData;

  // --- Response Time ---
  if (responseTime < 500) {
    findings.push({ status: 'pass', label: 'Response Time', description: `Server responded in ${responseTime}ms (excellent).` });
  } else if (responseTime < 1000) {
    findings.push({ status: 'pass', label: 'Response Time', description: `Server responded in ${responseTime}ms (good).` });
  } else if (responseTime < 2000) {
    findings.push({ status: 'warning', label: 'Response Time', description: `Server responded in ${responseTime}ms (could be improved).` });
    suggestions.push('Reduce server response time to under 1 second by optimizing backend processing, using caching, or a CDN.');
    score -= 10;
  } else if (responseTime < 3000) {
    findings.push({ status: 'warning', label: 'Response Time', description: `Server responded in ${responseTime}ms (slow).` });
    suggestions.push('Server response time is over 2 seconds. Consider server-side caching, a CDN, or infrastructure improvements.');
    score -= 20;
  } else {
    findings.push({ status: 'fail', label: 'Response Time', description: `Server responded in ${responseTime}ms (very slow — over 3s).` });
    suggestions.push('Critical: Server response time exceeds 3 seconds. Investigate server performance immediately.');
    score -= 30;
  }

  // --- Page Size ---
  const sizeKB = Math.round(contentLength / 1024);
  if (sizeKB < 100) {
    findings.push({ status: 'pass', label: 'HTML Page Size', description: `HTML document is ${sizeKB} KB (excellent).` });
  } else if (sizeKB < 500) {
    findings.push({ status: 'pass', label: 'HTML Page Size', description: `HTML document is ${sizeKB} KB (acceptable).` });
  } else if (sizeKB < 1000) {
    findings.push({ status: 'warning', label: 'HTML Page Size', description: `HTML document is ${sizeKB} KB (large).` });
    suggestions.push('HTML document is large (>500 KB). Consider removing inline scripts/styles or splitting content.');
    score -= 10;
  } else {
    findings.push({ status: 'fail', label: 'HTML Page Size', description: `HTML document is ${sizeKB} KB (very large, >1 MB).` });
    suggestions.push('HTML document exceeds 1 MB. Reduce inline content and use lazy loading or pagination.');
    score -= 20;
  }

  // --- Images (unoptimized detection) ---
  const images = $('img');
  let imgsWithoutDimensions = 0;
  let imgsWithoutLazy = 0;
  const largeImageSrcs = [];

  images.each((_, img) => {
    const el = $(img);
    if (!el.attr('width') || !el.attr('height')) imgsWithoutDimensions++;
    const loading = el.attr('loading');
    if (!loading || loading !== 'lazy') imgsWithoutLazy++;
    const src = el.attr('src') || '';
    // Check for large/unoptimized: no webp, no srcset
    if (src && !src.endsWith('.webp') && !el.attr('srcset')) {
      largeImageSrcs.push(src);
    }
  });

  const totalImgs = images.length;
  if (totalImgs > 0) {
    if (imgsWithoutLazy > 0) {
      findings.push({ status: 'warning', label: 'Lazy Loading', description: `${imgsWithoutLazy} of ${totalImgs} images are missing loading="lazy".` });
      suggestions.push('Add loading="lazy" to images below the fold to improve initial load time.');
      score -= Math.min(10, Math.ceil(imgsWithoutLazy / totalImgs * 10));
    } else {
      findings.push({ status: 'pass', label: 'Lazy Loading', description: `All ${totalImgs} images use lazy loading.` });
    }

    if (imgsWithoutDimensions > 0) {
      findings.push({ status: 'warning', label: 'Image Dimensions', description: `${imgsWithoutDimensions} images missing width/height attributes (causes layout shift).` });
      suggestions.push('Set explicit width and height on images to avoid Cumulative Layout Shift (CLS).');
      score -= Math.min(8, imgsWithoutDimensions);
    } else {
      findings.push({ status: 'pass', label: 'Image Dimensions', description: 'All images have width and height attributes.' });
    }

    const webpCount = $('img[src$=".webp"], picture source[type="image/webp"]').length;
    if (webpCount === 0) {
      findings.push({ status: 'warning', label: 'Next-Gen Image Formats', description: 'No WebP images detected.' });
      suggestions.push('Use WebP or AVIF formats for images to reduce file sizes by 25–35%.');
      score -= 5;
    } else {
      findings.push({ status: 'pass', label: 'Next-Gen Image Formats', description: `${webpCount} WebP/next-gen images detected.` });
    }
  } else {
    findings.push({ status: 'pass', label: 'Images', description: 'No images found on this page.' });
  }

  // --- Render-blocking resources ---
  const renderBlockingCSS = $('link[rel="stylesheet"]:not([media="print"]):not([media="(prefers-color-scheme: dark)"])').length;
  const renderBlockingJS = $('script:not([async]):not([defer]):not([type="application/ld+json"])').length;

  if (renderBlockingCSS > 5) {
    findings.push({ status: 'warning', label: 'Render-Blocking CSS', description: `${renderBlockingCSS} stylesheet(s) may block rendering.` });
    suggestions.push('Defer non-critical CSS or inline critical CSS to reduce render-blocking.');
    score -= Math.min(10, renderBlockingCSS - 5);
  } else {
    findings.push({ status: 'pass', label: 'Render-Blocking CSS', description: `${renderBlockingCSS} stylesheet link(s) found (acceptable).` });
  }

  if (renderBlockingJS > 5) {
    findings.push({ status: 'warning', label: 'Render-Blocking JS', description: `${renderBlockingJS} synchronous script(s) may block rendering.` });
    suggestions.push('Add async or defer attributes to non-critical scripts to prevent render blocking.');
    score -= Math.min(10, renderBlockingJS - 5);
  } else {
    findings.push({ status: 'pass', label: 'Render-Blocking JS', description: `${renderBlockingJS} synchronous script(s) found (acceptable).` });
  }

  // --- Async/Defer scripts ---
  const asyncScripts = $('script[async]').length;
  const deferScripts = $('script[defer]').length;
  findings.push({ status: 'pass', label: 'Async/Defer Scripts', description: `${asyncScripts} async and ${deferScripts} deferred scripts found.` });

  // --- Minification Detection (heuristic) ---
  const html = pageData.html;
  const lines = html.split('\n').length;
  const chars = html.length;
  const avgLineLength = chars / Math.max(lines, 1);
  if (avgLineLength > 500) {
    findings.push({ status: 'pass', label: 'HTML Minification', description: `HTML appears to be minified (avg line length: ${Math.round(avgLineLength)} chars).` });
  } else {
    findings.push({ status: 'warning', label: 'HTML Minification', description: `HTML does not appear to be minified (${lines} lines).` });
    suggestions.push('Minify HTML in production to reduce transfer size.');
    score -= 3;
  }

  // --- Inline Styles Detection ---
  const inlineStyles = $('[style]').length;
  if (inlineStyles > 20) {
    findings.push({ status: 'warning', label: 'Inline Styles', description: `${inlineStyles} elements with inline styles detected.` });
    suggestions.push('Move inline styles to external CSS files for better caching and maintainability.');
    score -= 3;
  } else {
    findings.push({ status: 'pass', label: 'Inline Styles', description: `${inlineStyles} inline style attributes (acceptable).` });
  }

  // --- Preload / Prefetch hints ---
  const preloadLinks = $('link[rel="preload"]').length;
  const prefetchLinks = $('link[rel="prefetch"]').length;
  const preconnect = $('link[rel="preconnect"]').length;
  findings.push({
    status: preloadLinks > 0 || preconnect > 0 ? 'pass' : 'warning',
    label: 'Resource Hints',
    description: `Preload: ${preloadLinks}, Prefetch: ${prefetchLinks}, Preconnect: ${preconnect}`,
  });
  if (preloadLinks === 0 && preconnect === 0) {
    suggestions.push('Use <link rel="preload"> and <link rel="preconnect"> to speed up critical resource loading.');
    score -= 3;
  }

  score = Math.max(0, score);
  return { score, findings, suggestions };
}

module.exports = { auditPerformance };

'use strict';

/**
 * Mobile Friendliness Audit Module
 * Checks viewport meta, responsive images, touch targets, font sizes
 */
function auditMobile($, pageData, url) {
  const findings = [];
  const suggestions = [];
  let score = 100;

  // --- Viewport Meta Tag ---
  const viewport = $('meta[name="viewport"]').attr('content') || '';
  if (!viewport) {
    findings.push({ status: 'fail', label: 'Viewport Meta Tag', description: 'Missing <meta name="viewport"> tag.' });
    suggestions.push('Add <meta name="viewport" content="width=device-width, initial-scale=1"> for mobile responsiveness.');
    score -= 30;
  } else {
    const hasWidthDevice = /width\s*=\s*device-width/i.test(viewport);
    const hasInitialScale = /initial-scale\s*=\s*1/i.test(viewport);
    const hasUserScalableNo = /user-scalable\s*=\s*no/i.test(viewport);
    const hasMaxScale1 = /maximum-scale\s*=\s*1/i.test(viewport);

    if (!hasWidthDevice) {
      findings.push({ status: 'warning', label: 'Viewport Meta Tag', description: `Viewport tag found but missing "width=device-width": "${viewport}"` });
      suggestions.push('Set viewport to width=device-width for proper mobile scaling.');
      score -= 15;
    } else {
      findings.push({ status: 'pass', label: 'Viewport Meta Tag', description: `Viewport: "${viewport}"` });
    }

    if (hasUserScalableNo || hasMaxScale1) {
      findings.push({ status: 'warning', label: 'User Scalability', description: 'Viewport prevents user zooming (user-scalable=no or maximum-scale=1).' });
      suggestions.push('Remove user-scalable=no and maximum-scale=1 — blocking zoom is an accessibility violation.');
      score -= 10;
    } else {
      findings.push({ status: 'pass', label: 'User Scalability', description: 'Users can zoom the page (no zoom restrictions detected).' });
    }
  }

  // --- Responsive Images (srcset / picture) ---
  const totalImgs = $('img').length;
  const responsiveImgs = $('img[srcset], picture img, picture source').length;
  if (totalImgs > 5) {
    if (responsiveImgs === 0) {
      findings.push({ status: 'warning', label: 'Responsive Images', description: `${totalImgs} images found but none use srcset or <picture>.` });
      suggestions.push('Use srcset and <picture> elements to serve appropriately-sized images on mobile devices.');
      score -= 10;
    } else {
      findings.push({ status: 'pass', label: 'Responsive Images', description: `${responsiveImgs} of ${totalImgs} images use responsive image techniques.` });
    }
  } else {
    findings.push({ status: 'pass', label: 'Responsive Images', description: totalImgs > 0 ? `${totalImgs} image(s) — too few to flag srcset absence.` : 'No images found.' });
  }

  // --- Small Touch Targets (heuristic via tiny elements) ---
  let smallTouchTargets = 0;
  $('a, button, [role="button"]').each((_, el) => {
    const $el = $(el);
    const style = $el.attr('style') || '';
    // Check if any inline styles force very small dimensions
    const widthMatch = style.match(/width:\s*(\d+)px/);
    const heightMatch = style.match(/height:\s*(\d+)px/);
    if (widthMatch && parseInt(widthMatch[1], 10) < 44) smallTouchTargets++;
    else if (heightMatch && parseInt(heightMatch[1], 10) < 44) smallTouchTargets++;
  });

  if (smallTouchTargets > 0) {
    findings.push({ status: 'warning', label: 'Touch Target Size', description: `${smallTouchTargets} interactive element(s) appear to have small touch targets (<44px).` });
    suggestions.push('Ensure all touch targets are at least 44x44 CSS pixels (Apple HIG / WCAG recommendation).');
    score -= Math.min(10, smallTouchTargets * 2);
  } else {
    findings.push({ status: 'pass', label: 'Touch Target Size', description: 'No obviously small touch targets detected via inline styles.' });
  }

  // --- Horizontal Overflow Potential (fixed width in px) ---
  const html = pageData.html;
  const fixedWidthMatches = (html.match(/width:\s*\d{4,}px/g) || []).length;
  if (fixedWidthMatches > 5) {
    findings.push({ status: 'warning', label: 'Fixed Width Elements', description: `${fixedWidthMatches} potential fixed-width CSS declarations (>999px) detected — may cause horizontal scrolling on mobile.` });
    suggestions.push('Replace fixed pixel widths with percentage or max-width values for responsive layouts.');
    score -= 5;
  } else {
    findings.push({ status: 'pass', label: 'Fixed Width Elements', description: `${fixedWidthMatches} large fixed-width declarations — appears responsive.` });
  }

  // --- Font Size (mobile-readable) ---
  const tinyFontMatches = (html.match(/font-size:\s*([89]|1[0-1])px/g) || []).length;
  if (tinyFontMatches > 3) {
    findings.push({ status: 'warning', label: 'Font Size', description: `${tinyFontMatches} potential small font sizes (<12px) detected — may be unreadable on mobile.` });
    suggestions.push('Use a base font size of at least 14-16px for readability on mobile screens.');
    score -= 5;
  } else {
    findings.push({ status: 'pass', label: 'Font Size', description: 'No very small font sizes detected.' });
  }

  // --- Media Queries ---
  const mediaQueryCount = (html.match(/@media/g) || []).length;
  if (mediaQueryCount === 0) {
    findings.push({ status: 'warning', label: 'Media Queries', description: 'No CSS media queries detected in page source.' });
    suggestions.push('Use CSS media queries to adapt layout for different screen sizes.');
    score -= 10;
  } else {
    findings.push({ status: 'pass', label: 'Media Queries', description: `${mediaQueryCount} CSS @media query/queries found.` });
  }

  // --- Apple Meta Tags ---
  const appleWebApp = $('meta[name="apple-mobile-web-app-capable"]').attr('content');
  const appleTouchIcon = $('link[rel="apple-touch-icon"]').length;
  findings.push({
    status: appleTouchIcon > 0 ? 'pass' : 'warning',
    label: 'Apple Touch Icon',
    description: appleTouchIcon > 0
      ? `${appleTouchIcon} apple-touch-icon link(s) found.`
      : 'No apple-touch-icon found. iPhones will generate a screenshot thumbnail.',
  });
  if (appleTouchIcon === 0) {
    suggestions.push('Add <link rel="apple-touch-icon"> for better iOS home screen appearance.');
    score -= 2;
  }

  // --- Favicon ---
  const favicon = $('link[rel="icon"], link[rel="shortcut icon"]').length;
  if (favicon === 0) {
    findings.push({ status: 'warning', label: 'Favicon', description: 'No favicon link found in HTML.' });
    suggestions.push('Add a <link rel="icon"> for favicon support.');
    score -= 2;
  } else {
    findings.push({ status: 'pass', label: 'Favicon', description: `${favicon} favicon link(s) found.` });
  }

  score = Math.max(0, score);
  return { score, findings, suggestions };
}

module.exports = { auditMobile };

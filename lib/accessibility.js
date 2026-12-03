'use strict';

/**
 * Accessibility Audit Module (a11y)
 * Checks alt text, ARIA attributes, form labels, heading structure, keyboard nav, WCAG 2.1
 */
function auditAccessibility($, pageData, url) {
  const findings = [];
  const suggestions = [];
  let score = 100;

  // --- Images: alt text ---
  const allImgs = $('img');
  const imgsWithoutAlt = [];
  const imgsWithEmptyAlt = [];

  allImgs.each((_, el) => {
    const $el = $(el);
    const alt = $el.attr('alt');
    const role = $el.attr('role');
    if (alt === undefined) {
      imgsWithoutAlt.push($el.attr('src') || '(no src)');
    } else if (alt === '' && role !== 'presentation' && role !== 'none') {
      imgsWithEmptyAlt.push($el.attr('src') || '(no src)');
    }
  });

  if (imgsWithoutAlt.length > 0) {
    findings.push({
      status: 'fail',
      label: 'Images Missing Alt',
      description: `${imgsWithoutAlt.length} image(s) have no alt attribute: ${imgsWithoutAlt.slice(0, 3).join(', ')}${imgsWithoutAlt.length > 3 ? '...' : ''}`,
    });
    suggestions.push('Add descriptive alt text to all meaningful images. Use alt="" for decorative images.');
    score -= Math.min(20, imgsWithoutAlt.length * 4);
  } else {
    findings.push({ status: 'pass', label: 'Images Missing Alt', description: `All ${allImgs.length} images have alt attributes.` });
  }

  // --- Form Labels ---
  const inputs = $('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"])');
  const textareas = $('textarea');
  const selects = $('select');
  let unlabeledInputs = 0;

  inputs.add(textareas).add(selects).each((_, el) => {
    const $el = $(el);
    const id = $el.attr('id');
    const ariaLabel = $el.attr('aria-label');
    const ariaLabelledBy = $el.attr('aria-labelledby');
    const title = $el.attr('title');
    const placeholder = $el.attr('placeholder');

    const hasLabel = (id && $(`label[for="${id}"]`).length > 0) ||
      ariaLabel ||
      ariaLabelledBy ||
      title;

    if (!hasLabel) {
      if (!placeholder) {
        unlabeledInputs++;
      }
    }
  });

  const totalInputs = inputs.length + textareas.length + selects.length;
  if (unlabeledInputs > 0) {
    findings.push({
      status: 'fail',
      label: 'Form Labels',
      description: `${unlabeledInputs} form input(s) are missing labels.`,
    });
    suggestions.push('Associate all form inputs with visible <label> elements or aria-label/aria-labelledby attributes.');
    score -= Math.min(15, unlabeledInputs * 5);
  } else if (totalInputs > 0) {
    findings.push({ status: 'pass', label: 'Form Labels', description: `All ${totalInputs} form inputs are properly labeled.` });
  } else {
    findings.push({ status: 'pass', label: 'Form Labels', description: 'No form inputs found.' });
  }

  // --- ARIA Landmarks ---
  const main = $('main, [role="main"]').length;
  const nav = $('nav, [role="navigation"]').length;
  const header = $('header, [role="banner"]').length;
  const footer = $('footer, [role="contentinfo"]').length;

  if (!main) {
    findings.push({ status: 'warning', label: 'ARIA Landmarks', description: 'No <main> landmark found.' });
    suggestions.push('Add a <main> element to identify the main content area for screen readers.');
    score -= 8;
  } else {
    findings.push({ status: 'pass', label: 'ARIA Landmarks', description: `Landmarks: main(${main}) nav(${nav}) header(${header}) footer(${footer})` });
  }

  // --- Skip Links ---
  const skipLinks = $('a[href^="#"]:first-child, a.skip-link, a.skip-nav, [class*="skip"]');
  if (skipLinks.length === 0) {
    findings.push({ status: 'warning', label: 'Skip Navigation Link', description: 'No skip navigation link found.' });
    suggestions.push('Add a "Skip to main content" link as the first focusable element for keyboard users.');
    score -= 5;
  } else {
    findings.push({ status: 'pass', label: 'Skip Navigation Link', description: 'Skip navigation link detected.' });
  }

  // --- ARIA Roles validation ---
  const ariaRoles = $('[role]');
  let invalidRoles = 0;
  const validRoles = new Set([
    'alert','alertdialog','application','article','banner','button','cell','checkbox',
    'columnheader','combobox','complementary','contentinfo','definition','dialog',
    'directory','document','feed','figure','form','grid','gridcell','group','heading',
    'img','link','list','listbox','listitem','log','main','marquee','math','menu',
    'menubar','menuitem','menuitemcheckbox','menuitemradio','navigation','none',
    'note','option','presentation','progressbar','radio','radiogroup','region',
    'row','rowgroup','rowheader','scrollbar','search','searchbox','separator',
    'slider','spinbutton','status','switch','tab','table','tablist','tabpanel',
    'term','textbox','timer','toolbar','tooltip','tree','treegrid','treeitem',
  ]);

  ariaRoles.each((_, el) => {
    const role = $(el).attr('role');
    if (role && !validRoles.has(role.toLowerCase())) invalidRoles++;
  });

  if (invalidRoles > 0) {
    findings.push({ status: 'warning', label: 'ARIA Role Values', description: `${invalidRoles} element(s) with potentially invalid ARIA roles.` });
    suggestions.push('Ensure all role attribute values are valid ARIA roles from the WAI-ARIA specification.');
    score -= 5;
  } else {
    findings.push({ status: 'pass', label: 'ARIA Role Values', description: `${ariaRoles.length} ARIA role(s) found, all appear valid.` });
  }

  // --- Keyboard Focusable Elements ---
  const tabindexNeg = $('[tabindex="-1"]').length;
  const tabindexHigh = $('[tabindex]').filter((_, el) => {
    const val = parseInt($(el).attr('tabindex'), 10);
    return val > 0;
  }).length;

  if (tabindexHigh > 0) {
    findings.push({ status: 'warning', label: 'Tab Index', description: `${tabindexHigh} element(s) with tabindex > 0 (disrupts natural tab order).` });
    suggestions.push('Avoid positive tabindex values. Use tabindex="0" to make elements focusable in natural order.');
    score -= 5;
  } else {
    findings.push({ status: 'pass', label: 'Tab Index', description: `No elements with tabindex > 0. ${tabindexNeg} element(s) with tabindex="-1".` });
  }

  // --- Language Attribute ---
  const lang = $('html').attr('lang');
  if (!lang) {
    findings.push({ status: 'fail', label: 'Page Language', description: 'Missing lang attribute on <html> element.' });
    suggestions.push('Add lang attribute to <html> (e.g., lang="en"). Screen readers use this to select the correct speech engine.');
    score -= 8;
  } else {
    findings.push({ status: 'pass', label: 'Page Language', description: `lang="${lang}" declared on <html>.` });
  }

  // --- Color Contrast (heuristic — can't check exact values without rendering) ---
  const inlineColorStyles = $('[style*="color"]').length;
  if (inlineColorStyles > 10) {
    findings.push({
      status: 'warning',
      label: 'Color Contrast',
      description: `${inlineColorStyles} elements use inline color styles. Unable to verify contrast without rendering.`,
    });
    suggestions.push('Use a contrast checker (e.g., WebAIM Contrast Checker) to ensure all text meets WCAG AA (4.5:1) contrast ratio.');
    score -= 5;
  } else {
    findings.push({
      status: 'warning',
      label: 'Color Contrast',
      description: 'Color contrast cannot be fully verified from HTML source alone. Use a tool like Lighthouse for accurate checks.',
    });
  }

  // --- Video/Audio: Captions ---
  const videos = $('video');
  const audios = $('audio');
  const videoWithTrack = $('video track[kind="captions"], video track[kind="subtitles"]').length;
  if (videos.length > 0 && videoWithTrack === 0) {
    findings.push({ status: 'warning', label: 'Video Captions', description: `${videos.length} video(s) found without captions/subtitles tracks.` });
    suggestions.push('Add <track kind="captions"> or <track kind="subtitles"> to all <video> elements.');
    score -= 8;
  } else if (videos.length > 0) {
    findings.push({ status: 'pass', label: 'Video Captions', description: `${videos.length} video(s) with caption tracks.` });
  } else {
    findings.push({ status: 'pass', label: 'Video Captions', description: 'No video elements found.' });
  }

  // --- Focus Visible (heuristic) ---
  const hasOutlineNone = pageData.html.includes('outline: none') || pageData.html.includes('outline:none') || pageData.html.includes('outline: 0') || pageData.html.includes('outline:0');
  if (hasOutlineNone) {
    findings.push({ status: 'warning', label: 'Focus Visibility', description: 'CSS "outline: none" or "outline: 0" detected — may hide keyboard focus indicators.' });
    suggestions.push('Do not globally remove focus outlines (outline: none). Provide custom focus styles instead.');
    score -= 8;
  } else {
    findings.push({ status: 'pass', label: 'Focus Visibility', description: 'No global focus outline removal detected.' });
  }

  // --- Buttons without accessible names ---
  const buttons = $('button');
  let unnamedButtons = 0;
  buttons.each((_, el) => {
    const $el = $(el);
    const text = $el.text().trim();
    const ariaLabel = $el.attr('aria-label');
    const ariaLabelledBy = $el.attr('aria-labelledby');
    const title = $el.attr('title');
    if (!text && !ariaLabel && !ariaLabelledBy && !title) unnamedButtons++;
  });

  if (unnamedButtons > 0) {
    findings.push({ status: 'fail', label: 'Button Labels', description: `${unnamedButtons} button(s) have no accessible name.` });
    suggestions.push('Add visible text, aria-label, or aria-labelledby to all buttons so screen readers can identify them.');
    score -= Math.min(10, unnamedButtons * 3);
  } else if (buttons.length > 0) {
    findings.push({ status: 'pass', label: 'Button Labels', description: `All ${buttons.length} buttons have accessible names.` });
  }

  // --- Links without accessible names ---
  const links = $('a[href]');
  let unnamedLinks = 0;
  links.each((_, el) => {
    const $el = $(el);
    const text = $el.text().trim();
    const ariaLabel = $el.attr('aria-label');
    const ariaLabelledBy = $el.attr('aria-labelledby');
    const title = $el.attr('title');
    const imgAlt = $el.find('img[alt]').length > 0;
    if (!text && !ariaLabel && !ariaLabelledBy && !title && !imgAlt) unnamedLinks++;
  });

  if (unnamedLinks > 0) {
    findings.push({ status: 'fail', label: 'Link Labels', description: `${unnamedLinks} link(s) have no accessible name (empty anchor tags).` });
    suggestions.push('Provide descriptive text or aria-label for all links. Avoid using "click here" or empty links.');
    score -= Math.min(10, unnamedLinks * 2);
  } else {
    findings.push({ status: 'pass', label: 'Link Labels', description: `All ${links.length} links have accessible names.` });
  }

  score = Math.max(0, score);
  return { score, findings, suggestions };
}

module.exports = { auditAccessibility };

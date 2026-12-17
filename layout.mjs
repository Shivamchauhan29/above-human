function assertFinitePositive(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive finite number`);
  }
}

function assertLayout(layout, label = 'layout') {
  if (!layout || typeof layout !== 'object' || !Array.isArray(layout.pages)) {
    throw new TypeError(`${label} must be an object with a pages array`);
  }
}

function assertNumber(value, label) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new TypeError(`${label} must be a number`);
  }
}

/**
 * Computes vertical page positions for a continuous scroll layout without outer gaps.
 * @param {Array<{width: number, height: number}>} sizes
 * @param {number} scale
 * @param {number} [gap=16]
 * @returns {{pages: Array<{top: number, width: number, height: number}>, height: number}}
 */
export function makeLayout(sizes, scale, gap = 16) {
  if (!Array.isArray(sizes)) {
    throw new TypeError('sizes must be an array');
  }
  assertFinitePositive(scale, 'scale');
  if (typeof gap !== 'number' || !Number.isFinite(gap) || gap < 0) {
    throw new RangeError('gap must be a non-negative finite number');
  }

  const pages = [];
  let y = 0;

  for (let i = 0; i < sizes.length; i++) {
    const size = sizes[i];
    if (!size || typeof size !== 'object') {
      throw new TypeError(`sizes[${i}] must be an object`);
    }
    assertFinitePositive(size.width, `sizes[${i}].width`);
    assertFinitePositive(size.height, `sizes[${i}].height`);

    const top = i === 0 ? 0 : y + gap;
    const width = size.width * scale;
    const height = size.height * scale;
    pages.push({ top, width, height });
    y = top + height;
  }

  return { pages, height: y };
}

/**
 * Returns the clamped zero-based index of the page at vertical offset y,
 * assigning each gap to its nearest page via binary search.
 * @param {{pages: Array<{top: number, height: number}>}} layout
 * @param {number} y
 * @returns {number}
 */
export function pageAt(layout, y) {
  assertLayout(layout);
  assertNumber(y, 'y');

  const { pages } = layout;
  if (pages.length === 0) {
    return -1;
  }

  let lo = 0;
  let hi = pages.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const gapMid = (pages[mid].top + pages[mid].height + pages[mid + 1].top) / 2;
    if (y < gapMid) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  return lo;
}

/**
 * Returns zero-based indices of pages intersecting the viewport plus overscan on each side.
 * @param {{pages: Array<{top: number, height: number}>}} layout
 * @param {number} scrollTop
 * @param {number} viewportHeight
 * @param {number} [overscan=1]
 * @returns {number[]}
 */
export function visible(layout, scrollTop, viewportHeight, overscan = 1) {
  assertLayout(layout);
  if (typeof scrollTop !== 'number' || !Number.isFinite(scrollTop)) {
    throw new TypeError('scrollTop must be a finite number');
  }
  if (typeof viewportHeight !== 'number' || !Number.isFinite(viewportHeight) || viewportHeight < 0) {
    throw new RangeError('viewportHeight must be a non-negative finite number');
  }
  if (typeof overscan !== 'number' || !Number.isInteger(overscan) || overscan < 0) {
    throw new RangeError('overscan must be a non-negative integer');
  }

  const { pages } = layout;
  if (pages.length === 0 || viewportHeight === 0) {
    return [];
  }

  const viewTop = scrollTop;
  const viewBottom = scrollTop + viewportHeight;

  let lo = 0;
  let hi = pages.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (pages[mid].top + pages[mid].height > viewTop) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  const first = lo;
  if (first === pages.length || pages[first].top >= viewBottom) {
    return [];
  }

  lo = first;
  hi = pages.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >>> 1;
    if (pages[mid].top < viewBottom) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  const last = lo;

  const start = Math.max(0, first - overscan);
  const end = Math.min(pages.length - 1, last + overscan);
  const indices = [];
  for (let i = start; i <= end; i++) {
    indices.push(i);
  }
  return indices;
}

/**
 * Remaps a vertical offset y from oldLayout to newLayout, preserving page and relative vertical position.
 * @param {{pages: Array<{top: number, height: number}>}} oldLayout
 * @param {{pages: Array<{top: number, height: number}>}} newLayout
 * @param {number} y
 * @returns {number}
 */
export function remap(oldLayout, newLayout, y) {
  assertLayout(oldLayout, 'oldLayout');
  assertLayout(newLayout, 'newLayout');
  assertNumber(y, 'y');

  const oldPages = oldLayout.pages;
  const newPages = newLayout.pages;
  if (oldPages.length !== newPages.length) {
    throw new RangeError('oldLayout and newLayout must have the same number of pages');
  }
  if (oldPages.length === 0) {
    return 0;
  }

  const last = oldPages.length - 1;
  if (y <= oldPages[0].top) {
    return newPages[0].top;
  }
  const oldEnd = oldPages[last].top + oldPages[last].height;
  if (y >= oldEnd) {
    return newPages[last].top + newPages[last].height;
  }

  const i = pageAt(oldLayout, y);
  const page = oldPages[i];
  const bottom = page.top + page.height;
  if (y >= page.top && y <= bottom) {
    const t = page.height === 0 ? 0 : (y - page.top) / page.height;
    return newPages[i].top + t * newPages[i].height;
  }

  const k = y < page.top ? i - 1 : i;
  const oldGapStart = oldPages[k].top + oldPages[k].height;
  const oldGap = oldPages[k + 1].top - oldGapStart;
  const g = oldGap === 0 ? 0 : (y - oldGapStart) / oldGap;
  const newGapStart = newPages[k].top + newPages[k].height;
  const newGap = newPages[k + 1].top - newGapStart;
  return newGapStart + g * newGap;
}

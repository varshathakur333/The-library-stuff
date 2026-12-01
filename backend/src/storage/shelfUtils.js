const VALID_STATUSES = new Set(['', 'read', 'reading', 'want-to-read']);

function clampRating(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(5, Math.max(0, Math.round(num)));
}

function cleanBookId(rawBookId) {
  return String(rawBookId || '').replace(/^\/works\//, '').trim();
}

function normalizeShelfEntry(item) {
  if (!item) return null;
  const rating = clampRating(item.rating);
  return {
    ...item,
    status: VALID_STATUSES.has(item.status) ? item.status : '',
    progressPages: Number(item.progressPages) || 0,
    totalPages: Number(item.totalPages) || 0,
    owned: Boolean(item.owned),
    wishlist: Boolean(item.wishlist),
    favorite: Boolean(item.favorite),
    rating,
    startedAt: item.startedAt ?? null,
    finishedAt: item.finishedAt ?? null,
    addedAt: item.addedAt || item.updatedAt || null,
  };
}

function mergeShelfEntry(existing, updates, now) {
  const base = existing ? normalizeShelfEntry(existing) : null;
  const bookId = cleanBookId(updates.bookId || base?.bookId);
  const shelfEntryId = base?.shelfEntryId || bookId.replace(/[^a-zA-Z0-9_-]/g, '_');

  const hasStatus = Object.prototype.hasOwnProperty.call(updates, 'status') && updates.status !== undefined;
  let nextStatus;
  if (hasStatus) {
    nextStatus = updates.status === null ? '' : String(updates.status);
  } else if (base) {
    nextStatus = base.status;
  } else {
    const hasAltShelf = Boolean(updates.owned || updates.wishlist || updates.favorite);
    nextStatus = hasAltShelf ? '' : 'want-to-read';
  }

  let startedAt = base?.startedAt ?? null;
  if (Object.prototype.hasOwnProperty.call(updates, 'startedAt') && updates.startedAt !== undefined) {
    startedAt = updates.startedAt;
  } else if (!startedAt && nextStatus === 'reading') {
    startedAt = now;
  }

  let finishedAt = base?.finishedAt ?? null;
  if (Object.prototype.hasOwnProperty.call(updates, 'finishedAt') && updates.finishedAt !== undefined) {
    finishedAt = updates.finishedAt;
  } else if (hasStatus) {
    if (nextStatus === 'read') {
      finishedAt = base?.finishedAt || now;
    } else if (base?.status === 'read') {
      finishedAt = null;
    }
  }

  const pickBool = (key) =>
    Object.prototype.hasOwnProperty.call(updates, key) && updates[key] !== undefined
      ? Boolean(updates[key])
      : Boolean(base?.[key]);

  const pickNum = (key) =>
    Object.prototype.hasOwnProperty.call(updates, key) && updates[key] !== undefined
      ? Math.max(0, Number(updates[key]) || 0)
      : Number(base?.[key]) || 0;

  return normalizeShelfEntry({
    shelfEntryId,
    bookId,
    title:
      Object.prototype.hasOwnProperty.call(updates, 'title') && updates.title !== undefined
        ? updates.title
        : base?.title || '',
    author:
      Object.prototype.hasOwnProperty.call(updates, 'author') && updates.author !== undefined
        ? updates.author || 'Unknown Author'
        : base?.author || 'Unknown Author',
    coverUrl:
      Object.prototype.hasOwnProperty.call(updates, 'coverUrl') && updates.coverUrl !== undefined
        ? updates.coverUrl || ''
        : base?.coverUrl || '',
    status: nextStatus,
    progressPages: pickNum('progressPages'),
    totalPages: pickNum('totalPages'),
    owned: pickBool('owned'),
    wishlist: pickBool('wishlist'),
    favorite: pickBool('favorite'),
    rating:
      Object.prototype.hasOwnProperty.call(updates, 'rating') && updates.rating !== undefined
        ? clampRating(updates.rating)
        : clampRating(base?.rating),
    startedAt,
    finishedAt,
    addedAt: base?.addedAt || updates.addedAt || now,
    updatedAt: now,
  });
}

module.exports = {
  VALID_STATUSES,
  clampRating,
  cleanBookId,
  normalizeShelfEntry,
  mergeShelfEntry,
};

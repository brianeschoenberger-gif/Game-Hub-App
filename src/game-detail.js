import { findGame, formatDate, loadGames } from './data.js';
import { archiveUrl, playUrl } from './paths.js';
import { escapeHtml } from './sanitize.js';
import { emptyState } from './ui.js';

// Keep the details page independent of the playable scene and its save data.
function initCoastalPreview(root) {
  const video = root.querySelector('.coastal-preview');
  const button = root.querySelector('#preview-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let requested = !motion.matches && !navigator.connection?.saveData;

  function syncButton() {
    button.setAttribute('aria-label', video.paused ? 'Play preview' : 'Pause preview');
    button.classList.toggle('is-playing', !video.paused);
  }

  function syncPlayback() {
    if (requested && !document.hidden) {
      video.play().catch(syncButton);
    } else {
      video.pause();
    }
  }

  button.addEventListener('click', () => {
    requested = video.paused;
    syncPlayback();
  });
  video.addEventListener('play', syncButton);
  video.addEventListener('pause', syncButton);
  video.addEventListener('error', () => {
    requested = false;
    button.hidden = true;
    video.hidden = true;
  });
  document.addEventListener('visibilitychange', syncPlayback);
  motion.addEventListener('change', () => {
    if (motion.matches) {
      requested = false;
      syncPlayback();
    }
  });
  syncPlayback();
}

async function renderDetail() {
  const root = document.querySelector('#game-detail');
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('slug');

  if (!slug) {
    root.innerHTML = emptyState('No game slug was provided.');
    return;
  }

  try {
    const games = await loadGames();
    const game = findGame(games, slug);
    if (!game) {
      root.innerHTML = emptyState('Game not found in library metadata.');
      return;
    }

    const pageTitle = String(game.title ?? '');
    const safeTitle = escapeHtml(game.title);
    const safeDescription = escapeHtml(game.description);
    const safeReleaseDate = escapeHtml(formatDate(game.releaseDate));
    const safeDuration = escapeHtml(game.durationEstimate);
    const safeTopic = escapeHtml(game.newsTopic);
    const safeTags = game.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join(' ');

    document.title = `${pageTitle} - Daily Arcade`;
    if (game.slug === 'coastal-dreams') {
      root.innerHTML = `
        <article class="coastal-hero">
          <div class="coastal-scene" aria-hidden="true">
            <video class="coastal-preview" muted loop playsinline preload="none"
              poster="./assets/previews/coastal-dreams.webp"
              src="./assets/previews/coastal-dreams.mp4"></video>
          </div>
          <div class="coastal-copy">
            <div class="coastal-place">
              <svg width="57" height="34" viewBox="0 0 64 38" aria-hidden="true">
                <path fill="currentColor" d="M9 25a23 23 0 0 1 46 0Z"/>
                <path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"
                  d="M2 29q7.5-4 15 0t15 0 15 0 15 0M9 35q6-3 12 0t12 0 12 0 10 0"/>
                <path fill="none" stroke="#153941" stroke-width="2.4" stroke-linecap="round" d="M21 14q6-4 11 2 5-7 12-5"/>
              </svg>
              Encinitas <span></span> California
            </div>
            <h1 aria-label="${safeTitle}">Coastal <em>Dreams</em></h1>
            <p class="coastal-description">${safeDescription}</p>
            <div class="coastal-actions">
              <a class="btn-primary" href="${playUrl(game.slug)}">Play now
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </a>
              <a class="btn-secondary" href="${archiveUrl()}">Browse archive</a>
            </div>
          </div>
          <footer class="coastal-info">
            <p class="meta">${safeReleaseDate} <span>·</span> ${safeDuration} <span>·</span> ${safeTopic}</p>
            <div>${safeTags}</div>
          </footer>
          <button id="preview-toggle" aria-label="Play preview" type="button">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path class="preview-pause" d="M5 3h3.4v14H5zm6.6 0H15v14h-3.4z"/>
              <path class="preview-play" d="M5 2.8 17 10 5 17.2Z"/>
            </svg>
          </button>
        </article>
      `;
      initCoastalPreview(root);
      return;
    }
    root.innerHTML = `
      <article class="details-layout">
        <p class="meta">${safeReleaseDate} - ${safeDuration} - ${safeTopic}</p>
        <h1>${safeTitle}</h1>
        <p>${safeDescription}</p>
        <p>${safeTags}</p>
        <div>
          <a class="btn-primary" href="${playUrl(game.slug)}">Play now</a>
          <a class="btn-secondary" href="${archiveUrl()}">Browse archive</a>
        </div>
      </article>
    `;
  } catch (error) {
    root.innerHTML = emptyState(error.message);
  }
}

renderDetail();

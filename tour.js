// @ts-check
const tour = document.querySelector('.tour');
const scenes = [...document.querySelectorAll('.scene')];
const rooms = [...document.querySelectorAll('.room-nav a')];
const controls = /** @type {HTMLElement | null} */ (document.querySelector('.tour-controls'));
const counter = document.querySelector('.counter');
const progressFill = /** @type {HTMLElement | null} */ (document.querySelector('.tour-progress-fill'));
const route = /** @type {HTMLElement | null} */ (document.querySelector('.tour-route'));
const routeFrom = /** @type {HTMLAnchorElement | null} */ (document.querySelector('.route-from'));
const routeNext = /** @type {HTMLAnchorElement | null} */ (document.querySelector('.route-next'));
const video = /** @type {HTMLVideoElement | null} */ (document.querySelector('.tour-video'));
const bundledVideo = video?.dataset?.walkthrough;
const fallbackVideo = video?.dataset?.fallback;
// Start times of the six rooms in the bundled clip.
const chapterTimes = [0, 1.55, 2.8, 4.8, 6.1, 8.6];
let videoFrameDuration = 1 / 165;
const finalChapterLength = 0.6;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let sceneHeight = 0;
let frame = 0;
let activeRoom = 0;
let hasReportedRoom = false;
let seekTarget = 0;
let hasVideoFrame = false;
/** @type {number | null} */
let displayedProgress = null;
let lastUpdate = 0;

function seekVideo() {
  if (reducedMotion.matches || !video || video.error || video.seeking || video.readyState < 1) return;
  if (Math.abs(video.currentTime - seekTarget) >= videoFrameDuration / 2) video.currentTime = seekTarget;
}

function updateRoute(current, previous) {
  if (!route || !routeFrom || !routeNext) return;
  route.hidden = false;
  const origin = previous === current + 1 ? null : rooms[previous];
  routeFrom.hidden = !origin;
  if (origin) {
    routeFrom.hash = origin.hash;
    routeFrom.textContent = 'From · ' + origin.textContent?.trim();
  }
  const next = rooms[current + 1];
  routeNext.hash = next?.hash ?? '#studio';
  routeNext.textContent = next ? 'Next · ' + next.textContent?.trim() : 'Finish tour';
}

function presentRoom(current) {
  if (!counter || !scenes[current]) return;
  if (current !== activeRoom) {
    scenes[activeRoom]?.classList.remove('is-current');
    scenes[current].classList.add('is-current');
    rooms[activeRoom]?.removeAttribute('aria-current');
    rooms[current]?.setAttribute('aria-current', 'location');
    counter.textContent = String(current + 1).padStart(2, '0') + ' / ' + String(scenes.length).padStart(2, '0');
    updateRoute(current, hasReportedRoom ? activeRoom : current - 1);
    activeRoom = current;
  } else if (!hasReportedRoom) {
    updateRoute(current, current - 1);
  }
  hasReportedRoom = true;
}

/** @param {number} timestamp */
function updateTour(timestamp) {
  frame = 0;
  if (!tour || !controls || !counter) return;
  const bounds = tour.getBoundingClientRect();
  sceneHeight ||= scenes[0].getBoundingClientRect().height;
  if (!sceneHeight) return;
  const progress = Math.max(0, -bounds.top / sceneHeight);
  const motion = !reducedMotion.matches;
  const visible = bounds.bottom > Math.min(innerHeight * 0.82, sceneHeight * 0.82);
  controls.hidden = motion && !visible;

  // Seeking can briefly drop readyState below HAVE_CURRENT_DATA.
  // Keep the video layer mounted so room images don't flash between frames.
  hasVideoFrame ||= Boolean(video && video.readyState >= 2);
  const showVideo = motion && hasVideoFrame
    && Boolean(video && !video.error && Number.isFinite(video.duration));
  tour.classList.toggle('video-ready', showVideo);
  let displayedChapter = progress;
  if (showVideo && video) {
    const target = Math.min(progress, chapterTimes.length - 1 + finalChapterLength);
    const elapsed = Math.max(1, Math.min(timestamp - lastUpdate, 20));
    displayedProgress ??= target;
    const distance = target - displayedProgress;
    // Ease wheel steps without intercepting native scroll or adding a long tail.
    displayedProgress = Math.abs(distance) < 0.003
      ? target : displayedProgress + distance * (1 - Math.exp(-elapsed / 45));
    lastUpdate = timestamp;
    displayedChapter = displayedProgress;
    if (displayedProgress !== target) queueUpdate();

    const end = Math.max(0, video.duration - videoFrameDuration);
    const chapter = Math.min(chapterTimes.length - 1, Math.floor(displayedChapter));
    const nextTime = chapterTimes[chapter + 1] ?? end;
    const chapterLength = chapter === chapterTimes.length - 1 ? finalChapterLength : 1;
    const chapterFraction = (displayedChapter - chapter) / chapterLength;
    const time = chapterTimes[chapter] + (nextTime - chapterTimes[chapter]) * chapterFraction;
    seekTarget = Math.min(end, Math.round(time / videoFrameDuration) * videoFrameDuration);
    seekVideo();
  } else {
    displayedProgress = null;
  }
  const fraction = Math.min(1, displayedChapter / Math.max(1, scenes.length - 1 + (showVideo ? finalChapterLength : 0)));
  if (progressFill) progressFill.style.transform = 'scaleX(' + fraction + ')';
  const current = Math.min(scenes.length - 1, Math.floor(displayedChapter + (motion ? 0.04 : 0.35)));
  if (visible || !motion || showVideo) presentRoom(current);
}

function queueUpdate() {
  if (!frame) frame = requestAnimationFrame(updateTour);
}

function syncMotion() {
  document.documentElement.classList.toggle('motion', !reducedMotion.matches);
  if (video && bundledVideo && !reducedMotion.matches && !video.hasAttribute('src')) video.src = bundledVideo;
  queueUpdate();
}

/** @param {string} hash @param {ScrollBehavior} behavior */
function goToRoom(hash, behavior) {
  const index = scenes.findIndex((scene) => hash === '#' + scene.id);
  if (index < 0 || !tour || reducedMotion.matches) return false;
  const top = scrollY + tour.getBoundingClientRect().top +
    index * scenes[0].getBoundingClientRect().height;
  displayedProgress = null;
  scrollTo({ top, behavior });
  return true;
}

if (tour && scenes.length) {
  video?.addEventListener('loadeddata', queueUpdate);
  video?.addEventListener('seeked', seekVideo);
  video?.addEventListener('error', () => {
    hasVideoFrame = false;
    if (fallbackVideo && video.getAttribute('src') === bundledVideo) {
      videoFrameDuration = 1 / 144;
      video.src = fallbackVideo;
    }
    queueUpdate();
  });
  addEventListener('scroll', queueUpdate, { passive: true });
  addEventListener('resize', () => {
    sceneHeight = 0;
    queueUpdate();
  });
  addEventListener('pageshow', queueUpdate);
  reducedMotion.addEventListener('change', syncMotion);
  syncMotion();
  const entryRoom = location.hash;
  if (!reducedMotion.matches && scenes.some((scene) => entryRoom === '#' + scene.id)) {
    history.scrollRestoration = 'manual';
    addEventListener('pageshow', () => {
      requestAnimationFrame(() => goToRoom(location.hash, 'instant'));
    }, { once: true });
  }
  addEventListener('hashchange', () => goToRoom(location.hash, 'instant'));
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
    const link = event.target.closest('a[href^="#"]');
    if (!(link instanceof HTMLAnchorElement) || !goToRoom(link.hash, 'instant')) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  });
}

const form = document.querySelector('#brief');
const status = document.querySelector('.form-status');
if (form instanceof HTMLFormElement && status) {
  form.hidden = false;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const fields = new FormData(form);
    const brief = ['Stillwood Studio | Consultation brief', '',
      'Name: ' + fields.get('name'), 'Email: ' + fields.get('email'), '',
      String(fields.get('project'))].join('\r\n');
    const url = URL.createObjectURL(new Blob([brief], { type: 'text/plain;charset=utf-8' }));
    const download = document.createElement('a');
    download.href = url;
    download.download = 'stillwood-project-brief.txt';
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Your brief is ready in your downloads.';
  });
}


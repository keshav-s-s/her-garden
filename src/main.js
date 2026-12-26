import { CONFIG } from './config.js';
import { GardenAudio } from './audio.js';
import { HerGardenScene } from './scene.js';

const canvas = document.getElementById('scene');
const introOverlay = document.getElementById('intro-overlay');
const introTitle = document.getElementById('intro-title');
const introSubtitle = document.getElementById('intro-subtitle');
const startBtn = document.getElementById('start-btn');
const storyCaption = document.getElementById('story-caption');
const revealFooter = document.getElementById('reveal-footer');
const closingLine = document.getElementById('closing-line');
const controls = document.getElementById('controls');
const cinemaBars = document.getElementById('cinema-bars');
const replayBtn = document.getElementById('replay-btn');
const muteBtn = document.getElementById('mute-btn');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const photoBtn = document.getElementById('photo-btn');
const photoInput = document.getElementById('photo-input');
const dropZone = document.getElementById('drop-zone');

// Populate customizable text from src/config.js
introTitle.textContent = CONFIG.introTitle;
introSubtitle.textContent = CONFIG.introSubtitle;
closingLine.textContent = CONFIG.closingLine;

const audio = new GardenAudio(CONFIG.musicPath);
let activeCaptionText = '';

const garden = new HerGardenScene(canvas, CONFIG, {
  getBeat: (t) => audio.getBeat(t),
  onProgress: (t) => {
    const active = CONFIG.storyLines.find((line) => t >= line.start && t <= line.end);
    const nextText = active ? active.text : '';
    if (nextText !== activeCaptionText) {
      activeCaptionText = nextText;
      if (nextText) {
        storyCaption.textContent = nextText;
        storyCaption.classList.add('visible');
      } else {
        storyCaption.classList.remove('visible');
      }
    }
  },
  onReveal: () => {
    revealFooter.classList.add('visible');
    cinemaBars.classList.add('open');
  },
});

// Load the default local photo (`public/photo.jpg`) with automatic build cache-busting
const buildId = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : Date.now();
const defaultPhotoUrl = `${CONFIG.photoPath}${CONFIG.photoPath.includes('?') ? '&' : '?'}v=${buildId}`;
garden.loadPhoto(defaultPhotoUrl).catch((err) => {
  console.error('Could not load default photo:', err);
});

async function beginExperience() {
  introOverlay.classList.remove('visible');
  revealFooter.classList.remove('visible');
  cinemaBars.classList.remove('open');
  cinemaBars.classList.add('active');
  controls.classList.add('visible');
  await audio.start();
  garden.start();
}

startBtn.addEventListener('click', beginExperience);

replayBtn.addEventListener('click', () => {
  revealFooter.classList.remove('visible');
  storyCaption.classList.remove('visible');
  cinemaBars.classList.remove('open');
  cinemaBars.classList.add('active');
  activeCaptionText = '';
  audio.restart();
  garden.replay();
});

muteBtn.addEventListener('click', () => {
  const isMuted = audio.toggleMute();
  iconSoundOn.classList.toggle('hidden', isMuted);
  iconSoundOff.classList.toggle('hidden', !isMuted);
});

// Easy local photo swap via button or drag-and-drop
let currentObjectUrl = null;

async function applyLocalPhotoFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
  currentObjectUrl = URL.createObjectURL(file);

  // Center framing cleanly for any newly dropped photo
  CONFIG.portraitFocusX = 0.5;
  CONFIG.portraitFocusY = 0.45;
  CONFIG.portraitZoom = 1.08;

  await garden.loadPhoto(currentObjectUrl);
  if (garden.playing) {
    revealFooter.classList.remove('visible');
    storyCaption.classList.remove('visible');
    activeCaptionText = '';
    audio.restart();
    garden.replay();
  }
}

photoBtn.addEventListener('click', () => photoInput.click());
photoInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) applyLocalPhotoFile(file);
  photoInput.value = '';
});

// Drag & drop any photo onto the browser window
let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragDepth++;
  dropZone.classList.add('active');
});
window.addEventListener('dragover', (e) => {
  e.preventDefault();
});
window.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dropZone.classList.remove('active');
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  dropZone.classList.remove('active');
  const file = e.dataTransfer?.files?.[0];
  if (file) applyLocalPhotoFile(file);
});

/**
 * Easy customization file for Her Garden.
 *
 * To swap the photo permanently:
 *   Just replace `public/photo.jpg` with any portrait photo!
 *
 * To use a custom song (e.g., Solace or her favorite track):
 *   Drop an MP3 file at `public/music.mp3` and set `musicPath: '/music.mp3'`.
 *   If left null (or if the file isn't found), a built-in dreamy ambient synth plays.
 */
export const CONFIG = {
  // Path inside `public/` — replace `public/photo.jpg` anytime
  photoPath: './photo.jpg',

  // Optional custom audio file inside `public/`: drop `public/music.mp3` and set '/music.mp3'
  musicPath: null,

  // Intro screen text
  introTitle: 'You said you wanted flowers.',
  introSubtitle: 'So I turned a whole garden into you.',

  // Poetic lines shown softly during the journey (set to '' to hide any line)
  storyLines: [
    { start: 0.6, end: 3.6, text: 'A garden planted just for you...' },
    { start: 4.5, end: 7.5, text: 'Every petal glowing under the moonlight' },
    { start: 8.2, end: 11.0, text: 'And when the butterflies take flight...' },
  ],

  // Final message shown gently beneath her floral portrait
  closingLine: 'Every flower leads back to you.',

  // Portrait crop & framing (0.5, 0.5 = exact center of image)
  // Adjust slightly if a different photo has the face higher/lower or left/right
  portraitFocusX: 0.54,
  portraitFocusY: 0.44,
  portraitZoom: 1.12,

  // Performance / density tuning
  desktopPetals: 10500,
  mobilePetals: 7400,
  desktopButterflies: 2200,
  mobileButterflies: 1400,
  starsCount: 3800,
};

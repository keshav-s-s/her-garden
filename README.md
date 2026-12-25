# Her Garden — Interactive 3D Flower Portrait Reveal

An interactive Three.js web experience that starts in a glowing heart-shaped flower garden, spirals down under a starry moonlit sky with flapping iridescent butterflies, lifts into a swirling vortex, and turns thousands of flower petals into a glowing portrait of her face.

Works smoothly on **both desktop and mobile phones**.

---

## How to Swap Your Own Photo Locally

You have **two easy ways**:

1. **Permanent swap (for sending/hosting to her):**
   - Replace `public/photo.jpg` with any portrait photo of her (keep the filename `photo.jpg`).
   - Refresh the browser — done!
2. **Instant live preview:**
   - **Drag and drop** any photo straight onto the browser window, OR click the **photo icon** in the top-right corner.

## Optional: Add Her Favorite Song

- Drop any `.mp3` file into `public/music.mp3`.
- The site will automatically play it and sync the flower ripples to the beat!
- If no `public/music.mp3` is present, a built-in dreamy ambient synth plays automatically.

## Customize the Text

Edit `src/config.js` to change:
- `introTitle` & `introSubtitle`
- `storyLines` (the poetic captions shown during the flight)
- `closingLine` (the final message shown beneath her portrait)
- `portraitFocusX` / `portraitFocusY` / `portraitZoom` (if you want to nudge the crop for another photo)

---

## Run Locally

```bash
npm install
npm run dev
```

Open the URL printed in the terminal (e.g. `http://localhost:5173`). Because `--host` is enabled, you can also open the **Network** URL on your phone while connected to the same Wi-Fi!

## Share With Her Online (Free)

Run a production build (`npm run build`) and drag the generated `dist/` folder onto **Netlify Drop** (`https://app.netlify.com/drop`), or deploy the folder to **Vercel** (`npx vercel`) / **GitHub Pages**.

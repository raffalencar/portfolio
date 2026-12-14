# Rafaela Alencar · Portfolio

A bilingual art direction and digital design portfolio built with plain HTML, CSS and JavaScript. The source artwork is stored locally in `assets/`; the site does not embed an OpenRouter API key in any browser code.

## Preview the site

From this folder, run:

```sh
node scripts/serve.mjs
```

Open `http://127.0.0.1:4173`. The server works without installing dependencies.

## Generate the avatar films

The OpenRouter key is read locally from `~/.config/labrego/openrouter.key`. The generation script uses Wan 3.0 image-to-video at 480p, 16:9: an 8-second opening scene and a 5-second studio close-up. One retry per clip is included in the approved budget. When both clips finish, the script writes them into `assets/` and creates `assets/hero-video-manifest.json`; the studio close-up then follows the page scroll in the About section.

```sh
node scripts/generate-avatar-video.mjs
```

The configured machine must have a connection to `openrouter.ai` for this command. If the request cannot resolve that host, no video request is submitted; the site still includes the locally rendered opening montage. Don't put the key in `.env`, HTML or a client-side script.

## Portfolio interactions

- The front-facing CRT in the opening plays a local project montage as you scroll.
- Select one of three Le Wagon pages to view its complete artwork in the main page or open the original image separately.
- As project sections enter view, the floating CRT switches to the corresponding real artwork.
- The header toggles English and Brazilian Portuguese. WhatsApp and email open direct contact links.
- Scroll reveals respect the visitor's reduced-motion preference.
- Future projects aren't included unless they have been marked for publication.

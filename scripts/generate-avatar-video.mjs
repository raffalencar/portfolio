import { readFile, writeFile, mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const apiOrigin = process.env.OPENROUTER_API_ORIGIN || "https://openrouter.ai";
const allowedOrigins = new Set([
  "https://openrouter.ai",
  "https://eu.openrouter.ai",
  "https://us.openrouter.ai"
]);

if (!allowedOrigins.has(apiOrigin)) {
  throw new Error("OPENROUTER_API_ORIGIN must be the official OpenRouter host.");
}

const apiKey = await readFile(
  resolve(homedir(), ".config/labrego/openrouter.key"),
  "utf8"
).then((value) => value.trim().replace(/^(["'])(.*)\1$/, "$2"));

if (!apiKey) throw new Error("The configured OpenRouter key file is empty.");

const headers = {
  Authorization: `Bearer ${apiKey}`,
  "Content-Type": "application/json"
};

const inputImage = await readFile(resolve(root, "assets/hero-avatar-studio.png"));
const referenceFrame = `data:image/png;base64,${inputImage.toString("base64")}`;
const jobs = [
  {
    filename: "ralencar-hero-main.mp4",
    duration: 8,
    prompt: "Animate the supplied image as its exact first frame in a single continuous 16:9 cinematic shot. The exact same recognizable chibi woman slowly walks through the studio doorway toward the chair beside the vintage CRT television, listening to music through her headphones, with one soft natural blink. Warm lamp light subtly breathes, her hair and jacket respond gently to her steps, and small fabric highlights move naturally. A slow, very subtle push-in camera move. Preserve her black wavy hair, face, headphones, pink bomber jacket, white shirt, dark denim, orange-and-white sneakers, the precise room layout and the purple palette. Keep the CRT television screen uniformly dark and blank for the complete shot; a real responsive website interface will be composited on its screen later. The first frame must exactly match the supplied image. No new people, no camera cuts, no text, no logos, no watermarks, no fast movements or exaggerated animation."
  },
  {
    filename: "ralencar-hero-variant.mp4",
    duration: 5,
    prompt: "Use the supplied image only as the precise character appearance and visual style reference, not as the composition for the entire clip. Create one short polished cinematic 16:9 shot in the same art director's studio, now framed as a creative close-up: the exact same recognizable chibi woman with long black waves, the same headphones and pink bomber jacket sits beside a desk and studies a color swatch, makes a small natural blink and glances toward her softly lit CRT monitor. Subtle real motion in her fingertips, hair and ambient violet-pink lighting; controlled, elegant camera drift. Preserve her exact outfit, proportions and friendly face. Show a calm creative work moment with tactile 3D materials and crisp editorial light. No other characters, no text, no logos, no watermarks, no sudden changes or camera cuts."
  }
];

const sleep = (milliseconds) => new Promise((resolveSleep) => setTimeout(resolveSleep, milliseconds));

async function readJsonResponse(response, label) {
  if (!response.ok) {
    const details = await response.text().catch(() => "");
    const safeDetails = details.replaceAll(apiKey, "[hidden]").slice(0, 700);
    throw new Error(`${label} returned HTTP ${response.status}${safeDetails ? `: ${safeDetails}` : "."}`);
  }
  return response.json();
}

function validateJobUrl(rawUrl) {
  const url = new URL(rawUrl);
  const hostIsOpenRouter = url.hostname === "openrouter.ai" || url.hostname.endsWith(".openrouter.ai");
  if (url.protocol !== "https:" || !hostIsOpenRouter || !url.pathname.startsWith("/api/v1/videos/")) {
    throw new Error("OpenRouter returned a video URL outside its official video API.");
  }
  return url.href;
}

async function submitAndDownload(job) {
  let output;
  let lastFailure;

  // One retry per clip is included in the previously approved generation budget.
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    console.log(`Submitting ${job.duration}s avatar clip (${attempt}/2).`);
    const response = await fetch(`${apiOrigin}/api/v1/videos`, {
      method: "POST",
      headers,
      redirect: "error",
      body: JSON.stringify({
        model: "alibaba/wan-3.0",
        prompt: job.prompt,
        duration: job.duration,
        resolution: "480p",
        aspect_ratio: "16:9",
        generate_audio: false,
        frame_images: [
          {
            type: "image_url",
            image_url: { url: referenceFrame },
            frame_type: "first_frame"
          }
        ]
      })
    });

    const submission = await readJsonResponse(response, "OpenRouter submission");
    if (!submission.polling_url) throw new Error("OpenRouter did not return a polling URL.");
    let statusUrl = validateJobUrl(submission.polling_url);
    console.log(`Job accepted; status: ${submission.status || "queued"}.`);

    let status;
    for (let poll = 0; poll < 30; poll += 1) {
      await sleep(30000);
      const statusResponse = await fetch(statusUrl, { headers: { Authorization: headers.Authorization }, redirect: "error" });
      status = await readJsonResponse(statusResponse, "OpenRouter status check");
      console.log(`Generation status: ${status.status}.`);

      if (status.status === "completed") break;
      if (["failed", "cancelled", "expired"].includes(status.status)) break;
    }

    if (status?.status === "completed") {
      if (!status.unsigned_urls?.length) throw new Error("The completed generation did not include a downloadable video.");
      const contentUrl = validateJobUrl(status.unsigned_urls[0]);
      const videoResponse = await fetch(contentUrl, { headers: { Authorization: headers.Authorization }, redirect: "error" });
      if (!videoResponse.ok) throw new Error(`Video download returned HTTP ${videoResponse.status}.`);
      const contentType = videoResponse.headers.get("content-type") || "";
      if (!contentType.toLowerCase().includes("video")) throw new Error("OpenRouter returned a file that was not a video.");
      output = Buffer.from(await videoResponse.arrayBuffer());
      if (output.length < 10000) throw new Error("The downloaded video appears incomplete.");
      break;
    }

    if (!["failed", "cancelled", "expired"].includes(status?.status)) {
      throw new Error(`OpenRouter generation is still ${status?.status || "pending"} after 15 minutes. It has not been resubmitted, to avoid charging twice for the same clip.`);
    }

    lastFailure = new Error(status.status === "failed"
      ? `OpenRouter generation failed: ${status.error || "provider error"}`
      : `OpenRouter generation ended as ${status.status}.`);
    if (attempt === 1) console.warn(`${lastFailure.message} Trying the one approved retry.`);
  }

  if (!output) throw lastFailure || new Error("OpenRouter could not complete the video generation.");

  const destination = resolve(root, "assets", job.filename);
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, output, { mode: 0o600 });
  console.log(`Saved ${job.filename} (${(output.length / 1024 / 1024).toFixed(1)} MB).`);
}

for (const job of jobs) await submitAndDownload(job);
await writeFile(resolve(root, "assets/hero-video-manifest.json"), JSON.stringify({
  main: "assets/ralencar-hero-main.mp4",
  variant: "assets/ralencar-hero-variant.mp4"
}, null, 2), { mode: 0o600 });
console.log("Both avatar clips and the portfolio video manifest are saved. Refresh the portfolio to play them.");

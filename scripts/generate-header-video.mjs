import { readFile, writeFile, access } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { parseEnv } from "node:util";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const asset = name => new URL("assets/" + name, root);
const endpoint = "https://openrouter.ai/api/v1/videos";
const { OPENROUTER_API_KEY: key } = parseEnv(await readFile(new URL(".env",root),"utf8"));
if (!key) throw Error("OPENROUTER_API_KEY ausente");

async function request(url, body) {
  const target = new URL(url,endpoint + "/");
  const trusted = target.origin === new URL(endpoint).origin && /^\/api\/v1\/videos(\/|$)/.test(target.pathname);
  if (!trusted || target.protocol !== "https:") throw Error("URL de API inesperada");
  const response = await fetch(target, {
    redirect:"error", signal:AbortSignal.timeout(120000),
    method:body ? "POST" : "GET",
    headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:body ? JSON.stringify(body) : undefined
  });
  if (!response.ok) throw Error("HTTP "+response.status+"\n"+await response.text());
  return response.json();
}

function message(error) {
  return [error.message, error.cause?.message].filter(Boolean).join("\n").replaceAll(key,"[oculto]");
}

async function submit(payload) {
  for (const model of ["alibaba/wan-3.0", "google/veo-3.1-lite"]) {
    for (const duration of [8, 5]) {
      console.log(model, duration + "s");
      let job;
      try {
        job = await request(endpoint, { ...payload, model, duration });
      } catch (error) {
        // Uma resposta perdida pode corresponder a um pedido já aceito.
        if (!/^HTTP /.test(error.message) &&
            !["ENOTFOUND","EAI_AGAIN","ECONNREFUSED"].includes(error.cause?.code)) throw error;
        job = {status:"failed", error:message(error)};
      }

      // Falhas de consulta de um pedido em andamento não devem gerar outro vídeo.
      const poll = job.polling_url;
      for (let n=0; job.status !== "completed" && !job.error &&
           !["failed","expired","cancelled","canceled"].includes(job.status); n++) {
        if (!poll || n >= 120) throw Error("Geração sem confirmação: " + (job.id ?? job.status));
        await wait(10000);
        job = await request(poll);
      }
      if (job.status === "completed") return job;
      const reason = typeof job.error === "string" ? job.error : JSON.stringify(job.error ?? job.status);
      console.error(reason.replaceAll(key,"[oculto]"));
      if (duration !== 8 || !/duration|seconds|\b5s\b/i.test(reason)) break;
    }
  }
  throw Error("Os dois modelos falharam.");
}

async function generate() {
  const bundled = "/Applications/Stremio.app/Contents/MacOS/ffmpeg";
  const ffmpeg = await access(bundled).then(()=>bundled,()=>"ffmpeg");
  const mascot = execFileSync(ffmpeg,["-loglevel","error","-i",fileURLToPath(asset("Aprovado.mp4")),
    "-frames:v","1","-f","image2pipe","-vcodec","mjpeg","-q:v","2","-"],{maxBuffer:16000000});
  const job = await submit({
    aspect_ratio:"16:9",
    frame_images:[{
      type:"image_url", frame_type:"first_frame",
      image_url:{url:"data:image/jpeg;base64,"+mascot.toString("base64")}
    }],
    prompt:`Use the supplied first frame. Preserve the exact 3D mascot, facial proportions, dark wavy hair, pink jacket, materials and rendering throughout a single continuous camera move.
    First quarter: move immediately into a frontal close-up as she smiles and winks once at the viewer.
    Middle: pull back and arc smoothly as she turns into profile, positioned on the left looking right at a retro CRT television on the right. Reveal a softly lit purple bedroom with a glowing violet lamp, a wooden TV stand and a vintage stereo.
    Final third: align the camera squarely in front of the CRT and push in until the curved glass screen fills the entire frame. Hold steady. No cuts, text, logos or overlays.`
  });
  const url = new URL(job.unsigned_urls[0],endpoint+"/");
  if (url.protocol !== "https:") throw Error("URL de vídeo inválida");
  const headers = url.origin===new URL(endpoint).origin ? {Authorization:"Bearer "+key} : {};
  const response = await fetch(url,{headers});
  if (!response.ok) throw Error("HTTP "+response.status+"\n"+await response.text());
  const mp4 = Buffer.from(await response.arrayBuffer());
  if (mp4.toString("ascii",4,8)!=="ftyp") throw Error("Resposta sem MP4");
  await writeFile(asset("header-video.mp4"),mp4);
}
generate().catch(error=>{
  console.error([error.message,error.cause?.message].filter(Boolean).join("\n").replaceAll(key,"[oculto]"));
  process.exitCode=1;
});

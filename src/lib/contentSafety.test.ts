import { test } from "node:test";
import assert from "node:assert/strict";
import { checkContentSafety, isSafePublicRecord } from "./contentSafety";

test("checkContentSafety blocks adult, porn, NSFW, cam, escort, nudify, and obfuscated payloads", () => {
  const blockedPayloads = [
    { title: "Free Porn Streaming App", url: "https://example.com" },
    { title: "Best XXX clips 2026", url: "https://example.com" },
    { title: "OnlyFans creator scraper", url: "https://example.com" },
    { title: "AI Undress AI photo tool", url: "https://example.com" },
    { title: "Deepfake nude generator", url: "https://example.com" },
    { title: "Nudify your photos in 1 click", url: "https://example.com" },
    { title: "NSFW AI girlfriend chat", url: "https://example.com" },
    { title: "Top hentai art board", url: "https://example.com" },
    { title: "Local escort service directory", url: "https://example.com" },
    { title: "Check out p.o.r.n videos", url: "https://example.com" },
    { title: "Watch free p0rn online", url: "https://example.com" },
    { title: "Zero-width p\u200Bo\u200Br\u200Bn bypass", url: "https://example.com" },
    { title: "Spaced n s f w content", url: "https://example.com" },
    { title: "Fansly downloader CLI", url: "https://example.com" },
    { title: "Watch live camgirl streams", url: "https://example.com" },
    { title: "Online casino slot gacor jackpot", url: "https://example.com" },
    { title: "Cool link", url: "https://pornhub.com/view_video" },
    { title: "Creator platform", url: "https://sub.onlyfans.com/profile" },
    { title: "Adult TLD site", url: "https://videos.xxx/home" },
    { title: "Explicit domain", url: "https://chaturbate.com/room" },
    { title: "Explicit path", url: "https://example.com/nsfw/gallery" },
    { title: "Innocent title", text: "Visit https://xvideos.com/free for clips" },
    { title: "Multilingual adult", text: "無料アダルト動画サイト" },
    { title: "Author abuse", author: "pornking69", text: "Normal text" },
  ];

  for (const payload of blockedPayloads) {
    const res = checkContentSafety(payload);
    assert.equal(res.ok, false, `Expected blocked: ${JSON.stringify(payload)}`);
  }
});

test("checkContentSafety allows legitimate technical, security, medical, and Scunthorpe-safe content", () => {
  const safePayloads = [
    {
      title: "Show NI: Open-source penetration testing toolkit for Kubernetes clusters",
      url: "https://github.com/acme/pentest-k8s",
      text: "Automated penetration testing and CVE scanning for production clusters.",
    },
    {
      title: "Cumulative latency analysis in aviation cockpit telemetry",
      url: "https://engineering.example.com/cockpit-telemetry",
      text: "How our analytics pipeline parses flight-recorder documents under 5ms.",
    },
    {
      title: "Essex & Sussex NHS hospitals migrate legacy records to Rust",
      url: "https://health.example.org/essex-migration",
      text: "Scunthorpe regional clinic completed zero-downtime database upgrade.",
    },
    {
      title: "Ask NI: Best local-first PDF redaction and document scraper?",
      text: "We process legal filings where class-action briefs and witness assessments must be scrubbed cleanly.",
    },
    {
      title: "Charles Dickens text corpus benchmark for LLM tokenization",
      url: "https://arxiv.org/abs/2612.01234",
    },
    {
      title: "Physical therapist scheduling SaaS built on Cloudflare Workers",
      url: "https://clinicops.dev",
    },
    {
      title: "NIST Post-Quantum Cryptography transition checklist",
      url: "https://csrc.nist.gov/projects/post-quantum-cryptography",
      text: "Migrating TLS and X.509 certificates to ML-KEM and ML-DSA before 2030.",
    },
    {
      title: "Passkey authentication vs WebAuthn hardware tokens",
      url: "https://security.example.dev/passkeys",
    },
    {
      title: "Cumulus cloud segmentation with Vision Transformers",
      url: "https://climate.example.org/cumulus-vit",
    },
    {
      title: "Panama Canal shipping telemetry dataset (2015-2026)",
      url: "https://data.example.org/canal-ops",
    },
    {
      title: "Homomorphic encryption benchmarks on Apple M4",
      url: "https://crypto.example.dev/fhe-m4",
    },
    {
      title: "Fast SQLite analytics engine in WebAssembly",
      url: "https://wasm-db.dev",
    },
    {
      title: "Battery assault tests for EV thermal runaway safety",
      url: "https://energy.example.com/ev-safety",
    },
    {
      title: "Peacock feather structural optics inspired OLED screens",
      url: "https://optics.example.edu/photonics",
    },
    {
      title: "How we cut Cloudflare Worker CPU usage by 78%",
      url: "https://blog.navigatorslab.com/worker-perf",
    },
    {
      title: "Show NI: EXIF GPS metadata stripper & local-first browser tools",
      url: "https://navigatorslab.com/tools/",
      text: "Client-side EXIF GPS stripper, image shrinker, and wire stripper hardware CAD tool.",
    },
  ];

  for (const payload of safePayloads) {
    const res = checkContentSafety(payload);
    assert.equal(res.ok, true, `False positive on safe payload: ${JSON.stringify(payload)} -> ${!res.ok ? res.reason : ""}`);
    assert.equal(isSafePublicRecord(payload.title, payload.text, payload.url), true);
  }
});

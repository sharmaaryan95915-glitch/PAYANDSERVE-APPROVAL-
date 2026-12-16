"use client";
import { formatDate, formatTimeSeconds } from "@/lib/time";
import type { RegistrationResult } from "@/lib/types";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function fontFamily(variable: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return v ? `${v}, ${fallback}` : fallback;
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

/** Draws the visitor pass onto a canvas and downloads it as a PNG. */
export async function downloadPassPng(p: RegistrationResult & { qr: string; categoryLabel: string; accent: string }) {
  const W = 1200;
  const H = 680;
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  await document.fonts?.ready;
  const display = fontFamily("--font-display", "system-ui, sans-serif");
  const body = fontFamily("--font-body", "system-ui, sans-serif");

  // Card
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, 0, 0, W, H, 36);
  ctx.fill();
  ctx.save();
  roundRect(ctx, 0, 0, W, H, 36);
  ctx.clip();

  // Header band
  ctx.fillStyle = "#0A1A3F";
  ctx.fillRect(0, 0, W, 110);
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, "#2CC7EE");
  grad.addColorStop(0.6, "#2E6BF6");
  grad.addColorStop(1, p.accent);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 110, W, 10);

  const [logo, photo, qr] = await Promise.all([
    loadImage("/payandserve-logo.png"),
    p.photoDataUrl ? loadImage(p.photoDataUrl) : Promise.resolve(null),
    p.qr ? loadImage(p.qr) : Promise.resolve(null),
  ]);
  if (logo) ctx.drawImage(logo, 40, 25, 60, 60);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 34px ${display}`;
  ctx.textBaseline = "middle";
  ctx.fillText("Pay", 116, 56);
  const payW = ctx.measureText("Pay").width;
  ctx.fillStyle = "#2CC7EE";
  ctx.fillText("&", 116 + payW, 56);
  const ampW = ctx.measureText("&").width;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText("Serve", 116 + payW + ampW, 56);

  ctx.font = `600 22px ${body}`;
  const tag = "Visitor pass";
  const tagW = ctx.measureText(tag).width + 40;
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  roundRect(ctx, W - 40 - tagW, 36, tagW, 42, 21);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(tag, W - 20 - tagW, 57);

  // Photo
  const px = 48, py = 160, pw = 250, ph = 333;
  ctx.save();
  roundRect(ctx, px, py, pw, ph, 24);
  ctx.clip();
  ctx.fillStyle = "#EEF3FB";
  ctx.fillRect(px, py, pw, ph);
  if (photo) {
    const s = Math.max(pw / photo.width, ph / photo.height);
    const dw = photo.width * s, dh = photo.height * s;
    ctx.drawImage(photo, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = "#6B7894";
    ctx.font = `700 96px ${display}`;
    ctx.textAlign = "center";
    ctx.fillText(p.fullName.slice(0, 1), px + pw / 2, py + ph / 2);
    ctx.textAlign = "left";
  }
  ctx.restore();

  // Text block
  const tx = 340;
  const maxText = 560;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#0A1A3F";
  ctx.font = `700 46px ${display}`;
  ctx.fillText(fit(ctx, p.fullName, maxText), tx, 210);

  ctx.font = `600 20px ${body}`;
  const chipW = ctx.measureText(p.categoryLabel).width + 32;
  ctx.fillStyle = p.accent;
  roundRect(ctx, tx, 232, chipW, 36, 18);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(p.categoryLabel, tx + 16, 257);

  const rows: [string, string, boolean?][] = [
    ["Visitor ID", p.visitorCode, true],
    ["Meeting", p.personToMeet],
    ["Date", formatDate(p.registeredAt)],
    ["Check-in time", `${formatTimeSeconds(p.registeredAt)} IST`],
  ];
  if (p.department) rows.push(["Department", p.department]);
  rows.forEach(([label, value, strong], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = tx + col * 290;
    const y = 330 + row * 86;
    ctx.fillStyle = "#6B7894";
    ctx.font = `500 19px ${body}`;
    ctx.fillText(label, x, y);
    ctx.fillStyle = strong ? "#2E6BF6" : "#0A1A3F";
    ctx.font = strong ? `700 28px ${display}` : `600 25px ${body}`;
    ctx.fillText(fit(ctx, value, 270), x, y + 36);
  });

  // QR
  if (qr) {
    ctx.drawImage(qr, W - 48 - 200, 170, 200, 200);
    ctx.fillStyle = "#6B7894";
    ctx.font = `500 18px ${body}`;
    ctx.textAlign = "center";
    ctx.fillText("Scan at reception", W - 48 - 100, 400);
    ctx.textAlign = "left";
  }

  // Footer
  ctx.strokeStyle = "#DDE6F5";
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(0, H - 74);
  ctx.lineTo(W, H - 74);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#6B7894";
  ctx.font = `500 19px ${body}`;
  ctx.fillText("Valid for today only. Please return your pass and check out at reception when you leave.", 48, H - 32);
  ctx.restore();

  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = `PayAndServe-Visitor-Pass-${p.visitorCode}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

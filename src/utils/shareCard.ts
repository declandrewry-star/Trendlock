import type { DailyCompletionRecord, TumblerTone } from '../types/game';
import { getLevelProgress } from './progression';
import { getRankTitle } from './scoring';

function toneColor(tone: TumblerTone): string {
  if (tone === 'mint') return '#2EE59D';
  if (tone === 'amber') return '#FFB020';
  return '#FF4D6D';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function generateShareCardDataUrl(
  record: DailyCompletionRecord,
  xp: number,
  streak: number,
  isArchive: boolean
): Promise<string> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Wait for Google fonts if available
  try {
    await document.fonts.ready;
  } catch {
    // ignore
  }

  // Obsidian background
  ctx.fillStyle = '#090B10';
  ctx.fillRect(0, 0, width, height);

  // Subtle top radial mint glow
  const glow = ctx.createRadialGradient(width / 2, 120, 40, width / 2, 160, 620);
  glow.addColorStop(0, 'rgba(46, 229, 157, 0.14)');
  glow.addColorStop(1, 'rgba(46, 229, 157, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Faint dot grid
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let gx = 36; gx < width; gx += 36) {
    for (let gy = 36; gy < height; gy += 36) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Main vault frame
  drawRoundedRect(ctx, 64, 64, width - 128, height - 128, 36);
  ctx.fillStyle = '#121620';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.stroke();

  // Brand title
  ctx.fillStyle = '#2EE59D';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('TRENDLOCK', 120, 146);

  ctx.fillStyle = '#8E99B0';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  const badgeLabel = isArchive
    ? `ARCHIVE • ${record.date}`
    : `DAILY #${Math.max(1, record.dayNumber)} • ${record.date}`;
  ctx.fillText(badgeLabel, width - 120, 146);

  // Score hero block
  drawRoundedRect(ctx, 112, 194, width - 224, 290, 28);
  ctx.fillStyle = '#0B0F17';
  ctx.fill();
  ctx.strokeStyle = 'rgba(46, 229, 157, 0.25)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#8E99B0';
  ctx.font = '600 24px "Inter", sans-serif';
  ctx.fillText('TOTAL VAULT SCORE', width / 2, 252);

  ctx.fillStyle = '#F4F7FB';
  ctx.font = '700 104px "JetBrains Mono", monospace';
  ctx.fillText(record.totalScore.toLocaleString(), width / 2, 364);

  const rank = getRankTitle(record.totalScore);
  ctx.fillStyle = '#2EE59D';
  ctx.font = '700 38px "Space Grotesk", sans-serif';
  ctx.fillText(rank.label, width / 2, 434);

  // Par + Streak pills
  const parDiff = record.totalScore - record.dailyPar;
  const parLabel =
    parDiff >= 0 ? `BEAT PAR BY +${parDiff}` : `PAR ${record.dailyPar} (${parDiff})`;

  drawRoundedRect(ctx, 112, 514, 412, 76, 18);
  ctx.fillStyle = parDiff >= 0 ? 'rgba(46, 229, 157, 0.14)' : 'rgba(255, 176, 32, 0.14)';
  ctx.fill();
  ctx.fillStyle = parDiff >= 0 ? '#2EE59D' : '#FFB020';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText(parLabel, 112 + 206, 560);

  const lvl = getLevelProgress(xp);
  drawRoundedRect(ctx, 556, 514, 412, 76, 18);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fill();
  ctx.fillStyle = '#F4F7FB';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  const streakLabel =
    !isArchive && streak > 0 ? `🔥 ${streak}D STREAK • LV ${lvl.level}` : `LV ${lvl.level} • ${lvl.title}`;
  ctx.fillText(streakLabel.slice(0, 24), 556 + 206, 560);

  // 5 Round rows (Spoiler-free tumbler summary)
  record.roundSummaries.forEach((r, idx) => {
    const ry = 626 + idx * 108;
    const isBoss = idx === 4;
    drawRoundedRect(ctx, 112, ry, width - 224, 90, 20);
    ctx.fillStyle = isBoss ? 'rgba(255, 176, 32, 0.08)' : '#0E131C';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = isBoss ? 'rgba(255, 176, 32, 0.35)' : 'rgba(255, 255, 255, 0.07)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = isBoss ? '#FFB020' : '#F4F7FB';
    ctx.font = '700 26px "Space Grotesk", sans-serif';
    ctx.fillText(isBoss ? '👑 BOSS ROUND' : `ROUND ${idx + 1}`, 144, ry + 54);

    // 3 tumbler indicator pills (Y / M / D)
    const tones: TumblerTone[] = [r.yearTone, r.monthTone, r.dayTone];
    const tags = ['YR', 'MO', 'DY'];
    tones.forEach((t, ti) => {
      const bx = 420 + ti * 96;
      drawRoundedRect(ctx, bx, ry + 20, 80, 50, 12);
      ctx.fillStyle = toneColor(t);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#062B1D';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText(tags[ti], bx + 40, ry + 53);
    });

    ctx.textAlign = 'right';
    ctx.fillStyle = '#F4F7FB';
    ctx.font = '700 30px "JetBrains Mono", monospace';
    ctx.fillText(`${r.score} pts`, width - 144, ry + 56);
  });

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8E99B0';
  ctx.font = '500 24px "Inter", sans-serif';
  ctx.fillText('Crack the date the internet lost its mind • 2000–2026', width / 2, height - 102);

  return canvas.toDataURL('image/png');
}

export async function shareOrDownloadCard(dataUrl: string, filename: string): Promise<'shared' | 'downloaded'> {
  try {
    if (navigator?.canShare && typeof File !== 'undefined') {
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'TrendLock Scorecard',
          text: 'Crack the date the internet lost its mind!',
          files: [file],
        });
        return 'shared';
      }
    }
  } catch {
    // Fallback to download
  }

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return 'downloaded';
}

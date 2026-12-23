export function playIntroAnimation() {
  const screen = document.getElementById('intro-screen');
  const canvas = document.getElementById('intro-canvas');
  if (!screen || !canvas) return;

  const ctx = canvas.getContext('2d');
  const logo = new Image();
  logo.src = 'logo.png';

  const w = 600;
  const h = 600;
  canvas.width = w;
  canvas.height = h;

  const strokeCanvas = document.createElement('canvas');
  strokeCanvas.width = w;
  strokeCanvas.height = h;
  const sCtx = strokeCanvas.getContext('2d');
  sCtx.fillStyle = '#000000';
  sCtx.fillRect(0, 0, w, h);

  let t = 0;
  let prevBlue = null;
  let prevGold = null;
  const sparks = [];
  let animId = null;

  function animate() {
    t += 0.032; // Duración del trazo activo (~3 segundos)
    const cx = w / 2;
    const cy = h / 2;

    // 1. Trazado continuo en tiempo real (como el artista pintando el emblema en el aire)
    if (t <= Math.PI * 2.4) {
      const progress = t / (Math.PI * 2.4);
      const radius = 60 + Math.sin(progress * Math.PI) * 155;

      // Pincel principal Azul Eléctrico (trazo caligráfico ondulado)
      const bx = cx + Math.cos(t * 1.5) * radius;
      const by = cy + Math.sin(t * 2.2) * (radius * 0.78);

      // Pincel secundario Dorado (destellos internos)
      const gx = cx + Math.cos(-t * 2.0 + 1.2) * (radius * 0.65);
      const gy = cy + Math.sin(-t * 1.7) * (radius * 0.65);

      sCtx.globalCompositeOperation = 'lighter';

      if (prevBlue) {
        sCtx.beginPath();
        sCtx.moveTo(prevBlue.x, prevBlue.y);
        sCtx.lineTo(bx, by);
        sCtx.strokeStyle = 'rgba(0, 175, 255, 0.9)';
        sCtx.lineWidth = 7 + Math.sin(t * 6) * 3;
        sCtx.lineCap = 'round';
        sCtx.shadowBlur = 22;
        sCtx.shadowColor = '#00b4ff';
        sCtx.stroke();
      }

      if (prevGold) {
        sCtx.beginPath();
        sCtx.moveTo(prevGold.x, prevGold.y);
        sCtx.lineTo(gx, gy);
        sCtx.strokeStyle = 'rgba(255, 210, 90, 0.85)';
        sCtx.lineWidth = 4;
        sCtx.lineCap = 'round';
        sCtx.shadowBlur = 16;
        sCtx.shadowColor = '#ffd25a';
        sCtx.stroke();
      }

      prevBlue = { x: bx, y: by };
      prevGold = { x: gx, y: gy };

      // Chispas reales saltando desde las puntas de las linternas
      for (let i = 0; i < 3; i++) {
        sparks.push({
          x: bx,
          y: by,
          vx: (Math.random() - 0.5) * 4,
          vy: (Math.random() - 0.5) * 4,
          life: 1.0,
          gold: i === 0,
        });
      }
    }

    // 2. Renderizado en pantalla sobre negro absoluto
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    // Mostramos los trazos pintados en directo
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(strokeCanvas, 0, 0);

    // Cuando el pincel ya ha dibujado las líneas principales, el logo real de Iván se funde dentro
    if (logo.complete && t > Math.PI * 1.3) {
      const logoAlpha = Math.min(1, (t - Math.PI * 1.3) / (Math.PI * 1.2));
      ctx.globalAlpha = logoAlpha;
      ctx.drawImage(logo, 0, 0, w, h);
      ctx.globalAlpha = 1.0;
    }

    // 3. Dibujamos las puntas brillantes y chispas
    if (prevBlue && t <= Math.PI * 2.4) {
      ctx.beginPath();
      ctx.arc(prevBlue.x, prevBlue.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.life -= 0.035;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.life * 3, 0, Math.PI * 2);
      ctx.fillStyle = s.gold
        ? `rgba(255, 220, 110, ${s.life})`
        : `rgba(0, 210, 255, ${s.life})`;
      ctx.fill();
    }

    // 4. Bordes fundidos a negro puro
    ctx.globalCompositeOperation = 'source-over';
    const edgeFade = ctx.createRadialGradient(w / 2, h / 2, w * 0.34, w / 2, h / 2, w * 0.5);
    edgeFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    edgeFade.addColorStop(1, 'rgba(0, 0, 0, 1)');
    ctx.fillStyle = edgeFade;
    ctx.fillRect(0, 0, w, h);

    if (t < Math.PI * 3.4) {
      animId = requestAnimationFrame(animate);
    }
  }

  animate();

  setTimeout(() => {
    screen.classList.add('fade-out');
    setTimeout(() => {
      cancelAnimationFrame(animId);
      screen.remove();
    }, 950);
  }, 4500);
}

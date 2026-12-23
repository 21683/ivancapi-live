export function playIntroAnimation() {
  const screen = document.getElementById('intro-screen');
  const canvas = document.getElementById('intro-canvas');
  if (!screen || !canvas) return;

  const ctx = canvas.getContext('2d');
  const logo = new Image();
  logo.src = 'logo.png';

  const revealCanvas = document.createElement('canvas');
  const revealCtx = revealCanvas.getContext('2d');

  logo.onload = () => {
    const w = 600;
    const h = Math.round((logo.height / logo.width) * w) || 600;
    canvas.width = w;
    canvas.height = h;
    revealCanvas.width = w;
    revealCanvas.height = h;

    revealCtx.fillStyle = '#000000';
    revealCtx.fillRect(0, 0, w, h);

    let progress = 0;
    const sparks = [];
    let animId = null;

    function animate() {
      progress += 0.013;
      const headX = Math.min(w, progress * w);
      const waveY = h / 2 + Math.sin(progress * 16) * (h * 0.34);

      if (progress <= 1.1) {
        const grad = revealCtx.createRadialGradient(headX, waveY, 12, headX, waveY, h * 0.55);
        grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
        grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.3)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

        revealCtx.globalCompositeOperation = 'lighter';
        revealCtx.fillStyle = grad;
        revealCtx.fillRect(0, 0, w, h);

        for (let i = 0; i < 5; i++) {
          sparks.push({
            x: headX + (Math.random() - 0.5) * 24,
            y: waveY + (Math.random() - 0.5) * 45,
            vx: (Math.random() - 0.5) * 2.5,
            vy: (Math.random() - 0.5) * 2.5,
            life: 1.0,
            gold: Math.random() > 0.65,
          });
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);

      const maskedLogo = document.createElement('canvas');
      maskedLogo.width = w;
      maskedLogo.height = h;
      const mCtx = maskedLogo.getContext('2d');
      mCtx.drawImage(logo, 0, 0, w, h);
      mCtx.globalCompositeOperation = 'multiply';
      mCtx.drawImage(revealCanvas, 0, 0);

      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(maskedLogo, 0, 0);

      ctx.globalCompositeOperation = 'source-over';
      const edgeFade = ctx.createRadialGradient(w / 2, h / 2, w * 0.34, w / 2, h / 2, w * 0.5);
      edgeFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
      edgeFade.addColorStop(1, 'rgba(0, 0, 0, 1)');
      ctx.fillStyle = edgeFade;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life -= 0.032;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.life * 3.5, 0, Math.PI * 2);
        ctx.fillStyle = s.gold
          ? `rgba(255, 220, 100, ${s.life})`
          : `rgba(0, 210, 255, ${s.life})`;
        ctx.fill();
      }

      if (progress < 1.45) {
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
    }, 4200);
  };

  logo.onerror = () => {
    setTimeout(() => screen.remove(), 2000);
  };
}

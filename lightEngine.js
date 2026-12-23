
export class LightPainterEngine {
  constructor(videoEl, outputCanvas) {
    this.video = videoEl;
    this.output = outputCanvas;
    this.ctx = outputCanvas.getContext('2d', { willReadFrequently: true });

    this.baseCanvas = document.createElement('canvas');
    this.baseCtx = this.baseCanvas.getContext('2d', { willReadFrequently: true });

    this.trailCanvas = document.createElement('canvas');
    this.trailCtx = this.trailCanvas.getContext('2d', { willReadFrequently: true });

    this.currFrameCanvas = document.createElement('canvas');
    this.currFrameCtx = this.currFrameCanvas.getContext('2d', { willReadFrequently: true });

    this.isRecording = false;
    this.hasBaseFrame = false;
    this.lastPoint = null;
    this.threshold = 0.65;
    this.exposure = 0.85;
    this.persistence = 1.0;
  }

  resize(width, height) {
    [this.output, this.baseCanvas, this.trailCanvas, this.currFrameCanvas].forEach((c) => {
      c.width = width;
      c.height = height;
    });
    this.clearTrails();
  }

  clearTrails() {
    this.trailCtx.fillStyle = '#000000';
    this.trailCtx.fillRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
    this.lastPoint = null;
  }

  startSession() {
    this.hasBaseFrame = false;
    this.lastPoint = null;
    this.clearTrails();
    this.isRecording = true;
  }

  stopSession() {
    this.isRecording = false;
    this.lastPoint = null;
  }

  processFrame() {
    if (this.video.readyState < 2) return;
    const w = this.output.width;
    const h = this.output.height;

    this.currFrameCtx.filter = `brightness(${this.exposure})`;
    this.currFrameCtx.drawImage(this.video, 0, 0, w, h);
    this.currFrameCtx.filter = 'none';

    if (this.isRecording && !this.hasBaseFrame) {
      this.baseCtx.drawImage(this.currFrameCanvas, 0, 0);
      this.hasBaseFrame = true;
    }

    if (this.isRecording && this.hasBaseFrame) {
      const liveData = this.currFrameCtx.getImageData(0, 0, w, h).data;
      const baseData = this.baseCtx.getImageData(0, 0, w, h).data;

      const lightLayer = this.currFrameCtx.createImageData(w, h);
      const out = lightLayer.data;

      const minPeak = 135 + this.threshold * 110;
      const minJump = 40 + this.threshold * 80;

      let sumX = 0, sumY = 0, sumWeight = 0;
      let sumR = 0, sumG = 0, sumB = 0;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const r = liveData[i];
          const g = liveData[i + 1];
          const b = liveData[i + 2];

          const maxVal = Math.max(r, g, b);
          const baseMax = Math.max(baseData[i], baseData[i + 1], baseData[i + 2]);
          const jump = maxVal - baseMax;

          if (maxVal >= minPeak && jump >= minJump) {
            // Suavizado progresivo para conservar textura y color sin quemar en blanco plano
            const intensity = Math.min(1, (maxVal - minPeak + 35) / 80);
            out[i] = r * intensity;
            out[i + 1] = g * intensity;
            out[i + 2] = b * intensity;
            out[i + 3] = 255;

            sumX += x * intensity;
            sumY += y * intensity;
            sumR += r * intensity;
            sumG += g * intensity;
            sumB += b * intensity;
            sumWeight += intensity;
          } else {
            out[i] = 0;
            out[i + 1] = 0;
            out[i + 2] = 0;
            out[i + 3] = 255;
          }
        }
      }

      if (this.persistence < 1.0) {
        this.trailCtx.globalCompositeOperation = 'source-over';
        this.trailCtx.fillStyle = `rgba(0, 0, 0, ${1 - this.persistence})`;
        this.trailCtx.fillRect(0, 0, w, h);
      }

      // 1. Pintamos la textura real capturada en este fotograma
      const tempLayer = document.createElement('canvas');
      tempLayer.width = w;
      tempLayer.height = h;
      tempLayer.getContext('2d').putImageData(lightLayer, 0, 0);

      this.trailCtx.globalCompositeOperation = 'lighten';
      this.trailCtx.drawImage(tempLayer, 0, 0);

      // 2. INTERPOLACIÓN CONTINUA: Unimos el punto anterior con el actual para eliminar los puntos sueltos
      if (sumWeight > 4) {
        const cx = sumX / sumWeight;
        const cy = sumY / sumWeight;
        const avgR = Math.round(sumR / sumWeight);
        const avgG = Math.round(sumG / sumWeight);
        const avgB = Math.round(sumB / sumWeight);
        const brushRadius = Math.max(4, Math.min(26, Math.sqrt(sumWeight) * 0.75));

        if (this.lastPoint) {
          const dist = Math.hypot(cx - this.lastPoint.x, cy - this.lastPoint.y);
          // Solo unimos si el movimiento es continuo (evita líneas rectas si apagas y enciendes en otro lado)
          if (dist < w * 0.35) {
            this.trailCtx.beginPath();
            this.trailCtx.moveTo(this.lastPoint.x, this.lastPoint.y);
            this.trailCtx.lineTo(cx, cy);
            this.trailCtx.strokeStyle = `rgba(${avgR}, ${avgG}, ${avgB}, 0.92)`;
            this.trailCtx.lineWidth = brushRadius * 1.4;
            this.trailCtx.lineCap = 'round';
            this.trailCtx.shadowBlur = brushRadius * 0.8;
            this.trailCtx.shadowColor = `rgb(${avgR}, ${avgG}, ${avgB})`;
            this.trailCtx.stroke();
            this.trailCtx.shadowBlur = 0;
          }
        }
        this.lastPoint = { x: cx, y: cy };
      } else {
        // Si se apaga la luz, cortamos el trazo para empezar uno nuevo después
        this.lastPoint = null;
      }
    }

    // Vídeo en vivo + trazas continuas encima
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.drawImage(this.currFrameCanvas, 0, 0);

    if (this.isRecording || this.hasBaseFrame) {
      this.ctx.globalCompositeOperation = 'lighten';
      this.ctx.drawImage(this.trailCanvas, 0, 0);
    }
  }

  generateFinalPhotoDataUrl() {
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = this.output.width;
    finalCanvas.height = this.output.height;
    const fCtx = finalCanvas.getContext('2d');

    fCtx.drawImage(this.baseCanvas, 0, 0);
    fCtx.globalCompositeOperation = 'lighten';
    fCtx.drawImage(this.trailCanvas, 0, 0);

    return finalCanvas.toDataURL('image/png');
  }
}

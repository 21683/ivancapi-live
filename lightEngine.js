
export class LightPainterEngine {
  constructor(videoEl, outputCanvas) {
    this.video = videoEl;
    this.output = outputCanvas;
    this.ctx = outputCanvas.getContext('2d', { willReadFrequently: true });

    this.baseCanvas = document.createElement('canvas');
    this.baseCtx = this.baseCanvas.getContext('2d', { willReadFrequently: true });

    this.trailCanvas = document.createElement('canvas');
    this.trailCtx = this.trailCanvas.getContext('2d', { willReadFrequently: true });

    this.prevFrameCanvas = document.createElement('canvas');
    this.prevFrameCtx = this.prevFrameCanvas.getContext('2d', { willReadFrequently: true });

    this.currFrameCanvas = document.createElement('canvas');
    this.currFrameCtx = this.currFrameCanvas.getContext('2d', { willReadFrequently: true });

    this.isRecording = false;
    this.hasBaseFrame = false;
    this.hasPrevFrame = false;
    this.threshold = 0.65;
    this.exposure = 0.85;
    this.persistence = 1.0;
  }

  resize(width, height) {
    [
      this.output,
      this.baseCanvas,
      this.trailCanvas,
      this.prevFrameCanvas,
      this.currFrameCanvas,
    ].forEach((c) => {
      c.width = width;
      c.height = height;
    });
    this.clearTrails();
  }

  clearTrails() {
    this.trailCtx.fillStyle = '#000000';
    this.trailCtx.fillRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
    this.hasPrevFrame = false;
  }

  startSession() {
    this.hasBaseFrame = false;
    this.hasPrevFrame = false;
    this.clearTrails();
    this.isRecording = true;
  }

  stopSession() {
    this.isRecording = false;
  }

  // Extrae únicamente los focos de luz pura (linternas, LEDs, tubos) eliminando al artista
  extractPureLightMask(sourceCanvas, baseData) {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const sCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
    const frameData = sCtx.getImageData(0, 0, w, h);
    const data = frameData.data;
    const base = baseData.data;

    // Umbral calibrado para luces reales (130 a 245)
    const minPeak = 130 + this.threshold * 115;
    const minJump = 35 + this.threshold * 85;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const maxVal = Math.max(r, g, b);
      const baseMax = Math.max(base[i], base[i + 1], base[i + 2]);
      const jump = maxVal - baseMax;

      if (maxVal >= minPeak && jump >= minJump) {
        // Conservamos el color y textura exactos de la herramienta de luz
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        data[i + 3] = 255;
      } else {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 255;
      }
    }

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = w;
    maskCanvas.height = h;
    maskCanvas.getContext('2d').putImageData(frameData, 0, 0);
    return maskCanvas;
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
      const baseData = this.baseCtx.getImageData(0, 0, w, h);
      const currMask = this.extractPureLightMask(this.currFrameCanvas, baseData);

      if (this.persistence < 1.0) {
        this.trailCtx.globalCompositeOperation = 'source-over';
        this.trailCtx.fillStyle = `rgba(0, 0, 0, ${1 - this.persistence})`;
        this.trailCtx.fillRect(0, 0, w, h);
      }

      this.trailCtx.globalCompositeOperation = 'lighten';

      // Pintamos el foco actual
      this.trailCtx.drawImage(currMask, 0, 0);

      // Interpolación sub-fotograma: si hay fotograma anterior, rellenamos el hueco
      // entre la posición anterior y la nueva para crear cintas continuas sin saltos
      if (this.hasPrevFrame) {
        const steps = 6;
        for (let s = 1; s < steps; s++) {
          const alpha = s / steps;
          this.trailCtx.globalAlpha = 0.55;
          // Mezcla intermedia con ligero desenfoque direccional
          this.trailCtx.filter = 'blur(1.5px)';
          this.trailCtx.drawImage(this.prevFrameCanvas, 0, 0);
          this.trailCtx.drawImage(currMask, 0, 0);
          this.trailCtx.filter = 'none';
          this.trailCtx.globalAlpha = 1.0;
        }
      }

      this.prevFrameCtx.clearRect(0, 0, w, h);
      this.prevFrameCtx.drawImage(currMask, 0, 0);
      this.hasPrevFrame = true;
    }

    // Renderizado en pantalla: Artista moviéndose en tiempo real + Trazas continuas encima
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.drawImage(this.currFrameCanvas, 0, 0);

    if (this.isRecording || this.hasBaseFrame) {
      this.ctx.globalCompositeOperation = 'screen';
      this.ctx.drawImage(this.trailCanvas, 0, 0);
    }
  }

  // Foto final limpia: Escena inicial + Trazas puras (el artista desaparece)
  generateFinalPhotoDataUrl() {
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = this.output.width;
    finalCanvas.height = this.output.height;
    const fCtx = finalCanvas.getContext('2d');

    fCtx.drawImage(this.baseCanvas, 0, 0);
    fCtx.globalCompositeOperation = 'screen';
    fCtx.drawImage(this.trailCanvas, 0, 0);

    return finalCanvas.toDataURL('image/png');
  }
}

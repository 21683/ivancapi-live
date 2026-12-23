import { playIntroAnimation } from './intro.js';
import { LightPainterEngine } from './lightEngine.js';
import { SessionRecorder, triggerDownload } from './recorder.js';

// Lanzamos la animación inicial con el logo de Ivancapi
playIntroAnimation();

const video = document.getElementById('camera-video');
const canvas = document.getElementById('output-canvas');
const placeholder = document.getElementById('placeholder');

const engine = new LightPainterEngine(video, canvas);
const recorder = new SessionRecorder(canvas);

let stream = null;
let animId = null;
let lastPhotoUrl = null;
let lastVideo = null;
const galleryItems = [];

const btnCamera = document.getElementById('btn-camera');
const btnRecord = document.getElementById('btn-record');
const btnStop = document.getElementById('btn-stop');
const btnClear = document.getElementById('btn-clear');
const btnGallery = document.getElementById('btn-gallery');
const recIndicator = document.getElementById('rec-indicator');

// 1. Activar / Apagar cámara
btnCamera.addEventListener('click', async () => {
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
    cancelAnimationFrame(animId);
    placeholder.classList.remove('hidden');
    btnCamera.textContent = 'ACTIVAR CÁMARA';
    btnRecord.disabled = true;
    btnClear.disabled = true;
    return;
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
    // Bloqueo de exposición y balance de blancos en el sensor físico (si el móvil lo soporta)
    const [track] = stream.getVideoTracks();
    const capabilities = track.getCapabilities ? track.getCapabilities() : {};
    const advancedConstraints = {};
    if (capabilities.exposureMode && capabilities.exposureMode.includes('manual')) {
      advancedConstraints.exposureMode = 'manual';
    }
    if (capabilities.whiteBalanceMode && capabilities.whiteBalanceMode.includes('manual')) {
      advancedConstraints.whiteBalanceMode = 'manual';
    }
    if (capabilities.exposureCompensation) {
      advancedConstraints.exposureCompensation = Math.max(capabilities.exposureCompensation.min, -1.5);
    }
    if (Object.keys(advancedConstraints).length > 0) {
      track.applyConstraints({ advanced: [advancedConstraints] }).catch(() => {});
    }


    engine.resize(video.videoWidth || 720, video.videoHeight || 1280);
    placeholder.classList.add('hidden');
    btnCamera.textContent = 'APAGAR CÁMARA';
    btnRecord.disabled = false;
    btnClear.disabled = false;

    const loop = () => {
      engine.processFrame();
      animId = requestAnimationFrame(loop);
    };
    loop();
  } catch (err) {
    alert('No se pudo acceder a la cámara: ' + err.message);
  }
});

// 2. Grabar proceso + trazas
btnRecord.addEventListener('click', () => {
  engine.startSession();
  recorder.start();
  btnRecord.classList.add('hidden');
  btnStop.classList.remove('hidden');
  recIndicator.classList.remove('hidden');
});

// 3. Detener y mostrar ventana de guardar
btnStop.addEventListener('click', async () => {
  engine.stopSession();
  lastVideo = await recorder.stop();
  lastPhotoUrl = engine.generateFinalPhotoDataUrl();

  btnStop.classList.add('hidden');
  btnRecord.classList.remove('hidden');
  recIndicator.classList.add('hidden');

  galleryItems.unshift({ photoUrl: lastPhotoUrl, video: lastVideo });
  document.getElementById('gallery-count').textContent = galleryItems.length;
  document.getElementById('export-modal').classList.remove('hidden');
});

// 4. Limpiar trazas
btnClear.addEventListener('click', () => engine.clearTrails());

// Submenú de ajustes
const drawer = document.getElementById('settings-drawer');
document.getElementById('btn-menu').addEventListener('click', () => drawer.classList.toggle('hidden'));
document.getElementById('btn-close-menu').addEventListener('click', () => drawer.classList.add('hidden'));

document.getElementById('input-threshold').addEventListener('input', (e) => {
  engine.threshold = e.target.value / 100;
  document.getElementById('val-threshold').textContent = `${e.target.value}%`;
});
document.getElementById('input-exposure').addEventListener('input', (e) => {
  engine.exposure = e.target.value / 100;
  document.getElementById('val-exposure').textContent = `${e.target.value}%`;
});
document.getElementById('input-persistence').addEventListener('input', (e) => {
  engine.persistence = e.target.value / 100;
  document.getElementById('val-persistence').textContent = `${e.target.value}%`;
});

// Modal de exportación (Foto, Vídeo o Ambos)
const exportModal = document.getElementById('export-modal');
document.getElementById('btn-save-photo').addEventListener('click', () => {
  triggerDownload(lastPhotoUrl, `ivancapi_foto_${Date.now()}.png`);
});
document.getElementById('btn-save-video').addEventListener('click', () => {
  triggerDownload(lastVideo.url, `ivancapi_proceso_${Date.now()}.${lastVideo.ext}`);
});
document.getElementById('btn-save-both').addEventListener('click', () => {
  triggerDownload(lastPhotoUrl, `ivancapi_foto_${Date.now()}.png`);
  setTimeout(() => triggerDownload(lastVideo.url, `ivancapi_proceso_${Date.now()}.${lastVideo.ext}`), 400);
});
document.getElementById('btn-discard').addEventListener('click', () => exportModal.classList.add('hidden'));

// 5. Galería interna
const galleryModal = document.getElementById('gallery-modal');
btnGallery.addEventListener('click', () => {
  const list = document.getElementById('gallery-list');
  list.innerHTML = galleryItems.length ? '' : '<p>Aún no has grabado ninguna sesión.</p>';
  galleryItems.forEach((item, idx) => {
    const div = document.createElement('div');
    div.className = 'gallery-item';
    div.innerHTML = `
      <p><strong>Sesión #${galleryItems.length - idx}</strong></p>
      <img src="${item.photoUrl}" alt="Resultado final" />
      <video src="${item.video.url}" controls playsinline></video>
    `;
    list.appendChild(div);
  });
  galleryModal.classList.remove('hidden');
});
document.getElementById('btn-close-gallery').addEventListener('click', () => galleryModal.classList.add('hidden'));
// Registro del Service Worker para caché y modo App instalable
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

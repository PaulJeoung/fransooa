// 앱 전체에서 AudioContext 1개를 공유하는 효과음 모듈 + 소리 설정
import { reactive, watch } from 'vue';

// --- 소리 설정 (배경음악 / 효과음 켜고 끄기, 기기에 저장) ---
const STORAGE_KEY = 'fransooa.sound';

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    return { bgm: saved.bgm !== false, sfx: saved.sfx !== false };
  } catch (e) {
    return { bgm: true, sfx: true };
  }
}

export const soundSettings = reactive(loadSettings());

watch(soundSettings, (s) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ bgm: s.bgm, sfx: s.sfx }));
  } catch (e) {}
});

// --- AudioContext ---
let audioCtx = null;

export function getAudioContext() {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    // 앱이 백그라운드에 있을 때는 깨우지 않음
    if (audioCtx.state === 'suspended' && !document.hidden) {
      audioCtx.resume();
    }
    return audioCtx;
  } catch (e) {
    return null;
  }
}

// 첫 터치 직후처럼 재생 전에 잠금 해제를 기다려야 할 때 사용
export async function resumeAudio() {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended' && !document.hidden) {
    try {
      await ctx.resume();
    } catch (e) {}
  }
  return ctx;
}

// 앱이 백그라운드로 가면 모든 Web Audio 소리 정지, 돌아오면 재개
document.addEventListener('visibilitychange', () => {
  if (!audioCtx) return;
  if (document.hidden) {
    audioCtx.suspend().catch(() => {});
  } else {
    audioCtx.resume().catch(() => {});
  }
});

// 음 하나를 지정한 출력(destination)에 예약 (효과음/배경음악 공용)
export function scheduleTone(ctx, destination, {
  freq,
  endFreq = null,
  type = 'sine',
  volume = 0.2,
  endVolume = 0.01,
  duration = 0.1
}, when = ctx.currentTime) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, when + duration);
  }

  gain.gain.setValueAtTime(volume, when);
  gain.gain.exponentialRampToValueAtTime(endVolume, when + duration);

  osc.connect(gain);
  gain.connect(destination);
  osc.start(when);
  osc.stop(when + duration);
}

// 단음 재생 (효과음): endFreq가 있으면 duration 동안 주파수를 끌어올리거나 내린다
export function playNote(options) {
  if (!soundSettings.sfx || document.hidden) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, ctx.destination, options);
  } catch (e) {}
}

// 연속음 재생: timing이 숫자면 음 사이 간격(ms), 배열이면 음별 시작 시각(ms)
export function playNotes(freqs, timing, options = {}) {
  freqs.forEach((freq, idx) => {
    const delay = Array.isArray(timing) ? timing[idx] : idx * timing;
    setTimeout(() => playNote({ ...options, freq }), delay);
  });
}

// --- 공통 효과음 세트 ---
const CHIME = { type: 'triangle', volume: 0.15, duration: 0.12 };

export const sfx = {
  // 일반 버튼
  tap: () => playNote({ freq: 880, endFreq: 1320, volume: 0.12, duration: 0.06 }),
  // 메뉴 열기 / 닫기
  menuOpen: () => playNotes([523.25, 783.99], 60, CHIME),
  menuClose: () => playNotes([783.99, 523.25], 60, CHIME),
  // 정답 / 오답 / 축하
  correct: () => playNotes([659.25, 987.77], 90, { type: 'triangle', volume: 0.2, duration: 0.18 }),
  wrong: () => playNote({ freq: 300, endFreq: 220, volume: 0.15, duration: 0.2 }),
  cheer: () => playNotes([523.25, 659.25, 783.99, 1046.50], 90, { type: 'triangle', volume: 0.22, duration: 0.25 })
};

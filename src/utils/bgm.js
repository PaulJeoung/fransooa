// 배경음악 플레이어: 화면별 곡을 하나만 재생 (mp3 파일 또는 Web Audio 신스 멜로디)
import { watch } from 'vue';
import { getAudioContext, scheduleTone, soundSettings } from './audio.js';

// 음이름 → 주파수 (예: 'C5', 'F#4')
const SEMITONE = { C: -9, 'C#': -8, D: -7, 'D#': -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, A: 0, 'A#': 1, B: 2 };
function hz(note) {
  const [, name, octave] = note.match(/^([A-G]#?)(\d)$/);
  return 440 * Math.pow(2, (SEMITONE[name] + (Number(octave) - 4) * 12) / 12);
}

// 'C5:1 E5:0.5 -:1' 형태(음:박자, '-'는 쉼표)를 [[주파수|null, 박자], ...]로 변환
function seq(text) {
  return text.trim().split(/\s+/).map(token => {
    const [note, beats] = token.split(':');
    return [note === '-' ? null : hz(note), Number(beats)];
  });
}

// --- 곡 데이터 ---
// legato: 음 길이 비율(1에 가까울수록 부드럽게 이어짐)
const TRACKS = {
  home: { file: '/assets/sounds/rhythm_loop.mp3', volume: 0.4 },

  // 느리고 포근한 오르골
  calm: {
    bpm: 84,
    legato: 0.95,
    voices: [
      {
        type: 'triangle', volume: 0.06,
        notes: seq(`E5:1 G5:1 C6:1 G5:1  A5:1 G5:1 E5:2  F5:1 A5:1 G5:1 E5:1  D5:3 -:1
                    E5:1 G5:1 C6:1 B5:1  A5:1 C6:1 G5:2  F5:1 E5:1 D5:1 B4:1  C5:3 -:1`)
      },
      {
        type: 'sine', volume: 0.045,
        notes: seq('C3:4 F3:4 F3:2 G3:2 G3:4 C3:4 F3:4 G3:4 C3:4')
      }
    ]
  },

  // 통통 튀는 4박자
  bouncy: {
    bpm: 120,
    legato: 0.6,
    voices: [
      {
        type: 'triangle', volume: 0.05,
        notes: seq(`C5:0.5 E5:0.5 G5:0.5 E5:0.5 C5:0.5 E5:0.5 G5:1  A5:0.5 G5:0.5 F5:0.5 E5:0.5 D5:1 -:1
                    B4:0.5 D5:0.5 F5:0.5 D5:0.5 B4:0.5 D5:0.5 F5:1  E5:0.5 D5:0.5 C5:0.5 D5:0.5 C5:1 -:1`)
      },
      {
        type: 'sine', volume: 0.045,
        notes: seq('C3:1 G3:1 C3:1 G3:1  F3:1 C4:1 G3:1 G3:1  G3:1 D3:1 G3:1 D3:1  C3:1 G3:1 C3:2')
      }
    ]
  },

  // 빠르고 신나는 대결 음악
  battle: {
    bpm: 150,
    legato: 0.5,
    voices: [
      {
        type: 'triangle', volume: 0.045,
        notes: seq(`A4:0.5 A4:0.5 C5:0.5 A4:0.5 E5:1 D5:1  C5:0.5 C5:0.5 D5:0.5 C5:0.5 B4:1 G4:1
                    A4:0.5 A4:0.5 C5:0.5 A4:0.5 E5:0.5 F5:0.5 G5:1  E5:0.5 D5:0.5 C5:0.5 B4:0.5 A4:2`)
      },
      {
        type: 'sine', volume: 0.05,
        notes: seq(`A2:0.5 A3:0.5 A2:0.5 A3:0.5 A2:0.5 A3:0.5 A2:0.5 A3:0.5
                    F2:0.5 F3:0.5 F2:0.5 F3:0.5 F2:0.5 F3:0.5 F2:0.5 F3:0.5
                    G2:0.5 G3:0.5 G2:0.5 G3:0.5 G2:0.5 G3:0.5 G2:0.5 G3:0.5
                    E2:0.5 E3:0.5 E2:0.5 E3:0.5 E2:0.5 E3:0.5 E2:0.5 E3:0.5`)
      }
    ]
  }
};

// --- 재생 상태 ---
let desiredTrack = null;   // 현재 화면이 원하는 곡
let playingTrack = null;   // 실제로 재생 중인 곡
let fileAudio = null;      // mp3 재생기
let synth = null;          // { timer, gain, voices: [{ idx, nextTime }] }

const LOOKAHEAD_SEC = 0.3;
const FADE_SEC = 0.4;

function stopCurrent() {
  if (fileAudio) {
    fileAudio.pause();
  }
  if (synth) {
    const ctx = getAudioContext();
    clearInterval(synth.timer);
    if (ctx) {
      const g = synth.gain;
      g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + FADE_SEC);
      setTimeout(() => g.disconnect(), FADE_SEC * 1000 + 100);
    }
    synth = null;
  }
  playingTrack = null;
}

function startFile(track) {
  if (!fileAudio || fileAudio.dataset.src !== track.file) {
    fileAudio = new Audio(track.file);
    fileAudio.dataset.src = track.file;
    fileAudio.loop = true;
  }
  fileAudio.volume = track.volume;
  // 첫 터치 전에는 거부될 수 있음 → unlock 시 재시도
  fileAudio.play().catch(() => {
    if (playingTrack === desiredTrack) playingTrack = null;
  });
}

function startSynth(track) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE_SEC);
  gain.connect(ctx.destination);

  const spb = 60 / track.bpm;
  const start = ctx.currentTime + 0.05;
  const voices = track.voices.map(() => ({ idx: 0, nextTime: start }));

  function tick() {
    if (ctx.state !== 'running') return;
    const horizon = ctx.currentTime + LOOKAHEAD_SEC;
    track.voices.forEach((voice, v) => {
      const state = voices[v];
      // 일시정지 등으로 많이 밀렸으면 현재 시점으로 당김
      if (state.nextTime < ctx.currentTime - 0.5) state.nextTime = ctx.currentTime + 0.05;
      while (state.nextTime < horizon) {
        const [freq, beats] = voice.notes[state.idx];
        const length = beats * spb;
        if (freq) {
          scheduleTone(ctx, gain, {
            freq,
            type: voice.type,
            volume: voice.volume,
            endVolume: 0.0005,
            duration: Math.max(0.08, length * track.legato)
          }, state.nextTime);
        }
        state.nextTime += length;
        state.idx = (state.idx + 1) % voice.notes.length;
      }
    });
  }

  tick();
  synth = { timer: setInterval(tick, 100), gain, voices };
}

// 설정·화면 상태에 맞춰 재생/정지
function refresh() {
  const want = soundSettings.bgm && !document.hidden ? desiredTrack : null;
  if (want === playingTrack) return;

  stopCurrent();
  if (!want) return;

  const track = TRACKS[want];
  if (!track) return;
  playingTrack = want;
  if (track.file) startFile(track);
  else startSynth(track);
}

// 화면 전환 시 호출: 곡 이름 또는 null(무음)
export function setBgm(name) {
  desiredTrack = name || null;
  refresh();
}

// 첫 터치 시 재생 잠금 해제 (브라우저 자동재생 정책)
function unlock() {
  getAudioContext(); // 신스 곡: AudioContext 깨우기
  if (playingTrack && TRACKS[playingTrack].file && fileAudio?.paused) {
    fileAudio.play().catch(() => {}); // mp3 곡: 거부됐던 재생 재시도
  }
  refresh();
}
window.addEventListener('pointerdown', unlock);

watch(() => soundSettings.bgm, refresh);
document.addEventListener('visibilitychange', refresh);

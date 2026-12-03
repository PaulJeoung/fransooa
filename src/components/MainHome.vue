<script setup>
import { ref, computed } from 'vue';
import { playNote, soundSettings, sfx } from '../utils/audio.js';
import { FRIENDS } from '../assets/friends.js';
import AppIcon from './AppIcon.vue';
import DeveloperInfo from './DeveloperInfo.vue';

const showInfo = ref(false);

function openInfo() {
  sfx.tap();
  showInfo.value = true;
}

const friendImage = (group, id) => FRIENDS[group].find(f => f.id === id).image;

const characters = ref([
  { id: 'penguin', image: friendImage('animal', 'penguin'), bubble: '같이 놀자!', bubbleIcon: 'snowflake', color: '#0984e3' },
  { id: 'melon', image: friendImage('fruit', 'watermelon'), bubble: '신나게 놀아요!', bubbleIcon: 'notes', color: '#ff7675' },
  { id: 'rabbit', image: friendImage('animal', 'rabbit'), bubble: '깡총깡총 뛰어요!', bubbleIcon: 'blossom', color: '#00b894' },
  { id: 'dino', image: friendImage('dino', 'trex'), bubble: '안녕 친구들!', bubbleIcon: 'sparkle', color: '#e84393' }
]);

const activeCard = ref(null);
const sparkles = ref([]);

// --- 배경음악 켜기/끄기 (재생은 utils/bgm.js가 담당, 메뉴 토글과 같은 설정) ---
const isBgmPlaying = computed(() => soundSettings.bgm);

function toggleBgm() {
  soundSettings.bgm = !soundSettings.bgm;
}

// --- Web Audio 효과음 ---
function playPopSound() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  const note = notes[Math.floor(Math.random() * notes.length)];
  playNote({ freq: note, endFreq: note * 1.3, volume: 0.2, duration: 0.12 });
}

function triggerInteraction(char, event) {
  playPopSound();
  activeCard.value = char.id;

  const clientX = event.clientX || (event.touches && event.touches[0]?.clientX) || window.innerWidth / 2;
  const clientY = event.clientY || (event.touches && event.touches[0]?.clientY) || window.innerHeight / 2;

  const icons = ['sparkle', 'star', 'heart', 'balloon', 'party'];
  const newSparkles = Array.from({ length: 5 }).map(() => ({
    id: Math.random(),
    icon: icons[Math.floor(Math.random() * icons.length)],
    x: clientX,
    y: clientY,
    tx: `${(Math.random() - 0.5) * 140}px`,
    ty: `${(Math.random() - 0.5) * 140}px`
  }));

  sparkles.value.push(...newSparkles);

  setTimeout(() => {
    activeCard.value = null;
  }, 1200);

  setTimeout(() => {
    sparkles.value = sparkles.value.filter(s => !newSparkles.includes(s));
  }, 600);
}
</script>

<template>
  <div class="home-screen">
    <!-- 배경 오버레이 -->
    <div class="bg-overlay"></div>

    <!-- BGM 토글 버튼 -->
    <button
      class="bgm-toggle-btn"
      :class="{ 'bgm-off': !isBgmPlaying }"
      aria-label="배경음악 켜기/끄기"
      @click="toggleBgm"
    >
      <svg v-if="isBgmPlaying" class="bgm-icon" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
      </svg>
      <svg v-else class="bgm-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" fill="currentColor" />
        <circle cx="18" cy="16" r="3" fill="currentColor" />
        <line x1="2" y1="2" x2="22" y2="22" stroke="#ff4757" stroke-width="3" />
      </svg>
    </button>

    <!-- 개발자 정보 버튼 -->
    <button class="info-btn" aria-label="개발자 정보" @click="openInfo">
      <AppIcon name="info" />
    </button>
    <DeveloperInfo v-if="showInfo" @close="showInfo = false" />

    <!-- 중앙/상단 메인 컨텐츠 영역 -->
    <main class="main-content">
      <!-- 메인 타이틀 박스 -->
      <div class="title-container">
        <span class="rainbow-badge"><AppIcon name="tent" /> fransooa`s playground <AppIcon name="tent" /></span>
        <h1 class="main-title">우리 같이 놀아요~</h1>
      </div>

      <!-- 인터랙티브 캐릭터 카드 리스트 -->
      <div class="char-showcase">
        <div
          v-for="char in characters"
          :key="char.id"
          class="char-card"
          :class="{ 'card-active': activeCard === char.id }"
          :style="{ '--theme-color': char.color }"
          @pointerdown="triggerInteraction(char, $event)"
        >
          <span class="card-icon"><img :src="char.image" alt="" class="card-img" draggable="false" /></span>

          <Transition name="bubble-pop">
            <div v-if="activeCard === char.id" class="speech-bubble">
              {{ char.bubble }} <AppIcon :name="char.bubbleIcon" />
            </div>
          </Transition>
        </div>
      </div>
    </main>

    <!-- 별가루 파티클 -->
    <div
      v-for="sparkle in sparkles"
      :key="sparkle.id"
      class="sparkle-particle"
      :style="{
        left: sparkle.x + 'px',
        top: sparkle.y + 'px',
        '--tx': sparkle.tx,
        '--ty': sparkle.ty
      }"
    >
      <AppIcon :name="sparkle.icon" />
    </div>
  </div>
</template>

<style scoped>
/* 기본 가로 방향 배경 */
.home-screen {
  position: relative;
  width: 100vw;
  height: 100vh;
  background-image: url('/images/main_horizon.png');
  background-size: cover;
  background-position: center bottom;
  background-repeat: no-repeat;
  display: flex;
  justify-content: center;
  align-items: flex-start; /* 상단 여백을 일정하게 유지 */
  padding-top: max(16px, env(safe-area-inset-top));
  box-sizing: border-box;
  overflow: hidden;
  touch-action: manipulation;
}

.bg-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: radial-gradient(circle at center, rgba(255, 255, 255, 0.2) 0%, rgba(0, 0, 0, 0.15) 100%);
  pointer-events: none;
}

/* FloatingSnb 위에 배치되는 BGM 버튼 */
.bgm-toggle-btn {
  position: fixed;
  left: 20px;
  bottom: 96px;
  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: #1dd1a1;
  color: #ffffff;
  border: 4px solid #ffffff;
  display: flex;
  justify-content: center;
  align-items: center;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25);
  cursor: pointer;
  z-index: 500;
  transition: transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275), background-color 0.2s;
}

.bgm-toggle-btn:active {
  transform: scale(0.92);
}

.bgm-toggle-btn.bgm-off {
  background: #8395a7;
}

.bgm-icon {
  width: 28px;
  height: 28px;
}

/* 개발자 정보 버튼 (우측 상단) */
.info-btn {
  position: fixed;
  top: max(12px, env(safe-area-inset-top));
  right: max(12px, env(safe-area-inset-right));
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.85);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
  font-size: 30px;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  z-index: 500;
}

.info-btn:active {
  transform: scale(0.92);
}

/* 
  ✨ 핵심: 메인 콘텐츠 래퍼
  - margin-bottom: 500px 제거
  - 화면 상단에서 컴팩트하게 하나로 뭉치도록 구성
*/
.main-content {
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  max-width: 95vw;
}

/* 상단 타이틀 컨테이너 */
.title-container {
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(8px);
  border: 3px solid #ffffff;
  padding: 8px 22px;
  border-radius: 30px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.15), inset 0 2px 0 rgba(255, 255, 255, 0.8);
  animation: floatTitle 3s ease-in-out infinite alternate;
  display: flex;
  flex-direction: column;
  align-items: center;
}

@keyframes floatTitle {
  0% { transform: translateY(0); }
  100% { transform: translateY(-5px); }
}

.rainbow-badge {
  display: inline-block;
  background: linear-gradient(90deg, #ff7675, #fdcb6e, #55efc4, #74b9ff, #a29bfe);
  color: #2d3436;
  font-size: 12px;
  font-weight: 900;
  padding: 3px 12px;
  border-radius: 999px;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
  white-space: nowrap;
}

.main-title {
  font-size: clamp(20px, 4vw, 32px);
  font-weight: 900;
  color: #17a0df;
  text-align: center;
  letter-spacing: -0.5px;
  text-shadow: 2px 2px 0 #ffffff, 3px 3px 0 #ffeaa7;
  margin: 4px 0 2px 0;
  white-space: nowrap;
}

/* 캐릭터 카드 리스트 */
.char-showcase {
  display: flex;
  flex-wrap: nowrap;
  justify-content: center;
  align-items: center;
  gap: 12px;
}

.char-card {
  position: relative;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(4px);
  width: 58px;
  height: 58px;
  border-radius: 20px;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.15), 0 3px 0 var(--theme-color);
  border: 3px solid #ffffff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  user-select: none;
  transition: transform 0.15s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

.char-card:hover {
  transform: translateY(-3px) scale(1.06);
}

.char-card:active,
.card-active {
  transform: scale(0.92) !important;
}

.card-icon {
  font-size: 30px;
  line-height: 1;
}

/* 캐릭터 이미지는 기존 이모지보다 살짝 크게 (글자 크기 기준) */
.card-img {
  display: block;
  width: 1.5em;
  height: 1.5em;
  object-fit: contain;
  pointer-events: none;
}

/* 말풍선 */
.speech-bubble {
  position: absolute;
  bottom: -46px; /* 가로 모드 상단 배치 시 말풍선이 화면 밖으로 나가지 않도록 아래 방향으로 노출 */
  left: 50%;
  transform: translateX(-50%);
  background: #2d3436;
  color: #ffffff;
  font-size: 14px;
  font-weight: 800;
  padding: 6px 12px;
  border-radius: 14px;
  white-space: nowrap;
  box-shadow: 0 6px 12px rgba(0, 0, 0, 0.25);
  pointer-events: none;
  z-index: 50;
}

.speech-bubble::after {
  content: '';
  position: absolute;
  top: -6px;
  left: 50%;
  transform: translateX(-50%);
  border-width: 0 6px 6px;
  border-style: solid;
  border-color: transparent transparent #2d3436;
}

.bubble-pop-enter-active,
.bubble-pop-leave-active {
  transition: all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}
.bubble-pop-enter-from,
.bubble-pop-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px) scale(0.7);
}

/* 별가루 파티클 */
.sparkle-particle {
  position: fixed;
  font-size: 22px;
  pointer-events: none;
  z-index: 9999;
  animation: burst 0.6s ease-out forwards;
}

@keyframes burst {
  0% {
    transform: translate(-50%, -50%) scale(0.3);
    opacity: 1;
  }
  100% {
    transform: translate(calc(-50% + var(--tx)), calc(-50% + var(--ty))) scale(1.3);
    opacity: 0;
  }
}

/* 📱 1. 가로 모드 (데스크톱, 태블릿 가로, 모바일 가로) */
@media (orientation: landscape) {
  .home-screen {
    padding-top: 10px;
  }
  
  /* 화면 세로가 짧은 모바일 가로 환경 (높이 500px 이하)에서는 타이틀과 카드를 좌우 한 줄로 통합 */
  @media (max-height: 520px) {
    .main-content {
      flex-direction: row;
      gap: 16px;
      align-items: center;
    }
    .title-container {
      padding: 6px 16px;
      margin-bottom: 0;
    }
    .main-title {
      font-size: 20px;
    }
    .rainbow-badge {
      font-size: 11px;
      padding: 2px 8px;
    }
    .char-card {
      width: 48px;
      height: 48px;
    }
    .card-icon {
      font-size: 24px;
    }
  }
}

/* 📱 2. 세로 모드 대응 (모바일 세로, 태블릿 세로) */
@media (orientation: portrait) {
  .home-screen {
    background-image: url('/images/main_vertical.png');
    background-position: center center;
    padding-top: max(32px, env(safe-area-inset-top));
  }

  .main-content {
    gap: 18px;
  }

  .title-container {
    padding: 12px 24px;
  }

  .main-title {
    font-size: 26px;
  }

  .char-card {
    width: 64px;
    height: 64px;
  }

  .card-icon {
    font-size: 32px;
  }

  /* 세로 모드에서는 카드 아래 그림 공간이 많으므로 위/아래 말풍선 모두 자연스럽습니다 */
  .speech-bubble {
    bottom: -50px;
  }
}
</style>
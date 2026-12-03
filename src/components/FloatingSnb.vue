<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import AppIcon from './AppIcon.vue';
import { MENUS } from '../menus.js';
import { sfx, soundSettings } from '../utils/audio.js';

const isOpen = ref(false);
const isLandscapeOrDesktop = ref(false);
const emit = defineEmits(['navigate']);

// --- 📍 드래그 이동 관련 반응형 상태 ---
const position = ref({ x: 20, y: 20 }); // 기본 위치: left 20px, bottom 20px[cite: 1, 4]
const isDragging = ref(false);

let startTouchX = 0;
let startTouchY = 0;
let initialPosX = 20;
let initialPosY = 20;
let hasMoved = false;

// 가로 전용 메뉴는 가로 모드/데스크톱에서만 노출
const visibleMenus = computed(() => MENUS.filter(m => !m.landscapeOnly || isLandscapeOrDesktop.value));

function selectMenu(target) {
  sfx.tap();
  emit('navigate', target);
  isOpen.value = false;
}

// 가로 모드이거나 데스크톱(1024px 이상)인지 체크[cite: 1, 4]
function updateScreenCondition() {
  const isLandscape = window.matchMedia('(orientation: landscape)').matches;
  const isDesktop = window.innerWidth >= 1024;
  isLandscapeOrDesktop.value = isLandscape || isDesktop;
}

// --- 🖐️ 드래그 이벤트를 처리하는 로직 ---
function onTouchStart(e) {
  const touch = e.touches ? e.touches[0] : e;
  startTouchX = touch.clientX;
  startTouchY = touch.clientY;
  initialPosX = position.value.x;
  initialPosY = position.value.y;
  hasMoved = false;
  isDragging.value = true;

  window.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('touchend', onTouchEnd);
  window.addEventListener('mousemove', onTouchMove);
  window.addEventListener('mouseup', onTouchEnd);
}

function onTouchMove(e) {
  if (!isDragging.value) return;

  const touch = e.touches ? e.touches[0] : e;
  const deltaX = touch.clientX - startTouchX;
  const deltaY = startTouchY - touch.clientY; // bottom 기준이므로 Y축 반전

  // 미세한 떨림으로 인한 드래그 판정 방지 (5px 이상 움직였을 때만 이동 간주)
  if (Math.abs(deltaX) > 5 || Math.abs(deltaY) > 5) {
    hasMoved = true;
  }

  if (hasMoved) {
    if (e.cancelable) e.preventDefault(); // 스크롤 등 기본 동작 방지

    // 🎯 화면 1/4 영역 제한 설정 (왼쪽/아래 제한 범위)
    const minX = 20;
    const maxX = window.innerWidth * 0.7 - 40; // 화면 가로 절반까지 제한
    const minY = 20;
    const maxY = window.innerHeight * 0.7 - 40; // 화면 세로 절반까지 제한

    const newX = Math.min(Math.max(initialPosX + deltaX, minX), maxX);
    const newY = Math.min(Math.max(initialPosY + deltaY, minY), maxY);

    position.value = { x: newX, y: newY };
  }
}

function onTouchEnd() {
  isDragging.value = false;
  window.removeEventListener('touchmove', onTouchMove);
  window.removeEventListener('touchend', onTouchEnd);
  window.removeEventListener('mousemove', onTouchMove);
  window.removeEventListener('mouseup', onTouchEnd);
}

// 단순 클릭/터치일 때만 메뉴 토글
function handleBtnClick() {
  if (!hasMoved) {
    isOpen.value = !isOpen.value;
    if (isOpen.value) sfx.menuOpen();
    else sfx.menuClose();
  }
}

// 배경음악 / 효과음 켜고 끄기 (설정은 기기에 저장됨)
function toggleSound(kind) {
  soundSettings[kind] = !soundSettings[kind];
  sfx.tap();
}

onMounted(() => {
  updateScreenCondition();
  window.addEventListener('resize', updateScreenCondition);
  window.addEventListener('orientationchange', updateScreenCondition);
});

onUnmounted(() => {
  window.removeEventListener('resize', updateScreenCondition);
  window.removeEventListener('orientationchange', updateScreenCondition);
});
</script>

<template>
  <nav
    class="snb-wrapper"
    :style="{ left: position.x + 'px', bottom: position.y + 'px' }"
    aria-label="사이드 메뉴"
  >
    <!-- 펼침 메뉴 리스트 -->
    <Transition name="snb-pop">
      <div v-if="isOpen" class="snb-menu">
        <!-- 메뉴 목록은 src/menus.js 에서 관리 -->
        <button
          v-for="menu in visibleMenus"
          :key="menu.id"
          class="snb-item"
          :class="{ 'home-btn': menu.style === 'home', 'versus-btn': menu.style === 'versus' }"
          @click="selectMenu(menu.id)"
        >
          <span class="menu-icon"><AppIcon :name="menu.icon" /></span>
          <span class="menu-label">
            {{ menu.label }}<template v-if="menu.labelIcon"> <AppIcon :name="menu.labelIcon" /></template>
          </span>
        </button>

        <!-- 소리 설정 -->
        <div class="snb-divider"></div>
        <button
          class="snb-item sound-toggle"
          :class="{ off: !soundSettings.bgm }"
          @click="toggleSound('bgm')"
        >
          <span class="menu-icon"><AppIcon name="notes" /></span>
          <span class="menu-label">배경음악 {{ soundSettings.bgm ? '켜짐' : '꺼짐' }}</span>
        </button>
        <button
          class="snb-item sound-toggle"
          :class="{ off: !soundSettings.sfx }"
          @click="toggleSound('sfx')"
        >
          <span class="menu-icon"><AppIcon name="note" /></span>
          <span class="menu-label">효과음 {{ soundSettings.sfx ? '켜짐' : '꺼짐' }}</span>
        </button>
      </div>
    </Transition>

    <!-- 플로팅 토글 버튼 (터치로 무빙 가능) -->
    <button
      class="snb-float-btn"
      :class="{ active: isOpen, dragging: isDragging }"
      aria-label="메뉴 열기/닫기"
      @touchstart="onTouchStart"
      @mousedown="onTouchStart"
      @click="handleBtnClick"
    >
      <span v-if="isOpen" class="btn-symbol close-symbol"><AppIcon name="close" /></span>
      <span v-else class="btn-symbol menu-symbol"><AppIcon name="menu" /></span>
    </button>
  </nav>
</template>

<style scoped>
/* 동적 위치 조정을 위해 left/bottom은 인라인 스타일로 제어 */
.snb-wrapper {
  position: fixed;
  z-index: 500;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none; /* 브라우저의 기본 터치 행동을 방지하여 드래그를 매끄럽게 함 */
}

/* 동그란 플로팅 토글 버튼 */
.snb-float-btn {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: #ff4757;
  color: white;
  border: 4px solid #ffffff;
  display: flex;
  justify-content: center;
  align-items: center;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.22);
  cursor: grab;
  transition: transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275), background-color 0.2s;
  flex-shrink: 0;
}

.snb-float-btn.dragging {
  cursor: grabbing;
  transform: scale(1.08); /* 드래그 중인 상태를 직관적으로 표현 */
}

.snb-float-btn:active {
  transform: scale(0.92);
}

.snb-float-btn.active {
  background: #2f3542;
}

.btn-symbol {
  font-size: 32px;
  line-height: 1;
  font-weight: 900;
  pointer-events: none;
}

.close-symbol {
  font-size: 26px;
}

/* 펼쳐지는 팝업 메뉴 박스 (스크롤 적용) */
.snb-menu {
  background: #ffffff;
  border: 3px solid #ff6b81;
  border-radius: 22px;
  padding: 10px;
  margin-bottom: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.18);
  min-width: 220px;
  transform-origin: bottom left;

  max-height: calc(100vh - 120px);
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  touch-action: pan-y; /* 펼쳐진 내부 스크롤 허용 */
}

.snb-menu::-webkit-scrollbar {
  width: 6px;
}

.snb-menu::-webkit-scrollbar-thumb {
  background: #ffb8b8;
  border-radius: 10px;
}

.snb-menu::-webkit-scrollbar-track {
  background: transparent;
}

/* 메뉴 항목 버튼 */
.snb-item {
  display: grid;
  grid-template-columns: 32px 1fr;
  align-items: center;
  gap: 10px;
  background: #f1f2f6;
  border: 2px solid transparent;
  padding: 10px 14px;
  border-radius: 14px;
  cursor: pointer;
  transition: background-color 0.15s, transform 0.1s;
  text-align: left;
  flex-shrink: 0;
}

.snb-item:active {
  background: #ffeaa7;
  transform: scale(0.98);
}

.snb-item.home-btn {
  background: #74b9ff;
}

.snb-item.home-btn .menu-label {
  color: #ffffff;
}

/* 소리 설정 토글 */
.snb-divider {
  height: 2px;
  background: #f1f2f6;
  margin: 2px 4px;
  flex-shrink: 0;
}

.snb-item.sound-toggle {
  background: #e3fafc;
}

.snb-item.sound-toggle.off {
  background: #f1f2f6;
}

.snb-item.sound-toggle.off .menu-icon {
  opacity: 0.35;
  filter: grayscale(1);
}

.snb-item.sound-toggle.off .menu-label {
  color: #a4b0be;
}

.snb-item.versus-btn {
  background: #fff9db;
  border-color: #ffd43b;
  color: #d63031;
}

.menu-icon {
  font-size: 22px;
  line-height: 1;
  display: flex;
  justify-content: center;
  align-items: center;
}

.menu-label {
  font-size: 16px;
  font-weight: 800;
  color: #2f3542;
  white-space: nowrap;
}

/* 팝업 바운스 애니메이션 */
.snb-pop-enter-active,
.snb-pop-leave-active {
  transition: all 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

.snb-pop-enter-from,
.snb-pop-leave-to {
  opacity: 0;
  transform: scale(0.7) translateY(20px);
}
</style>
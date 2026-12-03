<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { playNote, sfx } from '../../utils/audio.js';
import { FRIENDS } from '../../assets/friends.js';
import AppIcon from '../AppIcon.vue';

const TOTAL_ROUNDS = 10;
const LEVELS = { easy: 5, hard: 10 };
// 하나씩 셀 때마다 올라가는 음 (도레미파솔라시도레미)
const COUNT_NOTES = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5, 1174.66, 1318.51];
const MAX_ITEM_SIZE = 170; // 친구 한 명의 최대 크기(px)

const ALL_FRIENDS = Object.entries(FRIENDS).flatMap(([group, list]) => list.map(f => ({ ...f, group })));

const level = ref('easy');
const round = ref(1);
const friend = ref(ALL_FRIENDS[0]);
const items = ref([]);
const choices = ref([]);
const answer = ref(0);
const countedSoFar = ref(0);
const wrongChoice = ref(null);
const isCorrect = ref(false);
const isDone = ref(false);
let itemSeq = 0;

// --- 배치: 놀이 영역을 칸으로 나눠 칸마다 한 명씩 (겹침 방지) ---
const playArea = ref(null);
const area = ref({ w: 0, h: 0 });
const cellOrder = ref([]);
let resizeObserver = null;

// 칸 크기가 가장 커지는 열×행 조합 선택 (세로/가로 화면 모두 대응)
const grid = computed(() => {
  const n = Math.max(items.value.length, 1);
  const { w, h } = area.value;
  let best = { cols: n, rows: 1, cell: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const cell = Math.min(w / cols, h / rows);
    if (cell > best.cell) best = { cols, rows, cell };
  }
  return best;
});

function shuffleCells() {
  cellOrder.value = shuffle(Array.from({ length: grid.value.cols * grid.value.rows }, (_, i) => i));
}
watch(() => `${grid.value.cols}x${grid.value.rows}`, shuffleCells);

const layout = computed(() => {
  const { w, h } = area.value;
  if (!w || !h) return [];
  const { cols, rows } = grid.value;
  const cellW = w / cols;
  const cellH = h / rows;
  const base = Math.min(Math.min(cellW, cellH) * 0.82, MAX_ITEM_SIZE);
  return items.value.map((item, i) => {
    const cell = cellOrder.value[i] ?? i;
    const size = base * item.scale;
    return {
      item,
      size,
      x: ((cell % cols) + 0.5) * cellW + item.jx * Math.max(0, cellW - size) * 0.4,
      y: (Math.floor(cell / cols) + 0.5) * cellH + item.jy * Math.max(0, cellH - size) * 0.4
    };
  });
});

const timers = new Set();
function later(fn, ms) {
  const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
  timers.add(t);
}
function clearTimers() {
  timers.forEach(clearTimeout);
  timers.clear();
}

// 받침 여부에 따라 '이/가' 선택
function subjectParticle(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? '이' : '가';
}

const unit = computed(() => (friend.value.group === 'fruit' ? '개' : '마리'));
const questionText = computed(() => `${friend.value.name}${subjectParticle(friend.value.name)} 몇 ${unit.value}일까?`);

const shuffle = arr => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

function makeChoices(n, max) {
  const near = shuffle([n - 2, n - 1, n + 1, n + 2].filter(v => v >= 1 && v <= max));
  const pool = near.length >= 2 ? near : shuffle(Array.from({ length: max }, (_, i) => i + 1).filter(v => v !== n));
  return shuffle([n, pool[0], pool[1]]);
}

function startRound() {
  const max = LEVELS[level.value];
  let n;
  do {
    n = randInt(1, max);
  } while (n === answer.value && max > 1);

  let next;
  do {
    next = ALL_FRIENDS[randInt(0, ALL_FRIENDS.length - 1)];
  } while (next.id === friend.value.id && round.value > 1);
  friend.value = next;

  // 같은 친구라도 크기·기울기·방향·흔들림 박자를 조금씩 다르게
  items.value = Array.from({ length: n }, (_, i) => ({
    id: ++itemSeq,
    scale: 0.88 + Math.random() * 0.24,
    rot: (Math.random() - 0.5) * 24,
    flip: Math.random() < 0.5 ? -1 : 1,
    jx: Math.random() * 2 - 1,
    jy: Math.random() * 2 - 1,
    appearDelay: i * 0.07,
    bobDelay: Math.random() * 2,
    counted: null
  }));
  shuffleCells();

  answer.value = n;
  choices.value = makeChoices(n, max);
  countedSoFar.value = 0;
  wrongChoice.value = null;
  isCorrect.value = false;
}

function startGame() {
  clearTimers();
  round.value = 1;
  answer.value = 0;
  isDone.value = false;
  startRound();
}

function setLevel(next) {
  sfx.tap();
  level.value = next;
  startGame();
}

// 친구를 하나씩 눌러서 세기
function countItem(item) {
  if (item.counted || isCorrect.value) return;
  countedSoFar.value += 1;
  item.counted = countedSoFar.value;
  playNote({ freq: COUNT_NOTES[item.counted - 1], type: 'triangle', volume: 0.2, duration: 0.15 });
}

function pickChoice(value) {
  if (isCorrect.value || isDone.value) return;

  if (value !== answer.value) {
    sfx.wrong();
    wrongChoice.value = null;
    requestAnimationFrame(() => { wrongChoice.value = value; });
    return;
  }

  isCorrect.value = true;
  if (round.value >= TOTAL_ROUNDS) {
    sfx.cheer();
    later(() => { isDone.value = true; }, 900);
    return;
  }
  sfx.correct();
  later(() => {
    round.value += 1;
    startRound();
  }, 1300);
}

function restart() {
  sfx.tap();
  startGame();
}

function measureArea() {
  const el = playArea.value;
  if (el) area.value = { w: el.clientWidth, h: el.clientHeight };
}

onMounted(() => {
  measureArea();
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(measureArea);
    resizeObserver.observe(playArea.value);
  } else {
    window.addEventListener('resize', measureArea);
  }
  startGame();
});

onUnmounted(() => {
  clearTimers();
  resizeObserver?.disconnect();
  window.removeEventListener('resize', measureArea);
});
</script>

<template>
  <div class="game-view counting-bg">
    <header class="game-header">
      <div class="round-badge">
        <AppIcon name="star" />
        <span>{{ round }} / {{ TOTAL_ROUNDS }}</span>
      </div>
      <div class="mode-tabs">
        <button class="mode-btn" :class="{ active: level === 'easy' }" @click="setLevel('easy')">1~5</button>
        <button class="mode-btn" :class="{ active: level === 'hard' }" @click="setLevel('hard')">1~10</button>
      </div>
    </header>

    <h2 class="question">{{ questionText }}</h2>

    <main ref="playArea" class="play-area">
      <button
        v-for="p in layout"
        :key="p.item.id"
        class="count-item"
        :class="{ counted: p.item.counted }"
        :style="{ left: p.x + 'px', top: p.y + 'px', width: p.size + 'px', height: p.size + 'px' }"
        :aria-label="friend.name"
        @pointerdown="countItem(p.item)"
      >
        <span
          class="sticker"
          :style="{
            '--rot': p.item.rot + 'deg',
            '--flip': p.item.flip,
            '--appear': p.item.appearDelay + 's',
            '--bob': p.item.bobDelay + 's'
          }"
        >
          <img :src="friend.image" alt="" draggable="false" />
        </span>
        <span v-if="p.item.counted" class="count-tag">{{ p.item.counted }}</span>
      </button>
    </main>

    <div class="choices">
      <button
        v-for="c in choices"
        :key="c"
        class="choice-btn"
        :class="{ shake: wrongChoice === c, right: isCorrect && c === answer }"
        @click="pickChoice(c)"
      >
        {{ c }}
      </button>
    </div>

    <Transition name="pop">
      <div v-if="isCorrect && !isDone" class="correct-msg">
        <AppIcon name="sparkle" /> {{ answer }}{{ unit }} 맞아요! <AppIcon name="sparkle" />
      </div>
    </Transition>

    <Transition name="pop">
      <div v-if="isDone" class="done-overlay">
        <div class="done-card">
          <div class="done-icon"><AppIcon name="party" /></div>
          <h2>다 맞혔어요!</h2>
          <p>숫자 세기 박사님이에요</p>
          <button class="restart-btn" @click="restart"><AppIcon name="star" /> 다시 하기</button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.counting-bg {
  width: 100vw;
  height: 100vh;
  position: relative;
  overflow: hidden;
  background: linear-gradient(180deg, #ffeaa7 0%, #fab1a0 100%);
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
}

.game-header {
  position: absolute;
  top: max(14px, env(safe-area-inset-top));
  left: 0;
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px;
  box-sizing: border-box;
  z-index: 100;
}

.round-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #ffffff;
  padding: 6px 18px;
  border-radius: 999px;
  border: 3px solid #fdcb6e;
  box-shadow: 0 4px 0 #e1b12c;
  font-size: 20px;
  font-weight: 900;
  color: #e17055;
}

.mode-tabs {
  display: flex;
  background: rgba(255, 255, 255, 0.75);
  padding: 4px;
  border-radius: 999px;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.1);
}

.mode-btn {
  border: none;
  background: transparent;
  color: #2f3542;
  font-size: 15px;
  font-weight: 900;
  padding: 6px 14px;
  border-radius: 999px;
  cursor: pointer;
}

.mode-btn.active {
  background: #e17055;
  color: #ffffff;
  box-shadow: 0 3px 0 #b33939;
}

.question {
  position: absolute;
  top: calc(max(14px, env(safe-area-inset-top)) + 54px);
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  padding: 6px 20px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 20px;
  font-size: clamp(18px, 4vw, 28px);
  font-weight: 900;
  color: #2d3436;
  white-space: nowrap;
  z-index: 50;
}

.play-area {
  position: absolute;
  top: 130px;
  bottom: 130px;
  left: 6%;
  right: 6%;
}

.count-item {
  position: absolute;
  padding: 0;
  border: none;
  background: none;
  transform: translate(-50%, -50%);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.15s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

/* 차례로 톡톡 등장 + 각자 다른 박자로 통통 */
.sticker {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
  animation:
    appear 0.45s cubic-bezier(0.175, 0.885, 0.32, 1.275) var(--appear) backwards,
    bob 2.2s ease-in-out var(--bob) infinite;
}

/* 투명 배경 캐릭터에 흰 테두리 + 그림자 = 스티커 느낌 */
.sticker img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  transform: rotate(var(--rot)) scaleX(var(--flip));
  filter:
    drop-shadow(2px 0 0 #fff) drop-shadow(-2px 0 0 #fff)
    drop-shadow(0 2px 0 #fff) drop-shadow(0 -2px 0 #fff)
    drop-shadow(0 5px 5px rgba(0, 0, 0, 0.22));
}

@keyframes appear {
  0% { scale: 0; }
  100% { scale: 1; }
}

@keyframes bob {
  0%, 100% { translate: 0 0; }
  50% { translate: 0 -6px; }
}

.count-item.counted {
  transform: translate(-50%, -50%) scale(1.1);
}

/* 센 친구는 노란 테두리로 표시 */
.count-item.counted .sticker img {
  filter:
    drop-shadow(3px 0 0 #ffd43b) drop-shadow(-3px 0 0 #ffd43b)
    drop-shadow(0 3px 0 #ffd43b) drop-shadow(0 -3px 0 #ffd43b)
    drop-shadow(0 5px 5px rgba(0, 0, 0, 0.22));
}

.count-tag {
  position: absolute;
  top: 0;
  right: 0;
  min-width: 34px;
  height: 34px;
  padding: 0 6px;
  border-radius: 999px;
  background: #0984e3;
  border: 3px solid #ffffff;
  color: #ffffff;
  font-size: 18px;
  font-weight: 900;
  line-height: 28px;
  box-sizing: border-box;
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.2);
  animation: tagPop 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

@keyframes tagPop {
  0% { transform: scale(0); }
  100% { transform: scale(1); }
}

.choices {
  position: absolute;
  bottom: max(22px, env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 18px;
  z-index: 60;
}

.choice-btn {
  width: clamp(64px, 16vmin, 92px);
  height: clamp(64px, 16vmin, 92px);
  border-radius: 24px;
  border: 4px solid #ffffff;
  background: #74b9ff;
  box-shadow: 0 6px 0 #0984e3, 0 10px 16px rgba(0, 0, 0, 0.15);
  color: #ffffff;
  font-size: clamp(30px, 7vmin, 44px);
  font-weight: 900;
  cursor: pointer;
  transition: transform 0.12s;
}

.choice-btn:active {
  transform: translateY(4px);
}

.choice-btn.right {
  background: #1dd1a1;
  box-shadow: 0 6px 0 #10ac84, 0 10px 16px rgba(0, 0, 0, 0.15);
  animation: bounce 0.5s;
}

.shake { animation: shake 0.35s; }

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-8px); }
  75% { transform: translateX(8px); }
}

@keyframes bounce {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.2); }
}

.correct-msg {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 12px 26px;
  background: #ffffff;
  border: 4px solid #1dd1a1;
  border-radius: 999px;
  font-size: clamp(22px, 5vw, 34px);
  font-weight: 900;
  color: #10ac84;
  white-space: nowrap;
  z-index: 150;
  pointer-events: none;
}

.done-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 300;
}

.done-card {
  background: #ffffff;
  border-radius: 28px;
  border: 5px solid #ffeaa7;
  padding: 22px 34px;
  text-align: center;
  color: #2d3436;
}

.done-icon { font-size: 54px; }
.done-card h2 { margin: 6px 0 4px; font-size: 28px; font-weight: 900; color: #e17055; }
.done-card p { margin: 0 0 16px; font-size: 16px; font-weight: 700; }

.restart-btn {
  border: none;
  border-radius: 999px;
  padding: 12px 26px;
  background: #1dd1a1;
  box-shadow: 0 5px 0 #10ac84;
  color: #ffffff;
  font-size: 20px;
  font-weight: 900;
  cursor: pointer;
}

.pop-enter-active,
.pop-leave-active {
  transition: opacity 0.25s, transform 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
}

/* 세로가 짧은 가로 모드 (휴대폰 가로) */
@media (orientation: landscape) and (max-height: 520px) {
  .question {
    top: 12px;
    font-size: 18px;
    padding: 4px 14px;
  }
  .game-header { top: 10px; }
  .play-area {
    top: 62px;
    bottom: 96px;
  }
  .choices { bottom: 12px; }
  .choice-btn {
    width: 64px;
    height: 64px;
    font-size: 30px;
  }
}
</style>

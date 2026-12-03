<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue';
import { playNote, playNotes, sfx } from '../../utils/audio.js';
import { FRIENDS } from '../../assets/friends.js';
import AppIcon from '../AppIcon.vue';
import SortingHouse from './SortingHouse.vue';

const TOTAL_ROUNDS = 10;
const WALK_SPEED = 260; // 길을 걷는 속도 (px/초)
const HOP_EVERY = 44; // 이 거리(px)마다 한 번 깡총
const DOOR_Y = 140 / 150; // SortingHouse 그림에서 문 아래 끝 위치 비율
const ROAD_SNAP = 80; // 길에서 이 거리(px) 안에 놓으면 그 길로 출발

const friendImage = (group, id) => FRIENDS[group].find(f => f.id === id).image;
const HOUSES = [
  { group: 'fruit', label: '과일 집', color: '#ff6b6b', image: friendImage('fruit', 'strawberry') },
  { group: 'dino', label: '공룡 집', color: '#20c997', image: friendImage('dino', 'trex') },
  { group: 'animal', label: '동물 집', color: '#4dabf7', image: friendImage('animal', 'bear') }
];

const level = ref(3); // 집 개수 2 또는 3
const houses = ref([]);
const round = ref(1);
const current = ref(null); // { ...friend, group }
const houseCounts = ref({});
const isDone = ref(false);

// phase: 'idle' 기다림 | 'drag' 끄는 중 | 'busy' 걷거나 들어가는 중
const phase = ref('idle');
const openDoor = ref(null);
const rightHouse = ref(null);
const wrongHouse = ref(null);
const entering = ref(false);
const oops = ref(false);

// 화면 배치 (px, 게임 영역 기준)
const rootEl = ref(null);
const houseEls = [];
const view = ref({ w: 0, h: 0 });
const home = ref({ x: 0, y: 0 }); // 친구 발 위치(출발점)
const fs = ref(120); // 친구 크기
const roads = ref([]);
const pos = ref({ x: 0, y: 0 }); // 친구 발 위치
const hop = ref(0);
const tilt = ref(0);
const roadW = computed(() => Math.max(16, Math.min(38, fs.value * 0.3)));

let resizeObserver = null;
let dragId = null;
let grab = { x: 0, y: 0 };

// --- 타이머 / 애니메이션 정리 ---
const timers = new Set();
function later(fn, ms) {
  const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
  timers.add(t);
}
let rafId = null;
function stopAnim() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = null;
}
function animate(duration, onFrame, onDone) {
  stopAnim();
  const start = performance.now();
  const step = now => {
    const t = Math.min(1, (now - start) / duration);
    onFrame(t);
    if (t < 1) {
      rafId = requestAnimationFrame(step);
    } else {
      rafId = null;
      onDone?.();
    }
  };
  rafId = requestAnimationFrame(step);
}
function stopAll() {
  stopAnim();
  timers.forEach(clearTimeout);
  timers.clear();
}

const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const easeOut = t => 1 - (1 - t) * (1 - t);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// --- 길: 출발점에서 문까지 S자 곡선, 걷기용으로 촘촘히 샘플링 ---
function makeRoad(a, b) {
  const dy = b.y - a.y;
  const bend = Math.abs(b.x - a.x) < 30 ? 50 : 0; // 가운데 길도 살짝 구불구불
  const c1 = { x: a.x + bend, y: a.y + dy * 0.5 };
  const c2 = { x: b.x - bend, y: a.y + dy * 0.5 };
  const pts = [];
  let len = 0;
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const u = 1 - t;
    const x = u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x;
    const y = u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y;
    if (pts.length) len += Math.hypot(x - pts[pts.length - 1].x, y - pts[pts.length - 1].y);
    pts.push({ x, y, len });
  }
  return { d: `M${a.x} ${a.y} C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${b.x} ${b.y}`, pts, total: len };
}

function pointAt(road, s) {
  const { pts } = road;
  if (s <= 0) return pts[0];
  if (s >= road.total) return pts[pts.length - 1];
  const i = pts.findIndex(p => p.len >= s);
  const p0 = pts[i - 1];
  const p1 = pts[i];
  const k = (s - p0.len) / (p1.len - p0.len || 1);
  return { x: p0.x + (p1.x - p0.x) * k, y: p0.y + (p1.y - p0.y) * k };
}

function closestOnRoad(road, x, y) {
  let best = { s: 0, dist: Infinity };
  for (const p of road.pts) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < best.dist) best = { s: p.len, dist: d };
  }
  return best;
}

function computeLayout() {
  const root = rootEl.value;
  if (!root) return;
  const rr = root.getBoundingClientRect();
  const W = rr.width;
  const H = rr.height;
  const doors = houses.value.map((_, i) => {
    const svg = houseEls[i]?.querySelector('svg');
    if (!svg) return null;
    const r = svg.getBoundingClientRect();
    return { x: r.left - rr.left + r.width / 2, y: r.top - rr.top + r.height * DOOR_Y, top: r.top - rr.top };
  });
  if (!doors.length || doors.some(d => !d)) return;

  const shortLandscape = W > H && H <= 520;
  const topPad = shortLandscape ? 52 : 116;
  const houseTop = Math.min(...doors.map(d => d.top));
  fs.value = Math.max(60, Math.min(150, Math.min(W, H) * 0.24, (houseTop - topPad) * 0.5));
  home.value = { x: W / 2, y: topPad + fs.value + 6 };
  view.value = { w: W, h: H };
  roads.value = doors.map(d => makeRoad(home.value, d));

  if (phase.value !== 'busy') {
    dragId = null;
    phase.value = 'idle';
    pos.value = { ...home.value };
  }
}

// --- 게임 진행 ---
function nextFriend() {
  const pool = houses.value
    .flatMap(h => FRIENDS[h.group].map(f => ({ ...f, group: h.group })))
    .filter(f => f.id !== current.value?.id);
  current.value = pick(pool);
  pos.value = { ...home.value };
  hop.value = 0;
  tilt.value = 0;
  entering.value = false;
  oops.value = false;
  openDoor.value = null;
  rightHouse.value = null;
  wrongHouse.value = null;
  phase.value = 'idle';
}

async function startGame() {
  stopAll();
  houses.value = level.value === 3
    ? [...HOUSES]
    : shuffle(HOUSES).slice(0, 2).sort((a, b) => HOUSES.indexOf(a) - HOUSES.indexOf(b));
  houseCounts.value = Object.fromEntries(houses.value.map(h => [h.group, 0]));
  round.value = 1;
  isDone.value = false;
  current.value = null;
  phase.value = 'idle';
  await nextTick();
  computeLayout();
  nextFriend();
}

function setLevel(n) {
  sfx.tap();
  level.value = n;
  startGame();
}

function restart() {
  sfx.tap();
  startGame();
}

// --- 소리 ---
function playStep(n) {
  playNote({ freq: n % 2 ? 520 : 620, volume: 0.07, duration: 0.05 });
}
function playPickUp() {
  playNote({ freq: 660, endFreq: 880, volume: 0.1, duration: 0.08 });
}
function playKnock() {
  playNotes([190, 190], [0, 170], { type: 'triangle', volume: 0.3, duration: 0.08 });
}

// --- 이동 ---
function returnHome() {
  phase.value = 'busy';
  const from = { ...pos.value };
  animate(260, t => { pos.value = lerp(from, home.value, easeOut(t)); }, () => {
    phase.value = 'idle';
  });
}

// 길을 따라 깡총깡총 걷기 (s: 길 위 거리)
function walk(road, from, to, onDone) {
  const dist = Math.abs(to - from);
  if (dist < 1) {
    onDone();
    return;
  }
  let lastHop = 0;
  animate(Math.max(300, (dist / WALK_SPEED) * 1000), t => {
    pos.value = pointAt(road, from + (to - from) * t);
    const hops = (dist * t) / HOP_EVERY;
    hop.value = Math.abs(Math.sin(hops * Math.PI)) * 12;
    tilt.value = Math.sin(hops * Math.PI) * 6;
    const n = Math.floor(hops);
    if (n !== lastHop) {
      lastHop = n;
      playStep(n);
    }
  }, () => {
    hop.value = 0;
    tilt.value = 0;
    onDone();
  });
}

function sendTo(index) {
  const road = roads.value[index];
  const house = houses.value[index];
  if (!road || !house) {
    returnHome();
    return;
  }
  phase.value = 'busy';
  const start = closestOnRoad(road, pos.value.x, pos.value.y).s;
  const from = { ...pos.value };
  const onRoad = pointAt(road, start);
  // 놓은 자리에서 길 위로 살짝 옮긴 뒤 문까지 걸어가기
  animate(150, t => { pos.value = lerp(from, onRoad, t); }, () => {
    walk(road, start, road.total, () => arrive(house, road));
  });
}

function arrive(house, road) {
  if (house.group === current.value.group) {
    // 우리 집! 문이 열리고 쏙
    openDoor.value = house.group;
    rightHouse.value = house.group;
    entering.value = true;
    houseCounts.value[house.group] += 1;

    if (round.value >= TOTAL_ROUNDS) {
      sfx.cheer();
      later(() => { openDoor.value = null; }, 700);
      later(() => { isDone.value = true; }, 1000);
      return;
    }
    sfx.correct();
    later(() => { openDoor.value = null; }, 700);
    later(() => {
      round.value += 1;
      nextFriend();
    }, 1000);
    return;
  }

  // 다른 집: 똑똑 → "앗, 우리 집이 아니네?" → 길 따라 되돌아오기
  playKnock();
  wrongHouse.value = house.group;
  later(() => {
    sfx.wrong();
    oops.value = true;
  }, 350);
  later(() => {
    oops.value = false;
    wrongHouse.value = null;
    walk(road, road.total, 0, () => {
      pos.value = { ...home.value };
      phase.value = 'idle';
    });
  }, 1900);
}

function tapHouse(index) {
  if (phase.value !== 'idle' || isDone.value) return;
  sfx.tap();
  sendTo(index);
}

// --- 드래그 (손가락 하나만) ---
function localPoint(e) {
  const rr = rootEl.value.getBoundingClientRect();
  return { x: e.clientX - rr.left, y: e.clientY - rr.top };
}

function onPointerDown(e) {
  if (phase.value !== 'idle' || isDone.value) return;
  e.currentTarget.setPointerCapture?.(e.pointerId);
  dragId = e.pointerId;
  const p = localPoint(e);
  grab = { x: p.x - pos.value.x, y: p.y - pos.value.y };
  phase.value = 'drag';
  playPickUp();
}

function onPointerMove(e) {
  if (phase.value !== 'drag' || e.pointerId !== dragId) return;
  const p = localPoint(e);
  pos.value = { x: p.x - grab.x, y: p.y - grab.y };
}

function onPointerUp(e) {
  if (phase.value !== 'drag' || e.pointerId !== dragId) return;
  dragId = null;

  // 1) 집 위에 놓았으면 그 집으로
  let index = houses.value.findIndex((_, i) => {
    const r = houseEls[i]?.getBoundingClientRect();
    return r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  });

  // 2) 출발점에서 충분히 끌어와 길 근처에 놓았으면 가장 가까운 길로
  const moved = Math.hypot(pos.value.x - home.value.x, pos.value.y - home.value.y);
  if (index < 0 && moved > 40) {
    let best = { dist: Infinity, i: -1 };
    roads.value.forEach((road, i) => {
      const c = closestOnRoad(road, pos.value.x, pos.value.y);
      if (c.dist < best.dist) best = { dist: c.dist, i };
    });
    if (best.dist < ROAD_SNAP) index = best.i;
  }

  if (index >= 0) sendTo(index);
  else returnHome();
}

function onPointerCancel(e) {
  if (phase.value !== 'drag' || e.pointerId !== dragId) return;
  dragId = null;
  returnHome();
}

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => computeLayout());
    resizeObserver.observe(rootEl.value);
  } else {
    window.addEventListener('resize', computeLayout);
  }
  startGame();
});

onUnmounted(() => {
  stopAll();
  resizeObserver?.disconnect();
  window.removeEventListener('resize', computeLayout);
});
</script>

<template>
  <div ref="rootEl" class="game-view sorting-bg">
    <!-- 집으로 가는 길 -->
    <svg class="roads" :viewBox="`0 0 ${view.w || 1} ${view.h || 1}`" aria-hidden="true">
      <g v-for="(road, i) in roads" :key="i">
        <path :d="road.d" class="road-edge" :style="{ strokeWidth: roadW + 8 }" />
        <path :d="road.d" class="road-base" :style="{ strokeWidth: roadW }" />
        <path
          :d="road.d"
          class="road-stones"
          :style="{ strokeWidth: roadW * 0.45, strokeDasharray: `0 ${roadW * 0.95}` }"
        />
      </g>
      <ellipse
        v-if="roads.length"
        :cx="home.x"
        :cy="home.y"
        :rx="fs * 0.55"
        :ry="fs * 0.17"
        class="home-mat"
      />
    </svg>

    <header class="game-header">
      <div class="round-badge">
        <AppIcon name="star" />
        <span>{{ round }} / {{ TOTAL_ROUNDS }}</span>
      </div>
      <div class="mode-tabs">
        <button class="mode-btn" :class="{ active: level === 2 }" @click="setLevel(2)">집 2개</button>
        <button class="mode-btn" :class="{ active: level === 3 }" @click="setLevel(3)">집 3개</button>
      </div>
    </header>

    <h2 class="question">누구 집일까?</h2>

    <div class="houses">
      <button
        v-for="(house, i) in houses"
        :key="house.group"
        :ref="el => (houseEls[i] = el)"
        class="house-btn"
        :class="{ shake: wrongHouse === house.group, right: rightHouse === house.group }"
        :aria-label="house.label"
        @click="tapHouse(i)"
      >
        <SortingHouse
          :type="house.group"
          :label="house.label"
          :color="house.color"
          :image="house.image"
          :open="openDoor === house.group"
        />
        <span
          v-if="houseCounts[house.group]"
          class="house-count"
          :style="{ borderColor: house.color }"
        >{{ houseCounts[house.group] }}</span>
        <Transition name="heart">
          <span v-if="rightHouse === house.group" class="heart-pop"><AppIcon name="heart" /></span>
        </Transition>
      </button>
    </div>

    <!-- 친구 (발 위치 기준) -->
    <div
      v-if="current && roads.length"
      :key="current.id + '-' + round"
      class="friend"
      :class="{ dragging: phase === 'drag', entering }"
      :style="{ left: pos.x - fs / 2 + 'px', top: pos.y - fs + 'px', width: fs + 'px', height: fs + 'px' }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @lostpointercapture="onPointerCancel"
    >
      <div class="friend-body" :class="{ oops }" :style="{ translate: `0 ${-hop}px`, rotate: `${tilt}deg` }">
        <img :src="current.image" alt="" draggable="false" />
      </div>
      <span class="friend-name">{{ current.name }}</span>
      <Transition name="bubble">
        <div v-if="oops" class="oops-bubble">앗, 우리 집이 아니네?</div>
      </Transition>
    </div>

    <Transition name="pop">
      <div v-if="isDone" class="done-overlay">
        <div class="done-card">
          <div class="done-icon"><AppIcon name="party" /></div>
          <h2>모두 집에 왔어요!</h2>
          <p>친구들이 고맙대요</p>
          <button class="restart-btn" @click="restart"><AppIcon name="star" /> 다시 하기</button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.sorting-bg {
  width: 100vw;
  height: 100vh;
  position: relative;
  overflow: hidden;
  background: linear-gradient(180deg, #a8e6ff 0%, #c8f7c5 55%, #8fd694 100%);
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}

/* 길 */
.roads {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 5;
}

.road-edge,
.road-base,
.road-stones {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.road-edge { stroke: #c9a66b; }
.road-base { stroke: #f3dfae; }
.road-stones { stroke: #fff8e7; }

.home-mat {
  fill: #74c476;
  stroke: #ffffff;
  stroke-width: 4;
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
  border: 3px solid #55efc4;
  box-shadow: 0 4px 0 #00b894;
  font-size: 20px;
  font-weight: 900;
  color: #00a085;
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
  background: #00b894;
  color: #ffffff;
  box-shadow: 0 3px 0 #00876a;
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

/* 집들 */
.houses {
  position: absolute;
  bottom: max(14px, env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: flex-end;
  gap: clamp(8px, 3vw, 32px);
  z-index: 60;
}

.house-btn {
  position: relative;
  width: clamp(100px, 29vw, 190px);
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.house-btn.right { animation: bounce 0.5s; }
.house-btn.shake { animation: shake 0.4s; }

@keyframes shake {
  0%, 100% { translate: 0; }
  20%, 60% { translate: -6px; }
  40%, 80% { translate: 6px; }
}

@keyframes bounce {
  0%, 100% { scale: 1; }
  50% { scale: 1.08; }
}

.house-count {
  position: absolute;
  top: 6%;
  right: 2%;
  min-width: 32px;
  height: 32px;
  padding: 0 6px;
  border-radius: 999px;
  background: #ffffff;
  border: 3px solid;
  color: #2d3436;
  font-size: 16px;
  font-weight: 900;
  line-height: 26px;
  box-sizing: border-box;
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.2);
}

.heart-pop {
  position: absolute;
  top: -12%;
  left: 50%;
  translate: -50% 0;
  font-size: 34px;
  pointer-events: none;
  animation: floatUp 0.9s ease-out forwards;
}

@keyframes floatUp {
  0% { transform: translateY(10px) scale(0.4); opacity: 0; }
  30% { transform: translateY(0) scale(1.1); opacity: 1; }
  100% { transform: translateY(-30px) scale(1); opacity: 0; }
}

.heart-leave-active { transition: opacity 0.2s; }
.heart-leave-to { opacity: 0; }

/* 친구: 아래 가운데(transform-origin)가 발 위치 */
.friend {
  position: absolute;
  z-index: 200;
  cursor: grab;
  touch-action: none;
  animation: appear 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  transform-origin: 50% 100%;
}

.friend.dragging {
  cursor: grabbing;
  z-index: 250;
}

.friend.dragging .friend-body {
  scale: 1.08;
}

/* 문으로 쏙 들어가기 */
.friend.entering {
  animation: enter 0.6s ease-in forwards;
}

@keyframes appear {
  0% { scale: 0.3; opacity: 0; }
  100% { scale: 1; opacity: 1; }
}

@keyframes enter {
  0% { scale: 1; opacity: 1; }
  100% { scale: 0.2; opacity: 0; }
}

.friend-body {
  width: 100%;
  height: 100%;
  transform-origin: 50% 100%;
  pointer-events: none;
}

.friend-body img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter:
    drop-shadow(2px 0 0 #fff) drop-shadow(-2px 0 0 #fff)
    drop-shadow(0 2px 0 #fff) drop-shadow(0 -2px 0 #fff)
    drop-shadow(0 6px 6px rgba(0, 0, 0, 0.25));
}

/* 아니네? 도리도리 */
.friend-body.oops {
  animation: headShake 0.5s ease-in-out 3;
}

@keyframes headShake {
  0%, 100% { rotate: 0deg; }
  25% { rotate: -10deg; }
  75% { rotate: 10deg; }
}

.friend-name {
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-top: 2px;
  padding: 2px 12px;
  background: #ffffff;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 900;
  color: #2d3436;
  white-space: nowrap;
  pointer-events: none;
}

.oops-bubble {
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-bottom: 10px;
  padding: 8px 14px;
  background: #ffffff;
  border: 3px solid #ff6b6b;
  border-radius: 18px;
  font-size: clamp(15px, 3.6vw, 20px);
  font-weight: 900;
  color: #e03131;
  white-space: nowrap;
  box-shadow: 0 6px 12px rgba(0, 0, 0, 0.2);
  pointer-events: none;
}

.oops-bubble::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border-width: 9px 8px 0;
  border-style: solid;
  border-color: #ff6b6b transparent transparent;
}

.bubble-enter-active,
.bubble-leave-active {
  transition: opacity 0.2s, scale 0.2s;
}
.bubble-enter-from,
.bubble-leave-to {
  opacity: 0;
  scale: 0.6;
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
  border: 5px solid #c8f7c5;
  padding: 22px 34px;
  text-align: center;
  color: #2d3436;
}

.done-icon { font-size: 54px; }
.done-card h2 { margin: 6px 0 4px; font-size: 28px; font-weight: 900; color: #00a085; }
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
  transition: opacity 0.25s;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
}

/* 세로가 짧은 가로 모드 (휴대폰 가로) */
@media (orientation: landscape) and (max-height: 520px) {
  .game-header { top: 10px; }
  .question {
    top: 12px;
    font-size: 18px;
    padding: 4px 14px;
  }
  .house-btn { width: 124px; }
  .houses { bottom: 8px; }
}
</style>

<script setup>
// 누구 집일까? 게임의 집 그림 (과일 집 / 공룡 집 / 동물 집)
// 그림 좌표계 160x150, 문은 모든 집이 같은 자리 (x 64~96, 아래 끝 y 140)
defineProps({
  type: { type: String, required: true }, // 'fruit' | 'dino' | 'animal'
  label: { type: String, required: true },
  color: { type: String, required: true },
  image: { type: String, required: true }, // 창문에 보이는 대표 친구
  open: { type: Boolean, default: false }
});

const clipId = `house-window-${Math.random().toString(36).slice(2, 9)}`;

const DOOR = 'M64 140 V108 A16 16 0 0 1 96 108 V140 Z';
const DOOR_COLOR = { fruit: '#2f9e44', dino: '#8d6e63', animal: '#7f4f24' };
const STROKE = '#5b4636';
</script>

<template>
  <div class="house-art">
    <svg viewBox="0 0 160 150" aria-hidden="true">
      <defs>
        <clipPath :id="clipId"><circle cx="117" cy="92" r="13" /></clipPath>
      </defs>

      <ellipse cx="80" cy="144" rx="72" ry="6" fill="rgba(0,0,0,0.15)" />

      <!-- 과일 집: 딸기 지붕 -->
      <template v-if="type === 'fruit'">
        <rect x="22" y="64" width="116" height="78" rx="12" fill="#fff4e6" :stroke="STROKE" stroke-width="3" />
        <path d="M8 78 Q10 16 80 16 Q150 16 152 78 Q80 92 8 78 Z" fill="#ff6b6b" :stroke="STROKE" stroke-width="3" stroke-linejoin="round" />
        <g fill="#ffe066">
          <ellipse cx="38" cy="50" rx="2.4" ry="3.4" />
          <ellipse cx="60" cy="34" rx="2.4" ry="3.4" />
          <ellipse cx="100" cy="34" rx="2.4" ry="3.4" />
          <ellipse cx="122" cy="50" rx="2.4" ry="3.4" />
          <ellipse cx="80" cy="48" rx="2.4" ry="3.4" />
          <ellipse cx="56" cy="64" rx="2.4" ry="3.4" />
          <ellipse cx="104" cy="64" rx="2.4" ry="3.4" />
          <ellipse cx="26" cy="70" rx="2.4" ry="3.4" />
          <ellipse cx="134" cy="70" rx="2.4" ry="3.4" />
        </g>
        <path d="M58 20 L64 6 L74 14 L80 3 L86 14 L96 6 L102 20 Q80 28 58 20 Z" fill="#51cf66" :stroke="STROKE" stroke-width="2.5" stroke-linejoin="round" />
        <!-- 꽃 화분 -->
        <path d="M39 128 V112" stroke="#2f9e44" stroke-width="3" stroke-linecap="round" />
        <g fill="#f783ac" :stroke="STROKE" stroke-width="1.5">
          <circle cx="39" cy="103" r="4.5" />
          <circle cx="45" cy="108" r="4.5" />
          <circle cx="33" cy="108" r="4.5" />
          <circle cx="42" cy="114" r="4.5" />
          <circle cx="36" cy="114" r="4.5" />
        </g>
        <circle cx="39" cy="109" r="3" fill="#ffe066" />
        <path d="M29 128 H49 L46 141 H32 Z" fill="#e8590c" :stroke="STROKE" stroke-width="2.5" stroke-linejoin="round" />
      </template>

      <!-- 공룡 집: 돌 동굴 + 야자수 -->
      <template v-else-if="type === 'dino'">
        <path d="M118 54 Q124 36 120 20" stroke="#8d6e63" stroke-width="6" fill="none" stroke-linecap="round" />
        <g stroke="#2f9e44" stroke-width="7" fill="none" stroke-linecap="round">
          <path d="M120 20 Q104 6 88 16" />
          <path d="M120 20 Q138 4 152 14" />
          <path d="M120 20 Q106 24 98 36" />
          <path d="M120 20 Q136 24 144 36" />
        </g>
        <path d="M10 142 Q6 70 44 50 Q80 30 116 50 Q154 70 150 142 Z" fill="#adb5bd" :stroke="STROKE" stroke-width="3" stroke-linejoin="round" />
        <g fill="#ced4da" stroke="#868e96" stroke-width="1.5">
          <ellipse cx="38" cy="78" rx="10" ry="7" />
          <ellipse cx="62" cy="56" rx="9" ry="6" />
          <ellipse cx="100" cy="56" rx="10" ry="6" />
          <ellipse cx="132" cy="80" rx="9" ry="7" />
          <ellipse cx="80" cy="74" rx="8" ry="5" />
          <ellipse cx="140" cy="124" rx="7" ry="6" />
        </g>
        <!-- 공룡 발자국 -->
        <g fill="#868e96">
          <ellipse cx="38" cy="112" rx="6" ry="7" />
          <circle cx="31" cy="102" r="2.6" />
          <circle cx="38" cy="99" r="2.6" />
          <circle cx="45" cy="102" r="2.6" />
        </g>
      </template>

      <!-- 동물 집: 통나무집 + 굴뚝 -->
      <template v-else>
        <circle class="smoke" cx="118" cy="16" r="5" fill="#fff" />
        <circle class="smoke smoke-2" cx="124" cy="8" r="4" fill="#fff" />
        <rect x="110" y="24" width="16" height="30" fill="#c0603a" :stroke="STROKE" stroke-width="3" />
        <rect x="22" y="66" width="116" height="76" fill="#d9a066" :stroke="STROKE" stroke-width="3" />
        <g stroke="#a0703a" stroke-width="2">
          <path d="M24 80 H136 M24 94 H136 M24 108 H136 M24 122 H136" />
        </g>
        <path d="M6 74 L80 18 L154 74 Z" fill="#c0603a" :stroke="STROKE" stroke-width="3" stroke-linejoin="round" />
        <path d="M31 56 H129 M51 40 H109" stroke="#8f3f22" stroke-width="2" />
        <!-- 울타리 -->
        <g fill="#fff" :stroke="STROKE" stroke-width="2">
          <path d="M26 142 V122 L29.5 118 L33 122 V142 Z" />
          <path d="M37 142 V122 L40.5 118 L44 122 V142 Z" />
          <path d="M48 142 V122 L51.5 118 L55 122 V142 Z" />
        </g>
        <path d="M24 130 H58" stroke="#fff" stroke-width="4" />
        <path d="M24 130 H58" :stroke="STROKE" stroke-width="1" opacity="0.4" />
      </template>

      <!-- 창문 (대표 친구가 보임) -->
      <circle cx="117" cy="92" r="15" fill="#d0ebff" :stroke="STROKE" stroke-width="3" />
      <image :href="image" x="103" y="78" width="28" height="28" :clip-path="`url(#${clipId})`" />

      <!-- 문 (열리면 안쪽이 보임) -->
      <path :d="DOOR" fill="#3b2a20" />
      <g class="door" :class="{ open }">
        <path :d="DOOR" :fill="DOOR_COLOR[type]" :stroke="STROKE" stroke-width="3" stroke-linejoin="round" />
        <path d="M74 98 V138 M86 98 V138" stroke="rgba(0,0,0,0.2)" stroke-width="2" />
        <circle cx="90" cy="124" r="2.6" fill="#ffd43b" :stroke="STROKE" stroke-width="1" />
      </g>
    </svg>
    <span class="plate" :style="{ background: color }">{{ label }}</span>
  </div>
</template>

<style scoped>
.house-art {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
}

svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.door {
  transform-box: view-box;
  transform-origin: 64px 124px;
  transition: transform 0.3s ease;
}

.door.open {
  transform: scaleX(0.15);
}

.smoke {
  transform-box: fill-box;
  transform-origin: center;
  opacity: 0.8;
  animation: smoke 2.4s ease-out infinite;
}

.smoke-2 { animation-delay: 1.2s; }

@keyframes smoke {
  0% { transform: translateY(6px) scale(0.6); opacity: 0; }
  30% { opacity: 0.8; }
  100% { transform: translateY(-8px) scale(1.3); opacity: 0; }
}

.plate {
  margin-top: -2px;
  padding: 3px 14px;
  border: 3px solid #ffffff;
  border-radius: 999px;
  color: #ffffff;
  font-size: clamp(13px, 3.2vw, 18px);
  font-weight: 900;
  white-space: nowrap;
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.2);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}
</style>

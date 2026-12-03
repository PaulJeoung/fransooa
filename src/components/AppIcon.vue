<script setup>
import { computed } from 'vue';

// src/assets/icons/*.svg 를 이름으로 자동 등록 (예: <AppIcon name="star" />)
const ICONS = import.meta.glob('../assets/icons/*.svg', { eager: true, query: '?url', import: 'default' });

const props = defineProps({
  name: { type: String, required: true }
});

const src = computed(() => ICONS[`../assets/icons/${props.name}.svg`]);
</script>

<template>
  <img v-if="src" :src="src" class="app-icon" alt="" aria-hidden="true" draggable="false" />
</template>

<style scoped>
/* 이모지처럼 주변 글자 크기를 따라감 */
.app-icon {
  display: inline-block;
  width: 1em;
  height: 1em;
  vertical-align: -0.15em;
  pointer-events: none;
  user-select: none;
  -webkit-user-drag: none;
}
</style>

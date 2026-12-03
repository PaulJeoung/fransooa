<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import LoadingScreen from './components/LoadingScreen.vue';
import FloatingSnb from './components/FloatingSnb.vue';
import { HOME_MENU_ID, findMenu } from './menus.js';
import { setBgm } from './utils/bgm.js';

const isLoading = ref(true);
const currentScreen = ref(HOME_MENU_ID);
const currentMenu = computed(() => findMenu(currentScreen.value));

// 화면에 맞는 배경음악 재생 (로딩 화면에서는 무음)
watch(
  [isLoading, currentMenu],
  ([loading, menu]) => setBgm(loading ? null : menu.bgm),
  { immediate: true }
);

onMounted(() => {
  setTimeout(() => {
    isLoading.value = false; // 3초동안 inprogress 동작
  }, 3000);
});

function handleNavigate(target) {
  currentScreen.value = target;
}
</script>

<template>
  <main id="app">
    <LoadingScreen v-if="isLoading" />

    <template v-else>
      <component :is="currentMenu.component" :key="currentMenu.id" />

      <FloatingSnb @navigate="handleNavigate" /> <!-- SNB -->
    </template>
  </main>
</template>
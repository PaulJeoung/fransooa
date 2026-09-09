<script setup>
import { ref, onMounted } from 'vue';
import LoadingScreen from './components/LoadingScreen.vue';
import MainHome from './components/MainHome.vue';
import FloatingSnb from './components/FloatingSnb.vue';
import MagicDrawing from './components/games/MagicDrawing.vue';
import EmojiPop from './components/games/EmojiPop.vue';
import TraceDrawing from './components/games/TraceDrawing.vue';
import AnimalPiano from './components/games/AnimalPiano.vue';
import FransooaPuzzle from './components/games/FransooaPuzzle.vue';
import CardMatch from './components/games/CardMatch.vue';
import EmojiPopVersus from './components/games/EmojiPopVersus.vue';

const isLoading = ref(true);
const currentScreen = ref('home');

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
      <MainHome v-if="currentScreen === 'home'" />
      <CardMatch v-else-if="currentScreen === 'card-match'" />
      <FransooaPuzzle v-else-if="currentScreen === 'fransooa-puzzle'" />
      <AnimalPiano v-else-if="currentScreen === 'animal-piano'" />
      <TraceDrawing v-else-if="currentScreen === 'trace-drawing'" />
      <MagicDrawing v-else-if="currentScreen === 'magic-drawing'" />
      <EmojiPop v-else-if="currentScreen === 'emoji-pop'" />
      <EmojiPopVersus v-else-if="currentScreen === 'emoji-pop-versus'" />   

      <FloatingSnb @navigate="handleNavigate" /> <!-- SNB -->
    </template>
  </main>
</template>
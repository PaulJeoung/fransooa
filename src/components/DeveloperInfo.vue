<script setup>
import { ref, nextTick } from 'vue';
import { sfx } from '../utils/audio.js';
import AppIcon from './AppIcon.vue';

const emit = defineEmits(['close']);

const SITE_URL = 'https://gamdori.ochi.trade';
const CONTACT_EMAIL = 'kuni5458@gmail.com';

// 보호자 확인: 외부 링크(사이트, 메일)는 덧셈 문제를 맞혀야 열림
const pendingLink = ref(null); // 'site' | 'mail' | null
const question = ref({ a: 0, b: 0 });
const answer = ref('');
const isWrong = ref(false);
const answerInput = ref(null);

function newQuestion() {
  question.value = {
    a: Math.floor(Math.random() * 8) + 2,
    b: Math.floor(Math.random() * 8) + 2
  };
  answer.value = '';
}

async function askParent(kind) {
  sfx.tap();
  pendingLink.value = kind;
  isWrong.value = false;
  newQuestion();
  await nextTick();
  answerInput.value?.focus();
}

function cancelGate() {
  sfx.tap();
  pendingLink.value = null;
}

function openLink(kind) {
  if (kind === 'site') {
    // Android(Capacitor)에서는 외부 주소라 기본 브라우저로 열림
    window.open(SITE_URL, '_blank', 'noopener');
  } else {
    window.location.href = `mailto:${CONTACT_EMAIL}`;
  }
}

function submitAnswer() {
  if (Number(answer.value) === question.value.a + question.value.b) {
    const kind = pendingLink.value;
    pendingLink.value = null;
    openLink(kind);
    return;
  }
  sfx.wrong();
  isWrong.value = false;
  requestAnimationFrame(() => { isWrong.value = true; });
  newQuestion();
}

function close() {
  sfx.tap();
  emit('close');
}
</script>

<template>
  <div class="info-backdrop" @click.self="close">
    <div class="info-card" role="dialog" aria-label="개발자 정보">
      <button class="close-btn" aria-label="닫기" @click="close"><AppIcon name="close" /></button>

      <template v-if="!pendingLink">
        <h2 class="info-title"><AppIcon name="info" /> 만든 사람들</h2>
        <dl class="info-list">
          <div class="info-row">
            <dt>제작사</dt>
            <dd>오치상사 (Ochi Global)</dd>
          </div>
          <div class="info-row">
            <dt>제작자</dt>
            <dd>얍얍돌이, 겜돌이월드</dd>
          </div>
          <div class="info-row">
            <dt>개발사이트</dt>
            <dd><button class="link-btn" @click="askParent('site')">{{ SITE_URL }}</button></dd>
          </div>
          <div class="info-row">
            <dt>문의</dt>
            <dd><button class="link-btn" @click="askParent('mail')">{{ CONTACT_EMAIL }}</button></dd>
          </div>
        </dl>
      </template>

      <form v-else class="gate" :class="{ shake: isWrong }" @submit.prevent="submitAnswer">
        <h2 class="info-title">보호자 확인</h2>
        <p class="gate-desc">
          {{ pendingLink === 'site' ? '개발사이트를 열려면' : '메일을 보내려면' }}<br />
          아래 문제를 풀어 주세요.
        </p>
        <label class="gate-question">
          {{ question.a }} + {{ question.b }} =
          <input
            ref="answerInput"
            v-model="answer"
            class="gate-input"
            type="text"
            inputmode="numeric"
            maxlength="2"
            autocomplete="off"
            aria-label="정답 입력"
          />
        </label>
        <div class="gate-actions">
          <button type="button" class="gate-btn cancel" @click="cancelGate">취소</button>
          <button type="submit" class="gate-btn ok" :disabled="!answer">확인</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.info-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 2000;
  padding: 16px;
  box-sizing: border-box;
}

.info-card {
  position: relative;
  width: min(420px, 100%);
  max-height: 100%;
  overflow-y: auto;
  background: #ffffff;
  border: 4px solid #ffeaa7;
  border-radius: 26px;
  padding: 22px 22px 18px;
  box-sizing: border-box;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.3);
  color: #2d3436;
}

.close-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: none;
  background: #ff7675;
  font-size: 18px;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
}

.info-title {
  margin: 0 0 14px;
  font-size: 22px;
  font-weight: 900;
  color: #17a0df;
}

.info-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.info-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  background: #f5f9ff;
  border-radius: 14px;
  padding: 8px 12px;
}

.info-row dt {
  font-size: 12px;
  font-weight: 800;
  color: #8395a7;
}

.info-row dd {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  word-break: break-all;
}

.link-btn {
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  color: #0984e3;
  text-decoration: underline;
  text-align: left;
  cursor: pointer;
}

.gate {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.gate-desc {
  margin: 0 0 14px;
  font-size: 15px;
  font-weight: 700;
  color: #576574;
}

.gate-question {
  font-size: 28px;
  font-weight: 900;
  display: flex;
  align-items: center;
  gap: 10px;
}

.gate-input {
  width: 72px;
  height: 52px;
  font-size: 28px;
  font-weight: 900;
  text-align: center;
  border: 3px solid #74b9ff;
  border-radius: 14px;
  outline: none;
}

.gate-actions {
  display: flex;
  gap: 12px;
  margin-top: 18px;
}

.gate-btn {
  min-width: 100px;
  padding: 10px 18px;
  border: none;
  border-radius: 999px;
  font-size: 17px;
  font-weight: 900;
  color: #ffffff;
  cursor: pointer;
}

.gate-btn.cancel { background: #8395a7; }
.gate-btn.ok { background: #1dd1a1; }
.gate-btn:disabled { opacity: 0.5; cursor: default; }

.shake { animation: shake 0.35s; }

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-8px); }
  75% { transform: translateX(8px); }
}
</style>

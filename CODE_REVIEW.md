# 프랑수아 놀이터 — 코드 점검 보고서

- 점검일: 2026-12-02
- 기준 커밋: `48e3d64` (main)
- 범위: `src/` 전체(Vue 컴포넌트 10개, 데이터 2개), `public/` 에셋 참조, `android/` 설정, `package.json`, `capacitor.config.json`, `index.html`
- 방법: 읽기 전용 정적 분석. 빌드·테스트·실행은 하지 않았다.

---

## 1. 요약

| 구분 | 건수 | 핵심 |
|---|---|---|
| 🔴 높음 (실제 오류) | 4 | 이미지 경로 오류, Capacitor 버전 불일치, 타이머 누수 2건 |
| 🟠 중간 (UX/안정성) | 6 | AudioContext 누수, 반응성 오용, 리사이즈 시 그림 초기화, 멀티터치 |
| 🟡 낮음 (개선) | 6 | 좌표 0 처리, 100vh, 캔버스 해상도, 에셋 용량, 미사용 코드, 메뉴 구조 |
| 🔐 보안/정책 | 8 | **타사 캐릭터 IP 사용(최우선)**, 아동 앱 정책, Android 설정 |

**확인된 양호 항목**: 외부 네트워크 호출(fetch), `localStorage`/쿠키, `v-html`/`innerHTML`, `eval`이 없다. 개인정보 수집·광고·추적 SDK도 없다. 저장소와 git 이력에서 키스토어, `.env`, `google-services.json` 같은 비밀 파일은 발견되지 않았다.

---

## 2. 🔴 높음 — 실제 오류

### H1. 짝꿍 찾기 '햇살 농장' 테마 이미지 전부 깨짐
- 위치: [CardMatch.vue:12](src/components/games/CardMatch.vue:12)
- 현상: 테마 키가 `new_farm`이어서 `/images/character_world/character_new_farm_N.webp`를 요청한다. 실제 파일명은 `character_newfarm_N.webp`이다. 9장 모두 404가 나고, '이것저것'(랜덤) 모드에서도 1/13 확률로 걸린다.
- 재현: 짝꿍 찾기 → 테마 드롭다운 '🐑 햇살 농장' 선택
- 권장: 키를 `newfarm`으로 변경한다(또는 파일명을 변경).

### H2. Capacitor 패키지 버전 불일치 → Android 빌드 위험
- 위치: `package.json`, `android/variables.gradle`, `android/build.gradle`, `android/app/build.gradle`
- 현상:
  - `@capacitor/core`, `@capacitor/android`는 **8.5.1**인데 `@capacitor/cli`는 **7.6.9**다.
  - `android/` 프로젝트는 v7 템플릿 그대로다. AGP 8.7.2, Gradle 8.11.1, `minSdkVersion 23`이다.
  - `variables.gradle`은 `compileSdk/targetSdk 35`인데 `app/build.gradle`은 `36`으로 하드코딩돼 있어 값이 이중으로 관리된다.
- 영향: Capacitor 8 네이티브 라이브러리는 더 높은 minSdk와 AGP/Gradle 버전을 요구한다. `npx cap sync` 또는 Gradle 빌드가 실패하거나 경고가 날 수 있다. CLI 7이 생성하는 파일과 런타임 8이 서로 어긋날 수도 있다.
- 권장: `@capacitor/cli`를 8.x로 맞춘 뒤 `npx cap migrate`로 android 프로젝트를 갱신한다. 그다음 `app/build.gradle`의 SDK 하드코딩을 `rootProject.ext` 참조로 통일한다. (별도 승인 대상: 빌드/의존성 변경)

### H3. 퍼즐 완료 직후 메뉴 이동 시 타이머 누수
- 위치: [FransooaPuzzle.vue:339](src/components/games/FransooaPuzzle.vue:339)
- 현상: 모든 조각을 맞추면 `setTimeout(startRound, 2000)`가 실행되는데, 이 타이머 ID를 저장하지 않는다. 2초 안에 다른 메뉴로 이동하면, 언마운트된 뒤에 `startRound()` → `startTimer()`가 새 `setInterval`을 만든다. 이 인터벌은 `onUnmounted`가 이미 지나간 뒤라 영원히 해제되지 않는다.
- 영향: 다른 게임을 하는 중에 퍼즐의 째깍 소리(마지막 5초)와 실패음이 재생된다. 반복할수록 누적된다.
- 권장: timeout ID를 변수에 저장해 `onUnmounted`에서 `clearTimeout`한다. 추가로 마운트 여부 플래그를 확인한다.

### H4. 짝꿍 찾기 — 이전 판의 판정 타이머가 새 판을 오염
- 위치: [CardMatch.vue:230-256](src/components/games/CardMatch.vue:230)
- 현상: 짝 판정 `setTimeout`(일치 350ms / 불일치 850ms)을 추적하지 않는다. 판정 대기 중에 난이도·시간·테마 버튼을 누르면 `setupBoard()`로 `matchedCount`가 0이 된 직후, 이전 판의 콜백이 `matchedCount += 1`을 실행한다.
- 영향:
  - 새 판이 짝 하나를 덜 찾고도 클리어 처리된다(2×2는 1쌍만 맞춰도 클리어).
  - 시간 초과(`finishGame(false)`) 직후 대기 중이던 콜백이 `finishGame(true)`를 다시 호출해 결과를 덮어쓴다.
  - 사전 노출(preview) 중에 `isLock`이 풀린다.
- 권장: 판정 timeout ID를 보관해 `startGame()`과 `onUnmounted`에서 해제한다. 또는 판 번호(gameId)를 증가시키고 콜백에서 일치 여부를 확인한다. 콜백 안에서도 `isPlaying` 여부를 확인한다.

---

## 3. 🟠 중간 — UX / 안정성

### M1. AudioContext 누수
- 위치: 7개 컴포넌트(MainHome, AnimalPiano, CardMatch, EmojiPop, EmojiPopVersus, FransooaPuzzle, MagicDrawing, TraceDrawing)
- 현상: 화면에 들어갈 때마다 `new AudioContext()`를 만들고, 나갈 때 `close()`하지 않는다.
- 영향: 메뉴를 반복 이동하면 오디오 하드웨어 리소스가 쌓인다. 일부 Android WebView나 브라우저는 동시 생성 개수에 제한이 있어서 결국 소리가 나지 않거나 예외가 발생할 수 있다. 같은 사운드 함수(팝, 팡파레, 경고음)도 7개 파일에 중복돼 있다.
- 권장: `src/utils/audio.js` 같은 공용 모듈에 AudioContext 싱글턴과 공통 효과음 함수를 둔다. (신규 메뉴를 추가할 때도 재사용 가능)

### M2. 비누방울 이동 로직이 '우연히' 동작
- 위치: [EmojiPop.vue:167](src/components/games/EmojiPop.vue:167), [EmojiPopVersus.vue:125](src/components/games/EmojiPopVersus.vue:125)
- 현상: `targets.value.push(targetObj)` 이후에도 `setInterval` 안에서 **원본(raw) 객체** `targetObj.x/y`를 수정한다. Vue 프록시를 거치지 않아서 반응성이 트리거되지 않는다. 지금은 1초 타이머(`timeLeft`)가 컴포넌트 전체를 리렌더할 때 같이 반영될 뿐이다.
- 영향: 타이머 구조를 바꾸거나 비누방울을 하위 컴포넌트로 분리하면 바로 움직임이 멈춘다.
- 권장: push한 뒤 `targets.value.at(-1)`(프록시)를 수정하거나, 하나의 rAF/interval에서 `targets.value`를 일괄 갱신한다(개당 interval도 제거됨).

### M3. 대결 모드 부스터 구간 과부하 / 세로 전환 시 진행 지속
- 위치: [EmojiPopVersus.vue:228-246](src/components/games/EmojiPopVersus.vue:228)
- 현상: 마지막 5초 동안 160ms마다 최대 4개를 생성하고, 각 방울에 `setInterval`과 `setTimeout`이 1개씩 붙는다. 동시에 약 90개 이상의 방울과 타이머가 존재한다. 또 세로 회전 안내 오버레이(`isPortrait`)가 떠 있는 동안에도 게임과 타이머가 계속 진행된다.
- 권장: M2의 일괄 갱신 구조로 바꾸고 최대 동시 개수를 제한한다. 세로 모드에서는 일시정지한다.

### M4. 화면 크기가 바뀌면 그리던 그림이 초기화
- 위치: [MagicDrawing.vue:191](src/components/games/MagicDrawing.vue:191), [TraceDrawing.vue:288](src/components/games/TraceDrawing.vue:288)
- 현상: `resize` 이벤트마다 캔버스를 새로 만든다(`resetCanvas` / `renderLetterBase`).
- 영향: 모바일 웹에서는 주소창이 접히고 펼쳐지거나 시스템 내비게이션 바가 바뀔 때도 resize가 발생해서, 아이가 칠하던 진행이 통째로 사라진다. 매직 드로잉은 모바일↔데스크톱 경계를 넘을 때 그림도 바뀐다.
- 권장: 너비/높이가 의미 있게 바뀌었을 때(예: 회전)만 초기화하거나, 기존 캔버스 내용을 복사해 스케일 보존한다. resize는 debounce한다.

### M5. 퍼즐 멀티터치 / 드래그 취소 / 회전 문제
- 위치: [FransooaPuzzle.vue:273-314](src/components/games/FransooaPuzzle.vue:273)
- 현상:
  - `activeDragId` 하나만 관리하고 `pointerId`를 구분하지 않는다. 두 번째 손가락이 닿으면 기존 조각이 그 위치로 튄다(영유아는 여러 손가락 터치가 흔함).
  - `pointercancel` 처리가 없어서, 시스템 제스처 등으로 취소되면 드래그 상태가 남는다.
  - 조각과 실루엣 좌표를 생성 시점의 px로 고정한다. 회전하거나 리사이즈하면 화면 밖으로 나갈 수 있다.
- 권장: `pointerId`를 저장하고 일치할 때만 이동한다. `pointercancel`도 `pointerup`처럼 처리한다. 좌표는 %로 저장하거나 resize 시 재배치한다.

### M6. 추적되지 않는 setTimeout 패턴 (공통)
- 위치: MagicDrawing `calculateClearedArea`(2.2초 후 `nextArt`), TraceDrawing `triggerCelebration`(2.2초 후 `nextItem`), EmojiPop 버스트·소멸 타이머 등
- 현상: 축하 중에 '섞어요' 또는 '다음' 버튼을 누르면 자동 전환이 한 번 더 일어나 그림이 연속으로 두 번 바뀐다. 언마운트 뒤에도 콜백이 실행된다(현재는 null 체크로 대부분 무해).
- 권장: 컴포넌트별 timeout 목록을 관리하고 언마운트/재시작 시 일괄 해제한다. H3·H4와 함께 공용 헬퍼로 정리하면 효율적이다.

---

## 4. 🟡 낮음 — 개선 권장

| # | 내용 | 위치 | 권장 |
|---|---|---|---|
| L1 | `e.clientX \|\| e.touches...` 패턴은 clientX가 0(화면 왼쪽 끝)이면 `undefined`가 되어 `NaN` 좌표가 된다 | Puzzle, EmojiPop, Versus, AnimalPiano, MainHome | `e.clientX ?? ...` 사용 |
| L2 | `100vh` 사용 + viewport에 `viewport-fit=cover` 없음 → 모바일 웹에서 하단이 잘리고 `env(safe-area-inset-*)`가 항상 0 | 전 컴포넌트, `index.html` | `100dvh` 병기, meta에 `viewport-fit=cover` |
| L3 | 캔버스가 `devicePixelRatio`를 반영하지 않아 고해상도 폰에서 글자와 그림이 흐림 | MagicDrawing, TraceDrawing | 캔버스 크기 × DPR, `ctx.scale` |
| L4 | 로딩 화면 3초 고정, 에셋 프리로드 없음. `public/images` 31MB(artworks 9.3MB, trace 6.9MB, piano 5.4MB가 PNG) | `App.vue`, `public/` | PNG → WebP 변환(APK·웹 용량, 로딩 속도) |
| L5 | 미사용 코드: `isLeftTouch` 변수, `src/style.css`(어디서도 import 안 됨), MainHome 캐릭터 `name: ''` | [EmojiPopVersus.vue:158](src/components/games/EmojiPopVersus.vue:158) 등 | 정리 |
| L6 | 메뉴가 `App.vue`의 v-if 체인과 `FloatingSnb.vue` 버튼 목록 두 곳에 하드코딩 | [App.vue](src/App.vue), [FloatingSnb.vue](src/components/FloatingSnb.vue) | **신규 메뉴 추가 전** 메뉴 정의 배열 1개(id, 라벨, 아이콘, 컴포넌트, 가로전용 여부)로 통합하고 `<component :is>`로 렌더 |

---

## 5. 🔐 보안 / 배포 / 정책

### S1. (높음·정책) 타사 캐릭터 IP 사용 — 최우선 확인
- 위치: [artworks.js](src/assets/artworks.js)(아기상어, 코코멜론, 코코몽, 뽀로로), [AnimalPiano.vue:6-8](src/components/games/AnimalPiano.vue:6)(핑크퐁, 아기상어 이미지), [CardMatch.vue:6-8](src/components/games/CardMatch.vue:6)(아기상어, 뽀로로, 타요 테마), [MainHome.vue:5-8](src/components/MainHome.vue:5)
- 위험: 권리자 라이선스 없이 상표·캐릭터 이미지나 이름을 쓰면 Google Play **지적재산권 정책** 위반이 된다. 권리자 신고만으로 앱 삭제나 개발자 계정 경고로 이어질 수 있다. 코드 결함보다 실질 위험이 크다.
- 권장: 라이선스가 없다면 자체 캐릭터나 일반 동물 이미지로 교체하고, 파일명과 표시 텍스트에서도 상표명을 제거한다.

### S2. (중간) 아동 대상 앱 — Play 가족 정책
- 코드상 데이터 수집과 광고가 없어 양호하다.
- 확인 필요(Play Console): 타깃 연령층 설정, 데이터 보안 양식('수집 안 함'), 개인정보처리방침 URL 등록. 이후 광고·분석 SDK를 추가할 때는 가족 정책 인증 SDK만 사용해야 한다.

### S3. (중간) `android:allowBackup="true"`
- 위치: `android/app/src/main/AndroidManifest.xml`
- 현재는 저장 데이터가 없어 영향이 작다. 진행도 저장 같은 기능을 추가할 예정이면 `false` 또는 `dataExtractionRules`로 범위를 지정하는 것을 권장.

### S4. (낮음) FileProvider 경로 범위 과다
- 위치: `android/app/src/main/res/xml/file_paths.xml` — `<external-path path=".">`
- Capacitor 기본 템플릿 그대로다. 파일 공유 기능을 쓰지 않으면 범위를 축소하거나 제거한다.

### S5. (낮음) 릴리스 빌드 설정
- `minifyEnabled false`(코드 축소/난독화 없음), Kotlin BOM 1.8.22 구버전, 사용하지 않는 `google-services` classpath. H2의 버전 정렬과 함께 정리한다.

### S6. (낮음) `.gitignore` 보강
- 현재 저장소와 이력에서 비밀 파일 유출은 **확인되지 않았다**.
- 예방 차원에서 `*.jks`, `*.keystore`, `key.properties`, `android/app/google-services.json` 추가를 권장한다.

### S7. (정보) 식별자·표시명
- `namespace com.onrender.fransooa`와 `applicationId com.gamdori.fransooa`가 다르다(동작에는 문제없음, 혼동 주의). `applicationId`는 Play 등록 후 변경할 수 없다.
- 앱 라벨이 `fransooa-playground`(strings.xml)다. 기기 홈 화면에 보이는 이름이므로 의도한 이름인지 확인한다. `versionName "1.0"` / `versionCode 2`는 다음 배포 때 증가가 필요하다.

### S8. (낮음·웹) CSP / 의존성
- `index.html`에 Content-Security-Policy가 없다. 외부 리소스를 쓰지 않으므로 `default-src 'self'` 수준의 CSP를 적용하기 쉽다(웹 배포 서버 헤더로 적용 권장).
- 의존성 버전(Vue 3.5.41, Vite 8.2.2, Capacitor 8.5.1)은 최신 계열이다. 알려진 취약점 여부는 아래 `npm audit`으로 확인이 필요하다.

---

## 6. 기능 추가 전 권장 정리 순서

1. **H1** new_farm 키 수정 (1줄, 즉시 가능)
2. **H3, H4, M6** 타이머/timeout 정리 (퍼즐, 짝꿍 찾기 우선)
3. **H2, S5** Capacitor 버전 정렬 (`@capacitor/cli` 8 + `npx cap migrate`)
4. **M1** 오디오 공용 모듈화
5. **L6** 메뉴 정의 통합 → 신규 메뉴 추가 작업의 기반
6. **S1** 타사 IP 이미지 교체 검토 (배포 정책 위험)

각 단계는 별도로 계획을 세우고 승인을 받은 뒤 진행한다.

---

## 7. 직접 확인할 명령

```powershell
npm ci
```
```powershell
npm run build
```
→ `dist/` 생성, 에러 없음 예상

```powershell
npm audit
```
→ 취약점 목록 확인 (결과를 공유하면 분석)

```powershell
npx cap doctor
```
→ core/android/cli 버전 불일치 경고 예상 (H2)

**수동 재현**
- 짝꿍 찾기 → 테마 '🐑 햇살 농장' 선택 → 카드 이미지 깨짐 (H1)
- 퍼즐을 모두 맞춘 직후 2초 안에 다른 메뉴로 이동 → 약 55초 뒤 째깍 소리와 실패음 재생 (H3, 60초 모드 기준)
- 짝꿍 찾기에서 카드 두 장을 뒤집은 직후 바로 '2×2' 버튼 클릭 → 새 판에서 한 쌍만 맞춰도 클리어 (H4)

// 메뉴 정의 (App.vue 화면 전환과 FloatingSnb 메뉴 목록이 함께 사용)
// 새 메뉴 추가: 컴포넌트를 만들고 아래 배열에 한 줄 추가
//   id: 화면 식별자 / label: 메뉴 이름 / icon: AppIcon 이름
//   labelIcon: 라벨 뒤에 붙는 아이콘(선택) / landscapeOnly: 가로·데스크톱에서만 노출(선택)
//   style: 메뉴 버튼 강조 스타일 'home' | 'versus' (선택)
//   bgm: 배경음악 곡 이름 (utils/bgm.js의 TRACKS, 없으면 무음)
import MainHome from './components/MainHome.vue';
import AnimalPiano from './components/games/AnimalPiano.vue';
import TraceDrawing from './components/games/TraceDrawing.vue';
import MagicDrawing from './components/games/MagicDrawing.vue';
import EmojiPop from './components/games/EmojiPop.vue';
import FransooaPuzzle from './components/games/FransooaPuzzle.vue';
import CardMatch from './components/games/CardMatch.vue';
import EmojiPopVersus from './components/games/EmojiPopVersus.vue';
import CountingGame from './components/games/CountingGame.vue';
import SortingGame from './components/games/SortingGame.vue';

export const HOME_MENU_ID = 'home';

export const MENUS = [
  { id: HOME_MENU_ID, label: '메인 놀이터', icon: 'home', component: MainHome, style: 'home', bgm: 'home' },
  { id: 'animal-piano', label: '퐁퐁 동물 피아노', icon: 'piano', component: AnimalPiano }, // 아이가 직접 연주하므로 배경음악 없음
  { id: 'trace-drawing', label: '한글·숫자 그리기', icon: 'pencil', component: TraceDrawing, bgm: 'calm' },
  { id: 'magic-drawing', label: '쓱쓱 싹싹 매직 손가락', icon: 'palette', component: MagicDrawing, bgm: 'calm' },
  { id: 'emoji-pop', label: '비누방울 팡팡', icon: 'balloon', component: EmojiPop, bgm: 'bouncy' },
  { id: 'fransooa-puzzle', label: '프랑수아를 맞춰요', icon: 'puzzle', component: FransooaPuzzle, bgm: 'calm' },
  { id: 'card-match', label: '짝꿍 찾기 놀이', icon: 'cards', component: CardMatch, bgm: 'bouncy' },
  { id: 'counting-game', label: '몇 개일까?', icon: 'count', component: CountingGame, bgm: 'bouncy' },
  { id: 'sorting-game', label: '누구 집일까?', icon: 'basket', component: SortingGame, bgm: 'calm' },
  {
    id: 'emoji-pop-versus',
    label: '비누방울 팡팡 대결',
    icon: 'swords',
    labelIcon: 'fire',
    component: EmojiPopVersus,
    landscapeOnly: true,
    style: 'versus',
    bgm: 'battle'
  }
];

// id로 메뉴 찾기 (없는 id면 홈)
export function findMenu(id) {
  return MENUS.find(m => m.id === id) || MENUS.find(m => m.id === HOME_MENU_ID);
}

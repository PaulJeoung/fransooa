// 자체 캐릭터 (과일 / 공룡 / 동물 친구들) 이미지 목록
const friend = (group, id, name) => ({ id, name, image: `/images/friends/${group}_${id}.webp` });

export const FRIENDS = {
  fruit: [
    friend('fruit', 'strawberry', '딸기'),
    friend('fruit', 'banana', '바나나'),
    friend('fruit', 'apple', '사과'),
    friend('fruit', 'orange', '오렌지'),
    friend('fruit', 'watermelon', '수박'),
    friend('fruit', 'grape', '포도'),
    friend('fruit', 'peach', '복숭아'),
    friend('fruit', 'pineapple', '파인애플')
  ],
  dino: [
    friend('dino', 'brachio', '브라키오사우루스'),
    friend('dino', 'triceratops', '트리케라톱스'),
    friend('dino', 'trex', '티라노사우루스'),
    friend('dino', 'stego', '스테고사우루스'),
    friend('dino', 'ptero', '프테라노돈'),
    friend('dino', 'parasaur', '파라사우롤로푸스'),
    friend('dino', 'ankylo', '안킬로사우루스'),
    friend('dino', 'spino', '스피노사우루스')
  ],
  animal: [
    friend('animal', 'bear', '곰'),
    friend('animal', 'rabbit', '토끼'),
    friend('animal', 'tiger', '호랑이'),
    friend('animal', 'pig', '돼지'),
    friend('animal', 'elephant', '코끼리'),
    friend('animal', 'lion', '사자'),
    friend('animal', 'penguin', '펭귄'),
    friend('animal', 'koala', '코알라')
  ]
};

export const ALL_FRIEND_IMAGES = Object.values(FRIENDS).flat().map(f => f.image);

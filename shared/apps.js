/* 앱 목록 - 런처와 부모님 설정에서 공통 사용 */
window.KIDLAB_APPS = [
  { id: 'hangul',   name: '한글 놀이',   icon: '', svg: 'icons/app-hangul.svg', color: '#ff8fa3', desc: '자음·모음, 글자 만들기, 낱말 읽기, 따라 쓰기', cat: '한글', how: '글자를 눌러 소리를 듣고, 맞는 그림을 골라요.' },
  { id: 'english',  name: '영어 놀이',   icon: '🔤', color: '#7fc8ff', desc: 'ABC, 그림 낱말, 영단어 1~5단계(120개), 따라 쓰기', cat: '영어', how: '영어 글자를 듣고 같은 것을 찾아요.' },
  { id: 'math',     name: '수학 놀이',   icon: '🔢', color: '#ffd166', desc: '세기, 더하기, 빼기, 비교, 숫자 따라 쓰기', cat: '수학', how: '그림을 세어 보고 맞는 숫자를 눌러요.' },
  { id: 'batchim',  name: '받침 놀이',   icon: '', svg: 'icons/app-batchim.svg', color: '#ffb3c6', desc: '받침 소리, 듣고 고르기, 받침 바꾸기, 받침 글자 쓰기', cat: '한글', how: '받침 소리를 듣고, 알맞은 받침을 골라요.' },
  { id: 'wordmake', name: '낱말 만들기', icon: '🧩', color: '#ffd6a5', desc: '글자 카드를 붙여 낱말 완성, 빠진 글자', cat: '한글', how: '그림을 보고 글자 카드를 차례대로 눌러요.' },
  { id: 'sentence', name: '문장 읽기',   icon: '📝', color: '#caffbf', desc: '문장 읽고 그림 고르기(누가·무엇을·어디에 가요·타요·누구와·크기·수·위아래), 이/가 을/를', cat: '읽기', how: '문장을 읽고 맞는 그림을 골라요. 모르는 낱말은 눌러 봐요.' },
  { id: 'books',    name: '읽기 책',     icon: '📚', color: '#9bf6ff', desc: '한 쪽씩 읽는 그림책 40권(옛이야기·탈무드 포함)과 질문', cat: '읽기', how: '책을 한 쪽씩 넘기며 읽어요. 낱말을 누르면 읽어 줘요.' },
  { id: 'listen',   name: '듣고 맞히기', icon: '👂', color: '#a0c4ff', desc: '짧은 이야기 50편을 듣고 질문에 답하기', cat: '읽기', how: '이야기를 잘 듣고, 그림으로 답해요.' },
  { id: 'sounds',   name: '소리 놀이',   icon: '👏', color: '#bdb2ff', desc: '글자 수 세기, 소리 합치기, 첫소리·끝소리', cat: '한글', how: '귀로 듣고 소리를 세거나 합쳐 봐요.' },
  { id: 'vocab',    name: '낱말 뜻 놀이', icon: '💡', color: '#fdffb6', desc: '같은 편, 반대말, 움직임 말, 꾸미는 말', cat: '우리말', how: '낱말의 뜻에 맞는 그림을 골라요.' },
  { id: 'passage',  name: '읽기 지문',   icon: '📰', color: '#d6e4ff', desc: '초등 1학년~중학교 1학년 수준별 글 105편과 독해 문제', cat: '읽기', how: '글을 읽고 문제를 풀어요. 글은 언제든 다시 볼 수 있어요.' },
  { id: 'sequence', name: '이야기 순서', icon: '🎬', color: '#ffc6ff', desc: '이야기 90개 그림 카드 순서 맞추기, 다음 장면 맞히기', cat: '읽기', how: '먼저 일어난 일부터 차례대로 눌러요.' },
  { id: 'hanja',    name: '한자 놀이',   icon: '', svg: 'icons/app-hanja.svg', color: '#e7c6a5', desc: '기초 한자 31자 뜻·소리, 요일 한자, 필순 따라 쓰기, 천자문 16구절', cat: '한자·고전', how: '한자의 뜻과 소리를 익히고, 순서대로 따라 써요.' },
  { id: 'korean',   name: '우리말 탐험', icon: '💬', color: '#b9e8c8', desc: '학년별 낱말 뜻(초1~6), 속담·사자성어·관용어 50개씩', cat: '우리말', how: '낱말과 속담의 뜻을 읽고 알맞은 것을 골라요. 맞히면 풀이와 예문을 보여 줘요.' },
  { id: 'classic',  name: '고전 한 문장', icon: '📜', color: '#f3e3c3', desc: '논어·맹자·명심보감·노자·탈무드 명구 52개, 오늘의 한 문장, 필사', cat: '한자·고전', how: '옛 책의 좋은 말을 읽고, 회색 글자 위에 따라 써요.' },
  { id: 'shapes',   name: '모양·색깔',   icon: '🔷', color: '#b8e0d2', desc: '모양 찾기, 색 맞추기, 패턴', cat: '수학', how: '같은 모양과 같은 색을 찾아 눌러요.' },
  { id: 'clock',    name: '시계 놀이',   icon: '⏰', color: '#c3b1e1', desc: '몇 시일까? 시계 읽기', cat: '수학', how: '시계 바늘을 보고 몇 시인지 골라요.' },
  { id: 'calc',     name: '계산기',     icon: '🧮', color: '#a7c7ff', desc: '휴대폰 계산기, 숫자 읽기, 자릿값', cat: '수학', how: '숫자 단추를 눌러 계산하고, 읽어 주는 소리를 들어요.' },
  { id: 'blocks',   name: '숫자 블록',   icon: '🧱', color: '#ffc09f', desc: '블록을 쌓아 1~100 수 익히기, 짝꿍 수, 홀짝', cat: '수학', how: '블록을 쌓았다 빼면서 수를 익혀요.' },
  { id: 'science',  name: '과학 탐험',   icon: '🔬', color: '#9be7a0', desc: '동물, 날씨, 우리 몸, 뜨고 가라앉기', cat: '과학·사회', how: '그림을 보고 맞는 답을 골라요.' },
  { id: 'daily',    name: '생활 습관',   icon: '', svg: 'icons/app-daily.svg', color: '#ffe0b3', desc: '순서 맞추기, 옷 고르기, 정리하기', cat: '생활', how: '하루 순서를 차례대로 골라요.' },
  { id: 'feelings', name: '마음 알기',   icon: '😊', color: '#ffc6ff', desc: '표정 읽기, 어떻게 할까요?', cat: '생활', how: '표정을 보고 어떤 마음인지 골라요.' },
  { id: 'safety',   name: '안전 지킴이', icon: '🚦', color: '#ffb3a7', desc: '신호등, 위험한 것, 119', cat: '생활', how: '위험한 것을 찾고, 신호등을 지켜요.' },
  { id: 'shop',     name: '가게 놀이',   icon: '🛒', color: '#ffe4a1', desc: '동전 세기, 물건 사기', cat: '생활', how: '동전을 세어 물건 값을 내요.' },
  { id: 'phonics',  name: '파닉스',     icon: '🔡', color: '#bde0fe', desc: '글자 읽고 그림 고르기, 가운데 소리, 끝소리가 같은 말(라임), 듣고 낱말', cat: '영어', how: '영어 글자 소리를 모아 낱말을 읽어요.' },
  { id: 'esent',    name: '영어 문장',   icon: '🗣️', color: '#caf0f8', desc: 'It is a cat. / I like apples. / Let\'s play. 문장 틀 13가지, 그림 보고 문장, 듣고 그림, 문장 만들기', cat: '영어', how: '그림을 보고 알맞은 영어 문장을 골라요.' },
  { id: 'ebooks',   name: '영어 그림책', icon: '📗', color: '#d8f3dc', desc: '6~7쪽 영어 그림책 14권, 낱말 누르면 읽어 주기, 다 읽으면 질문', cat: '영어', how: '영어 문장을 듣고 한 쪽씩 넘겨요. 낱말을 누르면 읽어 줘요.' },
  { id: 'space',    name: '쌓기나무·칠교', icon: '🧊', color: '#ffe5a0', desc: '쌓기나무 개수·바닥 자리·앞과 옆에서 본 모양, 칠교 22가지(7조각 포함)', cat: '수학', how: '보이지 않는 나무도 생각해서 세어요. 칠교는 조각을 끌어다 놓아요.' },
  { id: 'wordmath', name: '이야기 수학', icon: '➗', color: '#fde4cf', desc: '글을 읽고 푸는 수학 문제, 알맞은 식 고르기, 필요 없는 수 가려내기', cat: '수학', how: '문제를 끝까지 읽고 무엇을 묻는지 찾아요.' },
  { id: 'earth',    name: '지구 지킴이', icon: '♻️', color: '#b7e4c7', desc: '분리배출, 아껴 쓰기, 먹이와 먹이 사슬, 오늘의 지구 약속', cat: '과학·사회', how: '어디에 버릴지, 어떻게 아낄지 골라요.' },
  { id: 'world',    name: '세계 여행',   icon: '🌍', color: '#a9def9', desc: '20개 나라 국기, 인사말, 유명한 것, 대륙', cat: '과학·사회', how: '국기를 보고 어느 나라인지 찾아요.' },
  { id: 'money',    name: '내 저금통',   icon: '🐷', color: '#ffc8dd', desc: '용돈 모으기, 필요한 것과 갖고 싶은 것, 알뜰 비교, 저축 계획', cat: '과학·사회', how: '사고 싶은 것을 참고 모을지 스스로 골라요.' },
  { id: 'media',    name: '진짜일까?',   icon: '🔍', color: '#e2ece9', desc: '광고와 정보 구별, 믿을 만한지 확인, 부풀린 제목, 내 정보 지키기, 수상한 링크', cat: '디지털', how: '인터넷 글을 보고 어떻게 할지 골라요.' },
  { id: 'aiteach',  name: 'AI 가르치기', icon: '🧠', color: '#dee2ff', desc: '로봇에게 예를 보여 주며 가르치고 시험하기, 한쪽만 가르치면 생기는 실수', cat: '디지털', how: '로보에게 이름표를 붙여 가르치고, 로보가 맞는지 확인해요.' },
  { id: 'typing',   name: '자판 연습',   icon: '⌨️', color: '#e9ecef', desc: '한글 두벌식·영문 자리 익히기, 낱말 치기, 분당 타수', cat: '디지털', how: '노란 자판을 보고 알맞은 손가락으로 눌러요.' },
  { id: 'think',    name: '생각 놀이',   icon: '🤔', color: '#c5e1a5', desc: '저울 생각, 수·그림·기호 규칙 찾기, 전개도와 주사위, 도형 모두 세기, 누가 했을까, 숫자 퍼즐(4·6·9칸)', cat: '두뇌·놀이', how: '그림과 수를 잘 보고 규칙을 찾아요. 어떻게 알았는지 말해 봐요.' },
  { id: 'memory',   name: '기억 카드',   icon: '🃏', color: '#a0e7e5', desc: '같은 그림 짝 맞추기', cat: '두뇌·놀이', how: '카드를 뒤집어 같은 그림을 찾아요.' },
  { id: 'maze',     name: '미로 탐험',   icon: '🧭', color: '#c9f2c7', desc: '화살표로 길 찾기', cat: '두뇌·놀이', how: '화살표를 눌러 길을 찾아가요. 손가락으로 밀어도 돼요.' },
  { id: 'aidraw',   name: 'AI 그림 맞히기', icon: '🖍️', color: '#d9c8f5', desc: '그림을 그리면 AI가 알아맞히기(100가지), 제시어 그리기 5단계, 마음대로 그리기, 내 그림 가르치기, 종이 그림 카메라로 비추기. 그림은 기기 밖으로 나가지 않음', cat: '디지털', how: '말해 주는 것을 그려요. AI가 알아맞히면 성공! 처음 한 번만 AI를 받아요.' },
  { id: 'coding',   name: '로봇 코딩',   icon: '🤖', color: '#cfd8ff', desc: '명령 블록으로 로봇 움직이기', cat: '디지털', how: '명령을 차례로 놓고 시작을 눌러요.' },
  { id: 'draw',     name: '그림 그리기', icon: '🎨', color: '#ffd9e8', desc: '자유 그림, 색칠하기, 내 갤러리', cat: '창작', how: '색을 고르고 손가락으로 그려요.' },
  { id: 'music',    name: '음악 놀이',   icon: '🎹', color: '#d0f4de', desc: '피아노, 리듬 따라하기, 동요', cat: '창작', how: '아래 건반을 눌러 노래를 쳐요.' },
  { id: 'story',    name: '이야기 만들기', icon: '📖', color: '#fde2c8', desc: '이야기 8가지(모험·우주·바다·생일·탐정·마법·공룡·운동회) × 3단계, 작가 되기', cat: '창작', how: '이야기 종류와 단계를 고르고, 카드를 골라 나만의 이야기를 만들어요.' },
  { id: 'timer',    name: '타이머',     icon: '⏳', color: '#ffd6a5', desc: '양치 2분·손 씻기·정리·공부·쉬는 시간, 모래시계, 내가 정하는 타이머, 몇 분 뒤 알람·시각 알람', cat: '생활', how: '시간을 고르고 시작을 눌러요. 다 되면 소리로 알려 줘요.' },
  { id: 'diary',    name: '나의 하루',   icon: '📔', color: '#e2ece9', desc: '오늘 기분·날씨 기록, 달력', cat: '생활', how: '오늘 기분과 날씨를 골라 기록해요.' },
  { id: 'arcade',   name: '오락실',     icon: '🕹️', color: '#ff99c8', desc: '인형뽑기, 글자 낚시, 두더지 잡기', cat: '두뇌·놀이', how: '낚시와 두더지로 별을 모아 인형을 뽑아요.' }
];

/* 첫 화면의 큰 묶음. 탭은 큰 묶음만 보여 주고, 갈래(cat)는 그 안의 소제목이 된다.
   short는 폰의 좁은 탭에 쓰는 짧은 이름, bg는 묶음 바탕색(app.css의 --g-tint와 같게), ink는 제목 글자색 */
window.KIDLAB_GROUPS = [
  { key: 'kor',  name: '국어',          short: '국어',   icon: '📖', bg: '#fde4e4', ink: '#b3261e', cats: ['한글', '읽기', '우리말', '한자·고전'] },
  { key: 'math', name: '수학·생각',     short: '수학',   icon: '🔢', bg: '#dbe9fb', ink: '#1a5a9e', cats: ['수학', '두뇌·놀이'] },
  { key: 'eng',  name: '영어',          short: '영어',   icon: '🔤', bg: '#d5f0ea', ink: '#0b6b5e', cats: ['영어'] },
  { key: 'life', name: '세상·생활',     short: '생활',   icon: '🌏', bg: '#e4f1d1', ink: '#3b6b14', cats: ['과학·사회', '생활'] },
  { key: 'make', name: '만들기·디지털', short: '만들기', icon: '🎨', bg: '#eae1fb', ink: '#6236a8', cats: ['창작', '디지털'] }
];
window.KIDLAB_CAT_ICON = { '한글': '✏️', '읽기': '📚', '우리말': '💬', '한자·고전': '📜', '영어': '🔤', '수학': '🔢', '과학·사회': '🔬', '생활': '🏠', '디지털': '💻', '두뇌·놀이': '🧩', '창작': '🎨' };
/* 처음 시작하기 좋은 나이 (단계가 오르면 더 큰 아이도 쓴다) */
window.KIDLAB_AGE = { hangul: '5세~', batchim: '6세~', wordmake: '5세~', sounds: '5세~', sentence: '6세~', books: '5세~', listen: '5세~', passage: '초1~중1', sequence: '5세~',
  vocab: '6세~', korean: '초1~6', hanja: '7세~', classic: '초1~', english: '5세~', phonics: '6세~', esent: '6세~', ebooks: '6세~',
  math: '5세~', shapes: '5세~', clock: '6세~', calc: '6세~', blocks: '5세~', space: '6세~', wordmath: '7세~',
  science: '5세~', earth: '6세~', world: '6세~', money: '6세~', daily: '5세~', feelings: '5세~', safety: '5세~', shop: '6세~', diary: '5세~', timer: '4세~',
  coding: '6세~', aidraw: '5세~', aiteach: '7세~', media: '7세~', typing: '7세~', memory: '5세~', think: '6세~', maze: '5세~', arcade: '5세~', draw: '5세~', music: '5세~', story: '6세~' };

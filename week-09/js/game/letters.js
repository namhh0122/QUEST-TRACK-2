// 아이들이 산타 할아버지께 보낸 편지. 이름과 사연은 지어낸 것이다.
import { ITEMS, itemById, josa } from './items.js';

const NAMES = ['지우', '서준', '하린', '도윤', '민서', '예준', '수아', '시우', '은우', '하율', '지안', '로하'];

// 이름 뒤에 "이에요/예요"
const eyo = (name) => josa(name, '이에요', '예요');

const TEMPLATES = [
  (n, it) => [`저는 ${eyo(n)}.`, '올해는 동생이랑 안 싸우려고 정말 노력했어요.', `크리스마스에 ${josa(it, '을', '를')} 꼭 받고 싶어요!`],
  (n, it) => [`안녕하세요, 저 ${eyo(n)}!`, '편식 안 하고 당근도 먹었어요. (조금만요)', `혹시 ${josa(it, '을', '를')} 주실 수 있나요?`],
  (n, it) => [`산타 할아버지, ${eyo(n)}.`, '올해 줄넘기를 백 번이나 넘었어요!', `선물로 ${josa(it, '이', '가')} 갖고 싶어요.`],
  (n, it) => [`${eyo(n)}. 루돌프한테도 안부 전해 주세요!`, '밤에 일찍 자려고 노력하고 있어요.', `제 소원은 ${it}! ${it}! ${it}!`],
  (n, it) => [`저는 ${eyo(n)}. 키가 2cm 컸어요.`, '할머니 댁에 가서 설거지도 도왔어요.', `이번 크리스마스에는 ${josa(it, '을', '를')} 받으면 좋겠어요.`],
];

export function makeLetter(avoidItemId) {
  const pool = ITEMS.filter((i) => i.id !== avoidItemId);
  const item = pool[(Math.random() * pool.length) | 0];
  const name = NAMES[(Math.random() * NAMES.length) | 0];
  const tpl = TEMPLATES[(Math.random() * TEMPLATES.length) | 0];
  return { name, itemId: item.id, lines: tpl(name, item.name), read: false };
}

export { itemById };

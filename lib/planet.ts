import { weekday } from "./date";

/**
 * 요일마다 짝지은 해와 달, 행성. 요일 이름(일월화수목금토)이 이 일곱 천체에서 왔다.
 * "우주" 분위기에서 캐릭터 그림을 따로 넣지 않았을 때, 보고 있는 날짜의 천체를 캐릭터 자리에 보여 준다.
 * 그림(public/planets)은 직접 그린 것이다.
 * 2026-12-29: 우주에 기본 캐릭터(우주복 곰)를 넣으면서 사용자가 "곰만" 보이기로 정해, 지금은 화면에서 쓰지 않고 보관만 한다.
 * 다시 쓰려면 components/big/Side.tsx와 Desk.tsx의 캐릭터 자리에서 characterPlanet을 부르면 된다.
 */
export const PLANETS = [
  { id: "sun", name: "해", day: "일요일" },
  { id: "moon", name: "달", day: "월요일" },
  { id: "mars", name: "화성", day: "화요일" },
  { id: "mercury", name: "수성", day: "수요일" },
  { id: "jupiter", name: "목성", day: "목요일" },
  { id: "venus", name: "금성", day: "금요일" },
  { id: "saturn", name: "토성", day: "토요일" },
] as const;

/** 날짜(YYYY-MM-DD)의 요일에 맞는 천체 */
export const planetOf = (date: string) => PLANETS[weekday(date)];

/** 캐릭터 자리에 천체를 보여 줄지: "우주" 분위기이고 사용자가 캐릭터 그림을 넣지 않았을 때만 */
export const characterPlanet = (skin: string, sticker: string | null, date: string) => (skin === "hud" && !sticker ? planetOf(date) : null);

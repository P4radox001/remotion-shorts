// Named story cast (engine piece): fixed characters in the approved ricksLook, so the same name always looks the same in
// every story. Pick by role: CAST.nurse, CAST.boss ... or castBy("kid"). Each entry is person(seed) with fixed choices
// layered on top, so changing a seed or the person() kit never changes a named character by accident.
import { Outfit } from "./toon";
import { person, ricksLook } from "./people";

type Entry = { role: string; o: Outfit };
// person() adds random extras (glasses, beard, dress, freckles): a named character only gets what its entry lists.
// Kids get a short body (ricksLook's long legs would make them adult height).
const KID_BODY = { torso: 0.82, legs: 1.0, tw: 0.74, egg: 0.14 };
const mk = (role: string, seed: number, over: Partial<Outfit>): Entry => {
  const clean: Partial<Outfit> = { glasses: undefined, beard: undefined, dress: undefined, moustache: undefined, ...over };
  return { role, o: ricksLook(person(seed, clean), { ...clean, ...(over.build === "kid" ? { body: KID_BODY } : {}) }) };
};

export const CAST = {
  // lead: the main character (motion reference for every move, see MotionLab)
  dan:    mk("lead office worker", 4, { top: "suit", tie: "#c83a3a", hairStyle: "side", hair: "#2e2230", jacket: "#3a4a3a", pants: "#3a4a3a" }),
  // office / city
  ben:    mk("office worker", 9,  { top: "hoodie", hairStyle: "classic", hair: "#c8963e", jacket: "#e0703a", pants: "#3b3f52" }),
  kit:    mk("office worker", 5,  { top: "suit", hairStyle: "spiky", hair: "#e0c070", jacket: "#2e3a52", pants: "#2e3a52" }),
  boss:   mk("boss", 21,          { top: "suit", hairStyle: "side", hair: "#9a9aa0", jacket: "#45454e", pants: "#45454e", build: "stout", glasses: "square" }),
  maya:   mk("office worker", 33, { top: "shirt", hairStyle: "ponytail", hair: "#3a2a22", jacket: "#7b5ac9", pants: "#2e3a52" }),
  leo:    mk("intern", 41,        { top: "tee", hairStyle: "buzz", hair: "#1e1a22", jacket: "#4a8a8a", pants: "#5d6282" }),
  // care / science
  drNan:  mk("doctor", 12,        { top: "doctor", hairStyle: "bun", hair: "#2e2230", topCol: "#7fb0d8", pants: "#3b3f52", glasses: "round" }),
  sam:    mk("scientist", 27,     { top: "doctor", hairStyle: "mohawk", hair: "#b0442e", topCol: "#8ac0a0", pants: "#4a3a30" }),
  // home / street
  grandma: mk("grandma", 52,      { top: "sweater", hairStyle: "bun", hair: "#e6e6ea", jacket: "#c25a7a", pants: "#6a5a4a", dress: "#8c3b4a", glasses: "round" }),
  grandpa: mk("grandpa", 58,      { top: "sweater", hairStyle: "bald", jacket: "#5d7a3a", pants: "#4a3a30", beard: "#d8d8dc", build: "stout" }),
  chef:   mk("cook", 64,          { top: "apron", hairStyle: "side", hair: "#5a3b2a", jacket: "#f3ead8", topCol: "#c8463a", pants: "#2e3a52", moustache: "#5a3b2a" }),
  lin:    mk("shop owner", 71,    { top: "apron", hairStyle: "bob", hair: "#1e1a22", jacket: "#d9a441", topCol: "#3f6fb5", pants: "#3a4a3a" }),
  joe:    mk("handyman", 77,      { top: "shirt", hairStyle: "wavy", hair: "#8a5a34", jacket: "#a8433a", pants: "#2e3a52", pattern: "stripes", patternCol: "#e8c45a", beard: "#6a4428" }),
  // kids / teens
  tom:    mk("kid", 83,           { top: "school", hairStyle: "spiky", hair: "#2e2230", build: "kid" }),
  pim:    mk("kid", 88,           { top: "tee", hairStyle: "pigtails", hair: "#5a3b2a", jacket: "#f0a0c0", pants: "#4a8ac0", build: "kid" }),
  zoe:    mk("teen", 94,          { top: "hoodie", hairStyle: "long", hair: "#3f6fb5", jacket: "#5a6a8a", pants: "#2e3a52" }),
  max:    mk("teen", 99,          { top: "tee", hairStyle: "classic", hair: "#e0c070", jacket: "#e8c45a", pants: "#3b3f52", glasses: "shades" }),
} satisfies Record<string, Entry>;

export type CastName = keyof typeof CAST;
/** every named character with a role containing `role` (e.g. castBy("kid"), castBy("office")) */
export const castBy = (role: string): Outfit[] => Object.values(CAST).filter((e) => e.role.includes(role)).map((e) => e.o);

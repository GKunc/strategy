// Dane gry: frakcje, jednostki, budynki, moce. Cały balans jest w tym pliku.

export type FactionId = 0 | 1; // 0 = Gród, 1 = Nawia
export type Team = 0 | 1 | 2; // 2 = neutralne bestie

export type DmgType = 'miecz' | 'wlocznia' | 'strzala' | 'szarza' | 'machina' | 'magia' | 'bestia';
export type ArmorType = 'piechota' | 'wlocznicy' | 'strzelcy' | 'jazda' | 'machina' | 'bohater' | 'potwor';

export const TYPE_MULT: Record<DmgType, Record<ArmorType, number>> = {
  miecz: { piechota: 1, wlocznicy: 1.35, strzelcy: 1.35, jazda: 0.8, machina: 1.2, bohater: 0.55, potwor: 0.6 },
  wlocznia: { piechota: 0.85, wlocznicy: 1, strzelcy: 1.1, jazda: 2.3, machina: 0.8, bohater: 0.6, potwor: 1.7 },
  strzala: { piechota: 0.85, wlocznicy: 1.25, strzelcy: 1.1, jazda: 0.75, machina: 0.35, bohater: 0.45, potwor: 1.0 },
  szarza: { piechota: 1.15, wlocznicy: 0.4, strzelcy: 1.8, jazda: 0.9, machina: 1.4, bohater: 0.4, potwor: 0.4 },
  machina: { piechota: 1, wlocznicy: 1, strzelcy: 1, jazda: 0.7, machina: 1, bohater: 0.5, potwor: 0.9 },
  magia: { piechota: 1, wlocznicy: 1, strzelcy: 1, jazda: 1, machina: 0.8, bohater: 0.6, potwor: 0.8 },
  bestia: { piechota: 1, wlocznicy: 0.75, strzelcy: 1.2, jazda: 1, machina: 1.2, bohater: 0.7, potwor: 1 },
};

export interface AbilityDef {
  key: string;
  name: string;
  desc: string;
  cd: number;
  target: 'self' | 'point';
  range: number;
  radius: number;
}

export type Role = 'melee' | 'spear' | 'ranged' | 'cav' | 'siege' | 'hero' | 'beast';

export interface UnitDef {
  key: string;
  name: string;
  desc: string;
  faction: FactionId | 2;
  role: Role;
  n: number;
  cols: number;
  spacing: number;
  hp: number;
  dmg: number;
  cd: number;
  range: number;
  minRange: number;
  speed: number;
  armor: ArmorType;
  dtype: DmgType;
  /** mnożnik obrażeń przeciw budynkom i bramom */
  vsStruct: number;
  /** mnożnik obrażeń przeciw murom */
  vsWall: number;
  splash: number;
  proj: '' | 'arrow' | 'bone' | 'stone' | 'magic';
  cost: number;
  time: number;
  cap: number;
  rad: number;
  mass: number;
  trample: number;
  sight: number;
  abilities: AbilityDef[];
}

type Partialish = Partial<UnitDef> & Pick<UnitDef, 'key' | 'name' | 'desc' | 'faction' | 'role' | 'hp' | 'dmg'>;
function unit(d: Partialish): UnitDef {
  return {
    n: 12, cols: 4, spacing: 1.7, cd: 1.3, range: 1.5, minRange: 0, speed: 7, armor: 'piechota', dtype: 'miecz',
    vsStruct: 0.35, vsWall: 0.03, splash: 0, proj: '', cost: 200, time: 16, cap: 1, rad: 0.62, mass: 1, trample: 0,
    sight: 40, abilities: [], ...d,
  };
}

const list: UnitDef[] = [
  // ---- Gród ----
  unit({
    key: 'druz', name: 'Drużynnicy', faction: 0, role: 'melee', hp: 112, dmg: 16, cost: 250, time: 17,
    desc: 'Pancerna piechota z mieczami. Dobra przeciw włócznikom i łucznikom.',
  }),
  unit({
    key: 'wlocz', name: 'Włócznicy', faction: 0, role: 'spear', hp: 98, dmg: 13, cd: 1.4, range: 2.5, armor: 'wlocznicy',
    dtype: 'wlocznia', vsStruct: 0.25, cost: 220, time: 15, desc: 'Zatrzymują szarżę jazdy i ranią wielkie bestie.',
  }),
  unit({
    key: 'lucz', name: 'Łucznicy', faction: 0, role: 'ranged', n: 10, cols: 5, hp: 58, dmg: 15, cd: 2.2, range: 31,
    armor: 'strzelcy', dtype: 'strzala', vsStruct: 0.08, vsWall: 0.01, proj: 'arrow', cost: 300, time: 19, sight: 46,
    desc: 'Rażą z daleka. Trzymaj ich za piechotą i z dala od jazdy.',
  }),
  unit({
    key: 'konni', name: 'Konna drużyna', faction: 0, role: 'cav', n: 8, cols: 4, spacing: 3, hp: 205, dmg: 24, cd: 1.5, range: 2.2,
    speed: 13.5, armor: 'jazda', dtype: 'szarza', vsStruct: 0.2, cost: 520, time: 26, cap: 2, rad: 1.05, mass: 3, trample: 34, sight: 46,
    desc: 'W biegu tratuje piechotę i łuczników. Ginie na włóczniach.',
  }),
  unit({
    key: 'miotacz', name: 'Miotacz głazów', faction: 0, role: 'siege', n: 1, cols: 1, hp: 620, dmg: 62, cd: 5.2, range: 52, minRange: 12,
    speed: 4.6, armor: 'machina', dtype: 'machina', vsStruct: 5.6, vsWall: 6.4, splash: 4.2, proj: 'stone', cost: 600, time: 32,
    cap: 2, rad: 1.9, mass: 12, sight: 48, desc: 'Kruszy mury, bramy i budynki z dużej odległości. Bezbronny z bliska.',
  }),
  unit({
    key: 'racibor', name: 'Wojewoda Racibor', faction: 0, role: 'hero', n: 1, cols: 1, hp: 2300, dmg: 82, cd: 1.15, range: 2.1, speed: 8,
    armor: 'bohater', vsStruct: 0.8, vsWall: 0.15, splash: 2.2, cost: 900, time: 30, rad: 0.9, mass: 6,
    desc: 'Dowódca grodu. Walczy w pierwszym szeregu i podnosi ducha wojska.',
    abilities: [
      { key: 'rog', name: 'Zew rogu', desc: 'Sojusznicy wokół zadają o 40% większe obrażenia i są odporniejsi przez 12 s.', cd: 45, target: 'self', range: 0, radius: 20 },
      { key: 'mlynek', name: 'Młyniec', desc: 'Zamaszyste cięcie, które rani i odrzuca wszystkich wrogów wokół.', cd: 20, target: 'self', range: 0, radius: 7 },
    ],
  }),
  unit({
    key: 'mirawa', name: 'Wieszczka Mirawa', faction: 0, role: 'hero', n: 1, cols: 1, hp: 1250, dmg: 58, cd: 1.7, range: 25, speed: 7.6,
    armor: 'bohater', dtype: 'magia', vsStruct: 0.4, vsWall: 0.1, splash: 2.4, proj: 'magic', cost: 800, time: 28, rad: 0.8, mass: 4,
    desc: 'Leczy ziołami i ściąga pioruny. Trzymaj ją za linią walki.',
    abilities: [
      { key: 'woda', name: 'Żywa woda', desc: 'Leczy oddziały wokół i przywraca poległych żołnierzy.', cd: 40, target: 'self', range: 0, radius: 16 },
      { key: 'piorun', name: 'Znak gromu', desc: 'Uderza piorunem we wskazane miejsce.', cd: 26, target: 'point', range: 34, radius: 6 },
    ],
  }),
  // ---- Nawia ----
  unit({
    key: 'upiory', name: 'Upiory', faction: 1, role: 'melee', n: 16, cols: 4, spacing: 1.5, hp: 80, dmg: 12.1, cd: 1.2, speed: 7.8, cost: 215, time: 13,
    desc: 'Liczne i szybkie. Zalewają wroga masą.',
  }),
  unit({
    key: 'kosci', name: 'Kościani drzewcowi', faction: 1, role: 'spear', n: 14, cols: 5, spacing: 1.6, hp: 85, dmg: 11.8, cd: 1.4, range: 2.5,
    armor: 'wlocznicy', dtype: 'wlocznia', vsStruct: 0.25, cost: 215, time: 14, desc: 'Szkielety z długimi drzewcami. Postrach konnicy.',
  }),
  unit({
    key: 'licha', name: 'Licha', faction: 1, role: 'ranged', n: 10, cols: 5, hp: 58, dmg: 15, cd: 2.0, range: 29, speed: 7.4, armor: 'strzelcy',
    dtype: 'strzala', vsStruct: 0.08, vsWall: 0.01, proj: 'bone', cost: 280, time: 18, sight: 44,
    desc: 'Jednookie poczwary miotające odłamkami kości.',
  }),
  unit({
    key: 'wilki', name: 'Wołkołaki', faction: 1, role: 'cav', n: 6, cols: 3, spacing: 3, hp: 285, dmg: 34, cd: 1.3, range: 2, speed: 13.2,
    armor: 'jazda', dtype: 'szarza', vsStruct: 0.25, cost: 520, time: 25, cap: 2, rad: 1.05, mass: 3, trample: 36, sight: 46,
    desc: 'Ludzie-wilki. Rozrywają strzelców, boją się włóczni.',
  }),
  unit({
    key: 'bies', name: 'Bies', faction: 1, role: 'siege', n: 1, cols: 1, hp: 2700, dmg: 105, cd: 2.4, range: 3.4, speed: 5.4, armor: 'potwor',
    dtype: 'machina', vsStruct: 2.3, vsWall: 2.6, splash: 3.6, cost: 700, time: 34, cap: 2, rad: 2.2, mass: 25, sight: 40,
    desc: 'Rogaty olbrzym, który rozbija mury gołymi łapami. Słaby na włócznie i strzały.',
  }),
  unit({
    key: 'czernawa', name: 'Strzyga Czernawa', faction: 1, role: 'hero', n: 1, cols: 1, hp: 2150, dmg: 80, cd: 0.95, range: 2, speed: 9.4,
    armor: 'bohater', vsStruct: 0.7, vsWall: 0.15, splash: 1.8, cost: 850, time: 28, rad: 0.85, mass: 5,
    desc: 'Szybka łowczyni o dwóch duszach. Skacze w środek wrogich szeregów.',
    abilities: [
      { key: 'skok', name: 'Krwawy skok', desc: 'Skacze we wskazane miejsce, rani i przewraca wrogów.', cd: 22, target: 'point', range: 30, radius: 6 },
      { key: 'krzyk', name: 'Upiorny krzyk', desc: 'Wrogowie wokół poruszają się wolniej i zadają o 40% mniejsze obrażenia przez 10 s.', cd: 40, target: 'self', range: 0, radius: 18 },
    ],
  }),
  unit({
    key: 'morzyslaw', name: 'Żerca Morzysław', faction: 1, role: 'hero', n: 1, cols: 1, hp: 1300, dmg: 60, cd: 1.8, range: 25, speed: 7.4,
    armor: 'bohater', dtype: 'magia', vsStruct: 0.4, vsWall: 0.1, splash: 2.4, proj: 'magic', cost: 850, time: 30, rad: 0.8, mass: 4,
    desc: 'Kapłan zaświatów. Budzi umarłych i zsyła zarazę.',
    abilities: [
      { key: 'wskrzes', name: 'Wskrzeszenie', desc: 'Przyzywa oddział upiorów na 45 s.', cd: 55, target: 'self', range: 0, radius: 8 },
      { key: 'zaraza', name: 'Morowe powietrze', desc: 'Zatruta chmura rani wrogów we wskazanym miejscu przez 9 s.', cd: 28, target: 'point', range: 34, radius: 8 },
    ],
  }),
  // ---- Przyzwane i neutralne ----
  unit({
    key: 'zmij', name: 'Żmij', faction: 1, role: 'beast', n: 1, cols: 1, hp: 5200, dmg: 170, cd: 1.9, range: 5, speed: 7.5, armor: 'potwor',
    dtype: 'bestia', vsStruct: 1.8, vsWall: 1.4, splash: 5.5, cost: 1200, time: 0, cap: 0, rad: 2.6, mass: 40, sight: 44,
    desc: 'Pradawny wąż przebudzony spod ziemi. Walczy przez 45 s.',
  }),
  unit({
    key: 'niedzwiedzie', name: 'Bure niedźwiedzie', faction: 2, role: 'beast', n: 3, cols: 3, spacing: 4, hp: 420, dmg: 34, cd: 1.6, range: 2.4,
    speed: 7.5, armor: 'potwor', dtype: 'bestia', cost: 260, time: 0, cap: 0, rad: 1.3, mass: 6, sight: 20,
    desc: 'Strzegą barłogu i zgromadzonych w nim łupów.',
  }),
];

export const UNITS: Record<string, UnitDef> = Object.fromEntries(list.map((u) => [u.key, u]));

export type StructCat = 'keep' | 'wall' | 'gate' | 'building' | 'tower' | 'lair';
export type StructFn = 'keep' | 'wall' | 'gate' | 'farm' | 'inf' | 'ranged' | 'cav' | 'siege' | 'smith' | 'tower' | 'lair';

export interface StructDef {
  key: string;
  fn: StructFn;
  cat: StructCat;
  faction: FactionId | 2;
  name: string;
  desc: string;
  hp: number;
  cost: number;
  time: number;
  r: number;
  sight: number;
  units: string[];
  income: number;
  shoot?: { dmg: number; cd: number; range: number; n: number };
}

function struct(d: Partial<StructDef> & Pick<StructDef, 'key' | 'fn' | 'faction' | 'name' | 'desc'>): StructDef {
  const cat: StructCat =
    d.fn === 'keep' || d.fn === 'wall' || d.fn === 'gate' || d.fn === 'tower' || d.fn === 'lair' ? d.fn : 'building';
  return { cat, hp: 1700, cost: 400, time: 18, r: 4.1, sight: 34, units: [], income: 0, ...d };
}

const structs: StructDef[] = [
  struct({ key: 'g_keep', fn: 'keep', faction: 0, name: 'Dwór książęcy', desc: 'Serce grodu. Gdy padnie, przegrywasz.', hp: 6800, r: 7, sight: 60, income: 4, units: ['racibor', 'mirawa'], shoot: { dmg: 24, cd: 1.5, range: 34, n: 3 } }),
  struct({ key: 'g_wall', fn: 'wall', faction: 0, name: 'Wał obronny', desc: 'Drewniano-ziemny wał. Kruszą go tylko machiny i olbrzymy.', hp: 3000, r: 2, sight: 30 }),
  struct({ key: 'g_gate', fn: 'gate', faction: 0, name: 'Brama', desc: 'Otwiera się tylko przed swoimi.', hp: 2400, r: 2, sight: 34 }),
  struct({ key: 'g_farm', fn: 'farm', faction: 0, name: 'Zagroda', desc: 'Daje stały dochód srebra i miejsce dla jednego oddziału.', cost: 250, time: 12, hp: 1100, income: 3 }),
  struct({ key: 'g_inf', fn: 'inf', faction: 0, name: 'Dwór drużynny', desc: 'Szkoli drużynników i włóczników.', cost: 300, time: 15, units: ['druz', 'wlocz'] }),
  struct({ key: 'g_ranged', fn: 'ranged', faction: 0, name: 'Strzelnica', desc: 'Szkoli łuczników.', cost: 350, time: 16, units: ['lucz'] }),
  struct({ key: 'g_cav', fn: 'cav', faction: 0, name: 'Stajnie', desc: 'Szkolą konną drużynę.', cost: 500, time: 20, units: ['konni'] }),
  struct({ key: 'g_siege', fn: 'siege', faction: 0, name: 'Warsztat cieśli', desc: 'Buduje miotacze głazów.', cost: 600, time: 24, units: ['miotacz'] }),
  struct({ key: 'g_smith', fn: 'smith', faction: 0, name: 'Kuźnia', desc: 'Ulepsza broń i zbroje całej armii.', cost: 450, time: 18 }),
  struct({ key: 'g_tower', fn: 'tower', faction: 0, name: 'Baszta', desc: 'Ostrzeliwuje wrogów w zasięgu.', cost: 350, time: 15, hp: 1900, r: 3.2, sight: 46, shoot: { dmg: 26, cd: 1.6, range: 36, n: 2 } }),

  struct({ key: 'n_keep', fn: 'keep', faction: 1, name: 'Czarny kurhan', desc: 'Wrota zaświatów. Gdy padną, przegrywasz.', hp: 6800, r: 7, sight: 60, income: 4, units: ['czernawa', 'morzyslaw'], shoot: { dmg: 24, cd: 1.5, range: 34, n: 3 } }),
  struct({ key: 'n_wall', fn: 'wall', faction: 1, name: 'Wał cierniowy', desc: 'Splątane korzenie i głazy. Kruszą go tylko machiny i olbrzymy.', hp: 3000, r: 2, sight: 30 }),
  struct({ key: 'n_gate', fn: 'gate', faction: 1, name: 'Kościana brama', desc: 'Otwiera się tylko przed swoimi.', hp: 2400, r: 2, sight: 34 }),
  struct({ key: 'n_farm', fn: 'farm', faction: 1, name: 'Żertwisko', desc: 'Daje stały dochód srebra i miejsce dla jednego oddziału.', cost: 250, time: 12, hp: 1100, income: 3 }),
  struct({ key: 'n_inf', fn: 'inf', faction: 1, name: 'Mogilnik', desc: 'Budzi upiory i kościanych drzewcowych.', cost: 300, time: 15, units: ['upiory', 'kosci'] }),
  struct({ key: 'n_ranged', fn: 'ranged', faction: 1, name: 'Uroczysko', desc: 'Wabi licha.', cost: 350, time: 16, units: ['licha'] }),
  struct({ key: 'n_cav', fn: 'cav', faction: 1, name: 'Wilcza jama', desc: 'Zwołuje wołkołaki.', cost: 500, time: 20, units: ['wilki'] }),
  struct({ key: 'n_siege', fn: 'siege', faction: 1, name: 'Barłóg biesa', desc: 'Oswaja biesy.', cost: 600, time: 24, units: ['bies'] }),
  struct({ key: 'n_smith', fn: 'smith', faction: 1, name: 'Ołtarz krwi', desc: 'Wzmacnia broń i pancerze całej armii.', cost: 450, time: 18 }),
  struct({ key: 'n_tower', fn: 'tower', faction: 1, name: 'Krucze drzewo', desc: 'Kruki i błędne ogniki rażą wrogów w zasięgu.', cost: 350, time: 15, hp: 1900, r: 3.2, sight: 46, shoot: { dmg: 26, cd: 1.6, range: 36, n: 2 } }),

  struct({ key: 'lair', fn: 'lair', faction: 2, name: 'Niedźwiedzi barłóg', desc: 'Zniszcz go, by zdobyć łupy.', hp: 700, r: 3, sight: 16 }),
];

export const STRUCTS: Record<string, StructDef> = Object.fromEntries(structs.map((s) => [s.key, s]));
export const PREFIX = ['g_', 'n_'] as const;
export const BUILDABLE: StructFn[] = ['farm', 'inf', 'ranged', 'cav', 'siege', 'smith', 'tower'];
export const BUILDABLE_SMALL: StructFn[] = ['farm', 'tower'];
export const LAIR_BOUNTY = 350;

export interface ResearchDef { key: 'ostrza' | 'pancerze' | 'strzaly'; name: [string, string]; desc: string; cost: number; time: number }
export const RESEARCH: ResearchDef[] = [
  { key: 'ostrza', name: ['Kute ostrza', 'Krwawa stal'], desc: 'Wojsko walczące wręcz zadaje o 20% większe obrażenia.', cost: 600, time: 35 },
  { key: 'pancerze', name: ['Kolczugi', 'Kościane pancerze'], desc: 'Całe wojsko otrzymuje o 18% mniejsze obrażenia.', cost: 700, time: 40 },
  { key: 'strzaly', name: ['Ogniste strzały', 'Zatrute odłamki'], desc: 'Strzelcy i wieże zadają o 25% większe obrażenia.', cost: 550, time: 30 },
];

export interface PowerDef {
  key: string;
  faction: FactionId;
  name: string;
  desc: string;
  cost: number;
  cd: number; // 0 = pasywna
  radius: number;
}
export const POWERS: PowerDef[] = [
  { key: 'rosa', faction: 0, name: 'Rosa życia', desc: 'Leczy oddziały i przywraca poległych we wskazanym miejscu.', cost: 1, cd: 75, radius: 14 },
  { key: 'plony', faction: 0, name: 'Obfite plony', desc: 'Na stałe: zagrody dają o 30% więcej srebra.', cost: 1, cd: 0, radius: 0 },
  { key: 'grom', faction: 0, name: 'Grom Peruna', desc: 'Nawałnica piorunów rani wojsko i budynki.', cost: 3, cd: 120, radius: 10 },
  { key: 'zarptak', faction: 0, name: 'Żar-ptak', desc: 'Ognisty ptak przelatuje nad polem bitwy i zostawia pas ognia.', cost: 5, cd: 230, radius: 8 },
  { key: 'mgla', faction: 1, name: 'Mgła zapomnienia', desc: 'Wrogowie we mgle są wolniejsi i słabsi o 35% przez 15 s.', cost: 1, cd: 75, radius: 16 },
  { key: 'danina', faction: 1, name: 'Krwawa danina', desc: 'Na stałe: za każdego zabitego wroga dostajesz srebro.', cost: 1, cd: 0, radius: 0 },
  { key: 'kruki', faction: 1, name: 'Krucze stado', desc: 'Kruki przez 9 s szarpią wszystkich wrogów w okolicy.', cost: 3, cd: 120, radius: 11 },
  { key: 'zmij', faction: 1, name: 'Przebudzenie Żmija', desc: 'Pradawny wąż wyłania się spod ziemi i walczy po twojej stronie przez 45 s.', cost: 5, cd: 250, radius: 6 },
];
export const POWER: Record<string, PowerDef> = Object.fromEntries(POWERS.map((p) => [p.key, p]));

export const FACTIONS = [
  { name: 'Gród', long: 'Gród wojewodów', prefix: 'g_', leader: 'racibor' },
  { name: 'Nawia', long: 'Zastępy Nawii', prefix: 'n_', leader: 'czernawa' },
] as const;

export const START_SILVER = 1000;
export const BASE_CAP = 8;
export const MAX_CAP = 18;
export const LEVELS = [0, 0.9, 2.2, 4.2, 7]; // wielokrotność kosztu oddziału potrzebna do awansu

export type Difficulty = 'latwy' | 'normalny' | 'trudny';
export const DIFFICULTY: Record<Difficulty, { name: string; desc: string; income: number; think: number; firstWave: number; wave: number; powers: boolean }> = {
  latwy: { name: 'Łatwy', desc: 'Komputer rozwija się wolno i późno atakuje.', income: 0.7, think: 2.4, firstWave: 330, wave: 0.7, powers: false },
  normalny: { name: 'Normalny', desc: 'Równe szanse.', income: 1, think: 1.2, firstWave: 210, wave: 1, powers: true },
  trudny: { name: 'Trudny', desc: 'Komputer ma większy dochód i atakuje bez wytchnienia.', income: 1.35, think: 0.7, firstWave: 150, wave: 1.1, powers: true },
};

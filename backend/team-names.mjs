import { normalize } from "../src/search.js";
const aliases = {
  Espanyol: "rcdespanyol",
  "Iberia 1999": "iberia tbilisi",
  "Crvena Zvezda": "red star|crvena zvezda",
  "FC Nordsjælland": "nordsjaelland|fcn",
  "FC Copenhagen": "fc kobenhavn|fck|fc copenhaguen",
  "Riga FC": "riga",
  "Kairat Almaty": "kairat",
  "AGF Aarhus": "agf|aarhus",
  "Borac Banja Luka": "borac",
  "Kauno Žalgiris": "kauno zalgiris|zalgiris",
  "Union Saint-Gilloise": "union sg|usg|saint gilloise",
  "Sturm Graz": "sturm|sksturm",
  "Viktoria Plzeň": "plzen",
  "AZ Alkmaar": "az",
  "CSKA Sofia": "cska",
  "Shakhtar Donetsk": "shakhtar|szachtar",
  "Sint-Truiden": "stvv",
  Olympiacos: "olympiakos",
  "Omonia Nicosia": "omonia",
  "PSV Eindhoven": "psv",

  Žilina: "zylina",
  "KÍ Klaksvík": "ki klaksvik|klaksvik",
  "Górnik Zabrze": "gornik",
  "Raków Częstochowa": "rakow",
  "Hapoel Tel-Aviv": "hapoel",
  Fenerbahçe: "fenerbahce|fenerbahce sk",
  "Nacional de Madeira": "nacional",
  "Vitória de Guimarães": "vitoria sc|vitoria guimaraes",
  "Académico de Viseu": "academico",
  "Estrela Amadora": "e amadora|estrela",
  "Paris FC": "pfc",
  Lens: "rcl",
  Strasbourg: "rcsa",
  "Bayer Leverkusen": "werkself",
  Auxerre: "aja",
  Lille: "losc",
  Troyes: "estac",
  Nice: "nicea|ogcn",
  "Le Mans": "lemansfc",
  "Real Sociedad": "la real",
  "Atlético de Madrid": "atletico",
  "Aston Villa": "villa",
  "Crystal Palace": "palace",
  "Newcastle United": "newcastle",
  Bournemouth: "afcb|cherries",
  "Heart of Midlothian": "hearts",
  "Slavia Prague": "slavia praha",
  "Sparta Prague": "sparta praha",
  "Bodø/Glimt": "bodo glimt|glimt",
  Hamburg: "hamburger sv|hsv",
  "Borussia Mönchengladbach": "gladbach|m gladbach",
  "GKS Katowice": "gks",
  "Lech Poznań": "lech",
  Rennes: "rennais",
  "Hull City": "hull",
  "Deportivo de A Coruña": "deportivo",
  "Ipswich Town": "town",
  "Le Havre": "hac",
  "Red Bull Salzburg": "salisburgo",
  Toulouse: "tefece|tfc",
  Marseille: "om|marsylia",
  "Paris Saint-Germain": "psg|paris sg",
  Lyon: "ol",
  "Manchester United": "man united|man utd|united",
  "Manchester City": "man city",
  "Real Madrid": "real madryt",
  "Atlético Madrid": "atletico madryt|atletico",
  "Bayern Munich": "bayern",
  "Inter Milan": "inter",
  "AC Milan": "milan",
  "Brighton and Hove Albion": "brighton",
  "Athletic Bilbao": "athletic",
  "Nottingham Forest": "nottingham|forest",
  "Tottenham Hotspur": "tottenham|spurs",
  "Borussia Dortmund": "dortmund|bvb",

  Roma: "roma",
  "Legia Warsaw": "legia",
  "Sporting CP": "sporting",
};
const names = (team) => [
  normalize(team),
  ...(aliases[team]?.split("|") ?? []),
  ...normalize(team)
    .split(" ")
    .filter(
      (w) =>
        w.length >= 5 &&
        ![
          "united",
          "madrid",
          "manchester",
          "borussia",
          "saint",
          "paris",
          "sporting",
          "deportivo",
          "athletic",
          "atletico",
          "olympique",
          "albion",
          "inter",
        ].includes(w),
    ),
];
export function matches(team, title) {
  return names(team).some((n) => title.includes(" " + n + " "));
}

export function matchesFixture(fixture, title) {
  const teams = fixture.split(" vs ");
  const text =
    " " +
    normalize(
      title
        .replace(/ブライトン/g, " Brighton ")
        .replace(/エヴァートン/g, " Everton ")
        .replace(/フラム/g, " Fulham ")
        .replace(/コヴェントリー/g, " Coventry City ")
        .replace(/ニューカッスル/g, " Newcastle United ")
        .replace(/アストン・ヴィラ/g, " Aston Villa ")
        .replace(/برايتون/g, " Brighton ")
        .replace(/[إا]يفرتون/g, " Everton ")
        .replace(/فوله?ام/g, " Fulham ")
        .replace(/كوفينتري|كوفنتري/g, " Coventry City ")
        .replace(/نيوكاسل/g, " Newcastle United ")
        .replace(/[أا]ستون فيلا/g, " Aston Villa ")
        .replace(/น็อตติ้งแฮม ฟอเรสต์/g, "Nottingham Forest")
        .replace(/โคเวนทรี ซิตี้/g, "Coventry City")
        .replace(/ไบรท์ตัน/g, "Brighton")
        .replace(/แอสตัน วิลล่า/g, "Aston Villa")
        .replace(/เอฟเวอร์ตัน/g, "Everton")
        .replace(/นิวคาสเซิล/g, "Newcastle United")
        .replace(/ฟูแล่ม/g, "Fulham")
        .replace(/Црвена звезда/gi, "Crvena Zvezda")
        .replace(/Трабзонспор/gi, "Trabzonspor")
        .replace(/Гент/gi, "Gent")
        .replace(/Копенхаген/gi, "FC Copenhagen")
        .replace(/Иберија/gi, "Iberia 1999")
        .replace(/Интер Ескалдес/gi, "Inter Club d Escaldes")
        .replace(/Лугано/gi, "Lugano"),
    ) +
    " ";
  return teams.length === 2 && teams.every((team) => matches(team, text));
}

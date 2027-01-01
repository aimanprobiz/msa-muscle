import type { Entry } from "./book";

/** What a word says as it stands in the text: "he went" for ذَهَبَ, where the dictionary has only "go". */

// base, past, and the form after "was" where it is different
const IRREGULAR: Record<string, [past: string, done: string]> = Object.fromEntries(
  ("arise arose arisen,awake awoke awoken,bear bore borne,beat beat beaten,become became become,befall befell befallen,beget begot begotten,begin began begun,behold beheld,bend bent,bereave bereaved,beseech besought,beset beset,bet bet,bid bade bidden,bind bound," +
    "bite bit bitten,bleed bled,blow blew blown,break broke broken,breed bred,bring brought,broadcast broadcast,build built,burst burst,buy bought,cast cast,catch caught,choose chose chosen,cleave cleft,cling clung,come came come,cost cost,creep crept,cut cut,deal dealt,dig dug,do did done,draw drew drawn," +
    "drink drank drunk,drive drove driven,dwell dwelt,eat ate eaten,fall fell fallen,feed fed,feel felt,fight fought,find found,flee fled,fling flung,fly flew flown,forbid forbade forbidden,forecast forecast,foresee foresaw foreseen,forget forgot forgotten,forgive forgave forgiven,forsake forsook forsaken,freeze froze frozen,get got," +
    "give gave given,go went gone,grind ground,grow grew grown,hang hung,have had,hear heard,hide hid hidden,hit hit,hold held,hurt hurt,keep kept,kneel knelt,know knew known,lay laid,lead led,leave left,lend lent,let let,lie lay lain,lose lost,make made,mean meant,meet met,mislead misled," +
    "mow mowed mown,overcome overcame overcome,overdo overdid overdone,oversee oversaw overseen,overtake overtook overtaken,overthrow overthrew overthrown,pay paid,prove proved proven,put put,quit quit,read read,rend rent,repay repaid,ride rode ridden,ring rang rung,rise rose risen,run ran run,say said,see saw seen," +
    "seek sought,sell sold,send sent,set set,sew sewed sewn,shake shook shaken,shed shed,shine shone,shoot shot,show showed shown,shrink shrank shrunk,shut shut,sing sang sung,sink sank sunk,sit sat,slay slew slain,sleep slept,slide slid,sling slung,slit slit,smite smote smitten,sow sowed sown,speak spoke spoken,speed sped,spend spent," +
    "spin spun,spit spat,split split,spread spread,spring sprang sprung,stand stood,steal stole stolen,stick stuck,sting stung,stink stank stunk,strew strewed strewn,stride strode stridden,strike struck,string strung,strive strove striven,swear swore sworn,sweep swept,swell swelled swollen,swim swam swum,swing swung," +
    "take took taken,teach taught,tear tore torn,tell told,think thought,throw threw thrown,thrust thrust,tread trod trodden,undergo underwent undergone,understand understood,undertake undertook undertaken,uphold upheld,upset upset,wake woke woken,wear wore worn,weave wove woven,weep wept,win won,wind wound,withdraw withdrew withdrawn,withhold withheld," +
    "wring wrung,write wrote written,underwrite underwrote underwritten,outbid outbid,overfeed overfed,rebuild rebuilt,remake remade,unwind unwound,uproot uprooted,can could could,sleepwalk sleepwalked,interweave interwove interwoven,misspell misspelled,forego forewent foregone,proofread proofread,sublet sublet,wed wed,wet wet,breast-feed breast-fed,hamstring hamstrung,overhang overhung,rid rid")
    .split(",").map((x) => { const [base, past, done = past] = x.split(" "); return [base, [past, done]]; }),
);
// verbs of two syllables and more that double their last letter, as those of one syllable do
const DOUBLES = new Set("abet abhor abut acquit admit allot annul commit compel confer control defer deter dispel equip excel expel forbid incur infer kidnap occur omit patrol permit prefer propel rebel rebut recur refer regret repel submit transfer transmit unwrap worship".split(" "));
/** Words that the dictionary lists under verbs but that don't take an ending. */
const NOT_VERBS = new Set("becoming bagging black bleached bloody blurred dusting hardly indented insul it like-new must no not remaining sorely stable terms utterly worn would wrong".split(" "));

const VOWEL = "[aeiou]";
function regular(v: string): string {
  if (v.endsWith("e")) return v + "d";
  if (new RegExp(`[^aeiou]y$`).test(v)) return v.slice(0, -1) + "ied";
  const short = new RegExp(`^(?:[^aeiou]|qu)*${VOWEL}[^aeiouwxy]$`).test(v.replace(/^y/, ""));
  return (short || DOUBLES.has(v) ? v + v[v.length - 1] : v) + "ed";
}
export const pastOf = (v: string) => IRREGULAR[v]?.[0] ?? regular(v);
export const doneOf = (v: string) => IRREGULAR[v]?.[1] ?? regular(v);
export function withS(v: string): string {
  if (v === "have") return "has";
  if (v === "can") return v;
  if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + "ies";
  return v + (/(s|x|z|ch|sh|[^aeiou]o)$/.test(v) || v === "go" ? "es" : "s");
}

interface Who { name: string; be: "is" | "are" | "am"; one: boolean }
function whoOf(who: string): Who | undefined {
  const [, person, , num] = /^([123])([mfu]?)([sdp])$/.exec(who) ?? [];
  const she = who[1] === "f";
  const many: Who = { name: "they", be: "are", one: false };
  if (person === "3") return num === "s" ? { name: she ? "she" : "he", be: "is", one: true } : num === "d" ? { ...many, name: "the two of them" } : she ? { ...many, name: "they (women)" } : many;
  if (person === "2") return { name: num === "d" ? "you two" : num === "p" ? (she ? "you all (women)" : "you all") : she ? "you (a woman)" : "you", be: "are", one: false };
  if (person === "1") return num === "s" ? { name: "I", be: "am", one: false } : { name: "we", be: "are", one: false };
  return undefined;
}

// what is joined to the end, by the meaning that the book file gives it
const OBJECT: Record<string, string> = { me: "me", us: "us", you: "you", "you two": "you two", "you all": "you all", him: "him/it", her: "her/it", "both of them": "both of them", them: "them" };
const OWNER: Record<string, string> = { me: "my", us: "our", you: "your", "you two": "your", "you all": "your", him: "his/its", her: "her/its", "both of them": "their", them: "their" };
/** What is joined to the front of a verb. The others stay in the list of attached letters. */
const BEFORE_VERB: Record<string, string> = { and: "and", while: "while", "so, then": "so", then: "then", "so that": "so that", "in order to": "so that" };

/** Cut at the commas that are not inside brackets, without the notes that are about another word. */
function meanings(gloss: string): string[] {
  return gloss.replace(/\s*\([^)]*([\u0621-\u064a]|also )[^)]*\)/g, "").split(/,(?![^(]*\))/).map((g) => g.trim()).filter(Boolean);
}

/** Put the object where English has it: brought him out, gave him permission. */
function withObject(head: string, rest: string, object: string | undefined): string {
  if (!object) return [head, rest].filter(Boolean).join(" ");
  const inside = /^(?:out|forward|up|down|off|away|back|in|on|apart)$/.test(rest) || (/^(?:make|made|makes|let|lets|give|gave|gives|grant|granted|grants)$/.test(head) && rest && !/ (?:to|for)$/.test(rest) && !rest.startsWith("("));
  return (inside ? [head, object, rest] : [head, rest, object]).filter(Boolean).join(" ");
}

function verb(e: Entry): string | undefined {
  const who = whoOf(e.who ?? "");
  if (!who || !e.gloss) return undefined;
  const pieces = (e.before ?? []).map((p) => p[1]);
  const object = OBJECT[e.after?.[0]?.[1].split(", ")[0] ?? ""];
  if (e.after?.length && !object) return undefined;
  const will = pieces.includes("will"), let_ = pieces.includes("let");
  const said = meanings(e.gloss).flatMap((g): { start: string; text: string }[] => {
    const [v, ...more] = g.replace(/^to /, "").split(" ");
    const rest = more.join(" ");
    if (!/^[a-z]+(-[a-z]+)?$/.test(v) || NOT_VERBS.has(v)) return [];
    if (v === "be") {
      if (e.passive) return [];
      // "be pleased" and "him" need a word between them that the dictionary doesn't give
      const text = [rest, object && `(${object})`].filter(Boolean).join(" ");
      if (e.kind === "command" || will || let_) return [{ start: will ? "will be" : "be", text }];
      return [{ start: e.kind === "past" ? (who.be === "are" ? "were" : "was") : who.be, text }];
    }
    if (e.passive) return v === "can" || rest.startsWith("(") ? [] : [{ start: e.kind === "past" ? (who.be === "are" ? "were" : "was") : will ? "will be" : let_ ? "be" : who.be, text: g.endsWith("give birth to") ? "born" : [doneOf(v), rest, object].filter(Boolean).join(" ") }];
    if (v === "can" && (will || let_ || e.kind === "command")) return [];
    const head = e.kind === "command" || will || let_ ? v : e.kind === "past" ? pastOf(v) : who.one ? withS(v) : v;
    return [{ start: will ? "will" : "", text: withObject(head, rest, object) }];
  });
  if (!said.length) return undefined;
  // "was" or "will" is said once for all the meanings that share it
  const text = said.map((s, i) => [i && said[i - 1].start === s.start ? "" : s.start, s.text].filter(Boolean).join(" ")).join(", ");
  const first = pieces.map((p) => BEFORE_VERB[p]).filter(Boolean).join(" ");
  const lead = first ? `${first} ` : "";
  if (e.kind === "command") return `${lead}${text}!${who.name === "you" ? "" : ` (${who.name})`}`;
  if (let_) return `${lead}let ${({ he: "him", she: "her", they: "them", I: "me", we: "us" } as Record<string, string>)[who.name] ?? who.name} ${text}`;
  // تَكْتُبُ is both
  const or = e.kind === "present" && e.who === "3fs" ? " (or: you)" : "";
  return `${lead}${who.name}${or} ${text}${pieces.includes("question") ? "?" : ""}`;
}

const AS_THEY_ARE = ["harf-jarr", "zarf"];
const NAMING = ["noun", "masdar", "ism-fail", "ism-maful", "broken-plural", "adjective", "comparative", "number"];

function noun(e: Entry): string | undefined {
  const all = meanings(e.gloss!);
  if (!all.length) return undefined;
  let text = all.join(", ");
  const pieces = (e.before ?? []).map((p) => p[1]);
  const owner = e.after?.[0]?.[1].split(", ")[0];
  const naming = NAMING.includes(e.kind ?? "");
  // a gloss written by hand for a whole phrase already says what is in front
  const whole = /^(the|in|by|to|for|from|with|of|O|one who|done to:)\b/.test(text) || text.includes("(of)") || /^(al|an|as|ash|at|ad|az|ar)-/.test(text);
  if (owner) {
    if (AS_THEY_ARE.includes(e.kind ?? "")) text = `${all.join(" / ")} ${OBJECT[owner]}`;
    else if (/^(all|some|both|each|most)$/.test(all[0])) text = `${all[0]} of ${OBJECT[owner]}`;
    else if (naming && !whole && OWNER[owner]) text = `${OWNER[owner]} ${text}`;
    else return undefined;
  } else if (pieces.includes("the") && naming && !whole) text = `the ${text}`;
  if (naming && !whole && e.num === "d") text += " (two)";
  if (naming && !whole && e.num === "p" && !/^(people|men|all|some)\b/.test(all[0])) text += " (plural)";
  const front = pieces.filter((p) => p !== "the");
  if (front.length && /^(in|by|to|for|from|with|of)\b/.test(all[0]) && naming) return undefined;
  const words: Record<string, string> = { and: "and", while: "while", "so, then": "so", then: "then", "with, by, in": "with / by / in", "with, by": "with / by", "for, to": "for / to", "to, for": "for / to", like: "like", "by (oath)": "by" };
  if (front.some((p) => !words[p] && !["question", "indeed", "would"].includes(p))) return undefined;
  return [...front.map((p) => words[p]).filter(Boolean), text].join(" ");
}

/** The meaning of the word as it stands. A verb also has its plain meaning from the dictionary; in a noun that is easy to see. */
export function meaningOf(e: Entry | undefined): { text: string; basic?: string } | undefined {
  if (!e?.gloss) return undefined;
  if (e.own) return { text: e.gloss };
  const isVerb = ["past", "present", "command"].includes(e.kind ?? "");
  const text = (isVerb ? verb(e) : noun(e)) ?? e.gloss;
  if (text === e.gloss || text === meanings(e.gloss).join(", ")) return { text: e.gloss };
  if (!isVerb) return { text };
  return { text, basic: e.gloss.startsWith("to ") ? e.gloss : `to ${e.gloss}` };
}

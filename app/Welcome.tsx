import {
  IconBuildingBank, IconCalendarDollar, IconCalendarStar, IconCheck, IconListDetails, IconCreditCard, IconEyeOff, IconMicrophone, IconPigMoney, IconPlayerPlayFilled,
  IconPlayerStopFilled, IconReceipt, IconRepeat, IconShieldLock, IconSpeakerphone, IconUsers, IconX,
} from "@tabler/icons-react";
import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { CATEGORIES, type Category } from "@/lib/items";
import { rupees, sum } from "@/lib/money";
import { type Lang, LANG_NAMES, LANGS, sentence } from "@/lib/say";
import { hush, play, wakeVoice } from "@/lib/voice";
import { BasketIcon } from "./icons";
import { Basket } from "./Home";
import { Logo } from "./Logo";
import { CONTACT, PolicyLinks } from "./Policy";
import { Purse } from "./Purse";
import "./welcome.css";

/** What the app is, in the form search engines read. Only what the page itself says. */
const ABOUT = JSON.stringify({
  "@context": "https://schema.org", "@type": "WebApplication", name: "Ask My Wallet", url: "https://askmywallet.com/", image: "https://askmywallet.com/opengraph-image.png",
  description: "A family budget app you can talk to. Say what you spent, or ask before you buy, and see what is left for the month.",
  applicationCategory: "FinanceApplication", operatingSystem: "Any phone or computer with a browser", browserRequirements: "Requires JavaScript",
  offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
  featureList: ["Add spending by voice in Tamil, Hindi, Telugu, Kannada, Malayalam or English", "Ask before you buy", "One budget for the whole family", "Bill photos", "Subscription calendar", "Monthly reports"],
});

// The same made-up family as the sample, so the picture matches what people find when they try it.
const LIMITS: Record<Category, number> = { food: 6000, transport: 4000, groceries: 9000, shopping: 2000, fun: 1000, bills_other: 28000 };
const SPENT: Record<Category, number> = { food: 450, transport: 1620, groceries: 850, shopping: 0, fun: 600, bills_other: 18000 };
const LEFT = 29980;
const SAID: { text: string; category: Category; amount: number }[] = [
  { text: "Auto 120", category: "transport", amount: 120 },
  { text: "Coffee 40", category: "food", amount: 40 },
  { text: "Vegetables 300", category: "groceries", amount: 300 },
];

const QUESTION: Record<Lang, string> = { ta: "2,000 ரூபாக்கு ஷூ வாங்கலாமா?", hi: "2,000 के जूते ले लूँ क्या?", te: "2,000 కి షూ కొనొచ్చా?", kn: "2,000ಕ್ಕೆ ಶೂ ತಗೋಬಹುದಾ?", ml: "2,000 രൂപയ്ക്ക് ഷൂ വാങ്ങാമോ?", en: "Can I buy shoes for 2,000?" };
const REPLY = { type: "answer" as const, baskets: [{ category: "shopping" as const, left: 0 }], wallet: LEFT - 2000 };

/** Scrolls without touching the address, which the app uses to choose a screen. */
const jump = (e: MouseEvent<HTMLAnchorElement>) => {
  const to = document.querySelector(e.currentTarget.hash);
  if (!to) return;
  e.preventDefault();
  to.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
};

/** What people see before they sign in. `unsure` is true until we know whether they already are. */
export function Welcome({ unsure, onSample }: { unsure: boolean; onSample: () => void }) {
  const start = <a className="button go-green" href="#signup">Start your family&apos;s wallet</a>;
  const sample = <button type="button" className="soft" onClick={onSample}>Try a sample family</button>;
  return (
    <div className={`landing${unsure ? " unsure" : ""}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ABOUT }} />
      <header className="top">
        <div className="wide">
          <span className="brand"><Logo /></span>
          <nav aria-label="On this page">
            <a href="#privacy" onClick={jump}>Privacy</a>
            <a href="#what" onClick={jump}>What it does</a>
            <a href="#family" onClick={jump}>For the family</a>
            <a href="#how" onClick={jump}>How it works</a>
            <a href="#questions" onClick={jump}>Questions</a>
          </nav>
          <a className="button plain" href="#signin">Sign in</a>
          <a className="button go-green" href="#signup">Get started</a>
        </div>
      </header>

      <section className="wide opener">
        <div>
          <p className="tagline">The family budget you can talk to</p>
          <h1>Can we afford it? Just ask.</h1>
          <p className="lead">Say what you spent, or what you&apos;re thinking of buying, in Tamil, Hindi, Telugu, Kannada, Malayalam or English. Ask My Wallet tells you what will be left, before the money is gone.</p>
          <div className="actions">{start}{sample}</div>
          <p className="note">No sign-up for the sample, and nothing to install.</p>
          <a className="pledge" href="#privacy" onClick={jump}><IconShieldLock size={26} stroke={1.75} aria-hidden /><span><strong>We never sell your data.</strong> No ads, and no bank login.</span></a>
        </div>
        <Picture />
      </section>

      <section className="band green" id="privacy">
        <div className="wide">
          <h2>Your family&apos;s money is not our product</h2>
          <p className="lead">Your data is for your family&apos;s budget, and nothing else. When we charge one day, it will be a simple subscription. That is how we&apos;ll earn, never from your data.</p>
          <div className="promises">
            <Promises title="We never" icon={<IconX size={20} stroke={2.25} aria-hidden />} of={["Sell or rent your data", "Show ads, or offer you loans, cards or insurance", "Use your data for marketing, upselling or cross-selling", "Ask for card numbers, PINs or bank passwords"]} />
            <Promises title="And no trouble" icon={<IconCheck size={20} stroke={2.25} aria-hidden />} of={["No bank to connect, no messages to share", "Nothing to install", "No long forms. Just say it", "Leave when you like. You can delete your account in the app"]} />
          </div>
          <ul className="extras">
            <Extra icon={<IconEyeOff />} title="We don't keep your recordings">Your voice is sent to Sarvam, an Indian AI company, to be turned into words. We save the entry you approve, not the sound. <a href="/privacy">Read how Sarvam may use it</a>.</Extra>
            <Extra icon={<IconShieldLock />} title="Each family sees only its own">Your budget is stored in a database in Mumbai, and the database itself checks who may see each entry.</Extra>
          </ul>
        </div>
      </section>

      <section className="wide" id="what">
        <h2>Talk about money the way you already do</h2>
        <p className="lead">No spreadsheets, and no long forms. Say it once and check the card.</p>
        <div className="stories">
          <Story title="Say everything in one go" text="Mix languages if that's how you talk. Each thing you bought gets its own card, in the right basket. Nothing is saved until you tap Add.">
            <p className="bubble you">“Auto 120, kaaikari 300”</p>
            <Row of="transport" name="Auto" side="₹120" />
            <Row of="groceries" name="Vegetables" side="₹300" />
          </Story>
          <Story title="Everyone can ask for what they need" text="New shoes, a school trip, a birthday gift. The request goes to the head of the family, who sees what it does to the budget and then accepts or says no.">
            <Row of="shopping" name="New shoes for Divya" side="₹2,000" />
            <p className="effect">Waiting for Meena&apos;s answer</p>
            <Row of="fun" name="Movie on Sunday" side="₹400" />
            <p className="effect">Accepted</p>
          </Story>
          <Story title="Running short? Say where it will come from" text="Past savings, a card, a loan, or someone in the family. If it has to be paid back, the date goes on your home screen and the amount is kept aside in the plan.">
            <div className="ways">
              <span className="s-past_savings"><IconPigMoney size={20} stroke={1.75} aria-hidden />Past savings</span>
              <span className="s-card"><IconCreditCard size={20} stroke={1.75} aria-hidden />Credit card</span>
              <span className="s-loan"><IconBuildingBank size={20} stroke={1.75} aria-hidden />Loan</span>
              <span className="s-person"><IconUsers size={20} stroke={1.75} aria-hidden />Family or friend</span>
            </div>
            <p className="effect short">Pay back ₹1,500 by 5 February</p>
          </Story>
        </div>
        <ul className="extras">
          <Extra icon={<IconCalendarDollar />} title="A plan for the month">Add your income, bills and savings goal, then share the rest between the baskets.</Extra>
          <Extra icon={<IconBuildingBank />} title="Bank accounts and cards">Name your accounts and enter what&apos;s in them. The balances follow what you spend, receive and repay.</Extra>
          <Extra icon={<IconReceipt />} title="Bills, before they are late">Snap a bill. If it isn&apos;t paid yet, the wallet keeps that money aside and reminds you, inside the app, before the last date.</Extra>
          <Extra icon={<IconListDetails />} title="Small UPI payments, all at once">Choose a screenshot of your payment history. Tick the ones to add, and each goes to its basket.</Extra>
          <Extra icon={<IconCalendarStar />} title="Big costs ahead">Insurance, a festival or a trip? See how much to set aside each month, and whether your plan has room.</Extra>
          <Extra icon={<IconRepeat />} title="Subscriptions">See every renewal on a calendar, and what they all cost in a year. Before each one renews, the wallet asks if you still use it.</Extra>
          <Extra icon={<IconSpeakerphone />} title="Your reports">See where the money went in any month, quarter, financial year or dates you choose, and how you felt when you spent. Download it as a PDF or spreadsheet.</Extra>
          <Extra icon={<IconMicrophone />} title="A mic on every screen">Remembered something? Tap the mic wherever you are. You can always type instead.</Extra>
        </ul>
      </section>

      <Conversation />

      <section className="wide" id="family">
        <div>
          <h2>One wallet. Everyone sees what they should.</h2>
          <p className="lead">Up to five people, each on their own phone, with an invite code.</p>
          <ul className="people">
            <li><span className="tag">Head</span><h3>Runs the plan</h3><p>Sets the budget, accepts or rejects requests, and invites the family.</p></li>
            <li><span className="tag">Partner</span><h3>Sees the whole picture</h3><p>Sees the plan, the bills and the bank accounts, and adds their own income.</p></li>
            <li><span className="tag">Member</span><h3>Spends and asks</h3><p>Sees the baskets, their own purchases and their own requests. Never sees income, bills or bank balances.</p></li>
          </ul>
        </div>
      </section>

      <section className="wide" id="how">
        <h2>Ready in three steps</h2>
        <ol className="steps">
          <li><h3>Start your family</h3><p>Sign up with your email and give your family a name. Someone already started? Use their invite code.</p></li>
          <li><h3>Plan the month</h3><p>Add income and bills, then fill the baskets by typing or by saying “Groceries 8,000”.</p></li>
          <li><h3>Just talk</h3><p>Say what you spent as it happens, and ask before the big things. The wallet keeps count.</p></li>
        </ol>
      </section>

      <section className="wide" id="questions">
        <h2>Questions people ask</h2>
        <div className="asked">
          <Asked q="Do I have to pay?">Not now. It&apos;s free today, and we don&apos;t ask for a card. It will become a paid subscription in the near future. We&apos;ll show you the price first, and you decide whether to continue.</Asked>
          <Asked q="Which phones does it work on?">Any recent iPhone or Android phone, in the browser. It opens on a computer too.</Asked>
          <Asked q="How many of us can join?">Up to five people in one family. Someone without a phone doesn&apos;t need a place: the head or partner can ask for things on their behalf.</Asked>
          <Asked q="Do I have to speak?">No. You can type the same sentence, or fill in a card yourself.</Asked>
          <Asked q="Can I mix Tamil and English?">Yes. Hindi, Telugu, Kannada and Malayalam mix with English too. “Auto 120, kaaikari 300” works just as it is.</Asked>
          <Asked q="Does it read my bank messages?">No. It counts only what your family adds. If a balance looks wrong, you can correct it.</Asked>
          <Asked q="Can the AI get my sums wrong?">The AI only understands your sentence. Ordinary code does the adding and subtracting. The AI can still mishear you, so you see every card before it is saved.</Asked>
          <Asked q="Can I delete everything?">Yes, in the app, at any time. <a href="/delete-data">See what gets deleted</a>.</Asked>
          <Asked q="Will it tell me what to do with my money?">No. It shows what will be left. The decision is yours.</Asked>
        </div>
      </section>

      <section className="wide">
        <div className="closer">
          <h2>Next time someone says “can we buy this?”, ask the wallet.</h2>
          <div className="actions">{start}{sample}</div>
          <p>Free today. No card needed.</p>
        </div>
      </section>

      <footer>
        <div className="wide">
          <div><Logo /><p>The family budget you can talk to. Your data is never sold, and never used to sell to you.</p></div>
          <nav aria-label="The app"><h3>The app</h3><a href="#what" onClick={jump}>What it does</a><a href="#how" onClick={jump}>How it works</a><a href="#questions" onClick={jump}>Questions</a><a href="#signin">Sign in</a></nav>
          <nav aria-label="Your data"><h3>Your data</h3><PolicyLinks /><a href={`mailto:${CONTACT}`}>Write to us</a></nav>
          <p className="made">Being built for the Sarvam Year-End Hackathon 2026. It listens, understands and speaks with Sarvam&apos;s Saaras, Sarvam 105B and Bulbul. <a href="https://github.com/skymaninvestments/manasu-kaasu">See the code</a></p>
        </div>
      </footer>
    </div>
  );
}

/** The home screen of the app, with sentences to try. Nothing is sent anywhere. */
function Picture() {
  const [said, setSaid] = useState<number[]>([]);
  const clasp = useRef<SVGGElement>(null);
  const added = (c?: Category) => sum(said.map((i) => SAID[i]).filter((s) => !c || s.category === c).map((s) => s.amount));
  const left = LEFT - added();
  return (
    <div className="picture">
      <div className="phone" aria-hidden="true">
        <Purse month={{ left, status: "on_track", safePerDay: Math.floor(left / 15) }} budget={50000} canPlan={false} clasp={clasp} />
        <div className="baskets">
          {CATEGORIES.map((c) => <Basket key={c} still category={c} spent={SPENT[c] + added(c)} budget={LIMITS[c]} />)}
        </div>
      </div>
      <p>Tap one, as if you said it:</p>
      <div className="tries">
        {SAID.map((s, i) => (
          <button key={s.text} type="button" className={`c-${s.category}`} aria-pressed={said.includes(i)} onClick={() => setSaid(said.includes(i) ? said.filter((x) => x !== i) : [...said, i])}>“{s.text}”</button>
        ))}
      </div>
      <p className="sr" role="status">{said.length > 0 && `${rupees(left)} left in the wallet`}</p>
    </div>
  );
}

function Conversation() {
  const [lang, setLang] = useState<Lang>("ta");
  const [state, setState] = useState<"" | "playing" | "failed">("");
  const mine = useRef(0);
  useEffect(() => () => hush(), []);

  async function hear() {
    const turn = ++mine.current;
    if (state === "playing") { hush(); return setState(""); }
    wakeVoice(); // iPhones need the sound to begin inside the tap.
    setState("playing");
    let next: "" | "failed" = "";
    try {
      await play(async () => {
        const res = await fetch(`/voice/shoes-${lang}.mp3`);
        if (!res.ok) throw new Error("no clip");
        return res.blob();
      }, () => {});
    } catch { next = "failed"; }
    if (turn === mine.current) setState(next);
  }
  return (
    <section className="band pink">
      <div className="wide talk">
        <div>
          <h2>It answers out loud, like someone at home</h2>
          <p className="lead">Choose a language and hear what it says.</p>
          <div className="langs" role="group" aria-label="Language">
            {LANGS.map((l) => <button key={l} type="button" lang={l} aria-pressed={l === lang} onClick={() => { mine.current++; hush(); setState(""); setLang(l); }}>{LANG_NAMES[l]}</button>)}
          </div>
        </div>
        <div className="chat">
          <p className="bubble you" lang={lang}>{QUESTION[lang]}</p>
          <div className="bubble wallet">
            <p lang={lang}>{sentence(REPLY, lang)}</p>
            <button type="button" onClick={hear}>
              {state === "playing" ? <IconPlayerStopFilled size={18} aria-hidden /> : <IconPlayerPlayFilled size={18} aria-hidden />}{state === "playing" ? "Stop" : "Hear it"}
            </button>
            {state === "failed" && <p role="alert">That didn&apos;t play. Check your connection and try again.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}

function Story({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return <article className="story"><div className="scene">{children}</div><h3>{title}</h3><p>{text}</p></article>;
}
function Row({ of, name, side }: { of: Category; name: string; side: string }) {
  return <div className={`row c-${of}`}><span className="chip"><BasketIcon of={of} size={20} /></span><span>{name}</span><strong>{side}</strong></div>;
}
function Extra({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return <li><span className="round" aria-hidden="true">{icon}</span><div><h3>{title}</h3><p>{children}</p></div></li>;
}
function Promises({ title, icon, of }: { title: string; icon: ReactNode; of: string[] }) {
  return <div><h3>{title}</h3><ul>{of.map((t) => <li key={t}>{icon}<span>{t}</span></li>)}</ul></div>;
}
function Asked({ q, children }: { q: string; children: ReactNode }) {
  return <details><summary>{q}</summary><p>{children}</p></details>;
}

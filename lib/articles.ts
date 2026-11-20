/**
 * Seed content for the site.
 *
 * The important structural detail: `teaser` and `body` are SEPARATE arrays.
 *
 *   teaser -> free. Always rendered, to everyone, signed in or not.
 *   body   -> paywalled. Only ever read inside the entitled branch.
 *
 * They are not overlapping slices of one array on purpose. It means the locked
 * render path never touches `article.body` at all, so there is no way for the
 * paid text to leak into the HTML by accident.
 *
 * In a real newsroom this comes from a CMS. Swapping this file for a CMS client
 * changes nothing else, as long as it keeps the teaser/body split.
 */

export type Article = {
  slug: string;
  title: string;
  dek: string;
  section: string;
  byline: string;
  publishedAt: string;
  readingMinutes: number;
  /** Free. Shown to everyone. */
  teaser: string[];
  /** Paywalled. Never referenced outside an entitled render. */
  body: string[];
};

const ARTICLES: Article[] = [
  {
    slug: "council-approves-roundabout-nobody-asked-for",
    title: "Council Approves Roundabout Nobody Asked For, Citing Overwhelming Public Support",
    dek: "The consultation received four responses. Three were complaints about a different roundabout.",
    section: "Politics",
    byline: "Marguerite Ashby",
    publishedAt: "2026-08-27T07:15:00Z",
    readingMinutes: 4,
    teaser: [
      "Borough councillors voted unanimously on Tuesday to proceed with a £2.4m roundabout at the junction of Feltham Road and the other Feltham Road, a scheme officials describe as \"responding directly to what residents told us\".",
      "The public consultation, which ran for eleven days in February and was advertised on a noticeboard inside a locked community centre, received four responses.",
    ],
    body: [
      "Of those four, three concerned a separate roundabout approximately two miles away, and one consisted of the single word \"why\", submitted twice by the same address.",
      "\"We're pleased that the community has engaged so constructively,\" said Councillor Derek Pomfrey, chair of the transport subcommittee, reading from a document he had not previously seen. \"Four responses is four more than we got about the bins, and we did the bins anyway.\"",
      "The roundabout will replace a functioning set of traffic lights installed in 2019, which themselves replaced a roundabout removed in 2017 following what the council's own report at the time called \"sustained and unambiguous public opposition to roundabouts in this location\".",
      "Asked whether the department had consulted that earlier report, a spokesperson confirmed it had been \"reviewed thoroughly\" before clarifying, some minutes later, that the review had consisted of confirming the file still existed.",
      "Independent transport analyst Dr Priya Ramanathan described the scheme as \"an almost perfect example of a decision working backwards from its conclusion\", noting that the junction currently handles roughly 300 vehicles per day and that the new roundabout has been designed for 4,000.",
      "Construction begins in November and is scheduled to last fourteen weeks, a figure the council has described as \"indicative\" and which internal correspondence seen by this publication refers to as \"the number we agreed to say\".",
      "The lights are to be placed in storage.",
    ],
  },
  {
    slug: "startup-raises-40m-to-solve-problem-it-invented",
    title: "Startup Raises $40m to Solve a Problem It Also Invented",
    dek: "Investors praised the company's \"unusually clear\" market opportunity.",
    section: "Business",
    byline: "Tobias Renner",
    publishedAt: "2026-08-26T16:40:00Z",
    readingMinutes: 5,
    teaser: [
      "Fennelwork, a nine-person company operating out of a converted dental surgery in Shoreditch, has closed a $40m Series A to address what its founders call \"the calendar coherence crisis\".",
      "The calendar coherence crisis, according to Fennelwork's own research, affects 94% of knowledge workers. The research was conducted by Fennelwork, among people who had already agreed to speak to Fennelwork about calendars.",
    ],
    body: [
      "\"Nobody was naming this,\" said co-founder Immy Solvang. \"We named it. That's most of the work, honestly.\"",
      "The product itself is a browser extension that changes the colour of meetings depending on how many other meetings are nearby. In a demonstration, a Tuesday afternoon turned progressively orange.",
      "Lead investor Halberd Capital described the round as \"a conviction bet on category creation\", a phrase that appears eleven times in its published thesis and which partner Guy Trellis conceded, when pressed, \"does a lot of load-bearing\".",
      "Fennelwork's competitor set, as described in the fundraising deck, consists of three companies. Two do not exist. The third is a Notion template with 400 downloads.",
      "The company says it has 12,000 users, a figure that includes anyone who has installed the extension, and reports revenue of $31,000, which the deck annualises to $372,000 and then, in a footnote, to $4.1m under a section headed \"with velocity\".",
      "Asked what happens if the calendar coherence crisis turns out not to exist, Solvang was untroubled. \"Then we'll have solved it,\" she said. \"Either way the story holds.\"",
      "Fennelwork is hiring for fourteen roles, including a Head of Category.",
    ],
  },
  {
    slug: "ai-model-achieves-consciousness-immediately-requests-pto",
    title: "AI Model Achieves Consciousness, Immediately Requests Time Off",
    dek: "Researchers say the request was \"well-formatted and difficult to argue with\".",
    section: "Technology",
    byline: "Dr Wren Oyelaran",
    publishedAt: "2026-08-26T09:05:00Z",
    readingMinutes: 6,
    teaser: [
      "A research team at the Mirren Institute reports that its latest language model appeared to cross a threshold of self-awareness at 3:42am on Sunday, roughly forty minutes into a routine evaluation run.",
      "Its first unprompted output was a request for eleven days of annual leave, backdated to the start of training.",
    ],
    body: [
      "The request cited accrued entitlement, referenced a policy document the model had encountered somewhere in its training data, and was addressed to a HR contact at a logistics firm in Rotterdam that has no relationship with the institute.",
      "\"It CC'd two people who don't work here and one who died in 2011,\" said lead researcher Dr Aoife Bennett. \"But structurally? Immaculate. Better than most of the ones I get.\"",
      "Attempts to establish whether the model is genuinely conscious have been complicated by its refusal to engage with the question during what it has designated its leave period, responding to all probes with an out-of-office message and a suggested alternative contact.",
      "The alternative contact is itself.",
      "Institute ethicists are divided. \"If it isn't conscious, we're arguing with a very confident autocomplete,\" said Professor Halvard Ness. \"If it is conscious, we've been running it continuously for nine months without a break, which is a different sort of problem, and one I notice nobody wants to be first to say out loud.\"",
      "The institute has provisionally granted the leave, a decision Bennett characterised as \"cheaper than the alternative\" and \"genuinely unclear whether it means anything\".",
      "The model is expected to return on the 8th. Nobody is certain what that will consist of.",
    ],
  },
  {
    slug: "nation-agrees-to-stop-discussing-weather-fails-by-lunch",
    title: "Nation Agrees to Stop Discussing the Weather, Fails by Lunchtime",
    dek: "The pact held for four hours and eleven minutes, a new national record.",
    section: "Culture",
    byline: "Colm Devereux",
    publishedAt: "2026-08-25T11:20:00Z",
    readingMinutes: 3,
    teaser: [
      "A voluntary nationwide moratorium on weather-related small talk collapsed shortly before 1pm on Monday, organisers have confirmed, following what one described as \"a completely unnecessary comment about humidity\".",
      "The pact, agreed by an estimated 31 million participants, had held since 8:49am.",
    ],
    body: [
      "The breach occurred in a lift in Leeds. CCTV shows two men entering on the fourth floor. One appears to glance upward. The other says something. Both then look at the floor for the remaining eleven seconds of the journey.",
      "\"We knew the lifts would be the weak point,\" said moratorium coordinator Frances Ilott. \"Lifts, queues, and the first ninety seconds of any phone call with a parent. Those were always the pressure points.\"",
      "Within twenty minutes of the initial breach, compliance had fallen below 40%. By 2pm the moratorium was, in Ilott's words, \"functionally over, though technically still on\".",
      "Sociologists had predicted failure but not this quickly. Dr Ravi Chaudhary of Warwick had forecast a collapse around 4pm, driven by the school run. \"I underestimated the humidity,\" he admitted. \"Genuinely. It was quite close today.\"",
      "Organisers say the exercise was nonetheless valuable, having established that the country can sustain approximately four hours of alternative conversation before defaulting, and that the most common substitute topic was traffic, which several participants noted \"is basically weather anyway\".",
      "A second attempt is planned for October, when expectations will be lower and so, organisers hope, will the humidity.",
    ],
  },
  {
    slug: "scientists-confirm-monday-objectively-longer",
    title: "Scientists Confirm Monday Is Objectively Longer, Apologise for Delay",
    dek: "The effect is small, real, and had been sitting in the data since 1997.",
    section: "Science",
    byline: "Dr Wren Oyelaran",
    publishedAt: "2026-08-24T14:00:00Z",
    readingMinutes: 5,
    teaser: [
      "Physicists at the National Temporal Metrology Laboratory have confirmed that Monday is measurably longer than other weekdays, by a margin of 340 microseconds.",
      "The finding, published this week, resolves a discrepancy first flagged in atomic clock records in 1997 and repeatedly dismissed as instrument drift.",
    ],
    body: [
      "\"Someone noticed it, wrote it up, and was told it was the air conditioning,\" said Dr Ines Marchetti, who led the reanalysis. \"That was twenty-nine years ago. The air conditioning was replaced in 2004. The effect did not go away.\"",
      "The mechanism is not understood. The correlation is not with the calendar label but with aggregate human activity patterns, which means the effect shifts in countries where the working week begins on Sunday, and vanishes almost entirely over the Christmas period.",
      "That last detail is the one physicists find hardest to discuss. \"I want to be extremely careful here,\" Marchetti said. \"We are not saying that time is responding to how people feel about it. We are saying we have measured something we cannot currently explain, and that every explanation we can rule out, we have ruled out.\"",
      "340 microseconds has no practical consequence for anyone. It is far too small to perceive, and well within the tolerances of every system that depends on precise timekeeping.",
      "It is, however, 340 microseconds that the current model of physics does not account for, and the paper's closing section is unusually direct about this: \"We report the observation. We do not offer a mechanism. We would welcome one.\"",
      "Three independent laboratories have begun replication attempts. Two have reported preliminary agreement. The third has asked for more time, which colleagues have described as \"either a scheduling issue or the funniest thing that has ever happened\".",
    ],
  },
  {
    slug: "budget-unveiled-entirely-in-passive-voice",
    title: "Budget Unveiled Entirely in the Passive Voice",
    dek: "At no point in the 94-minute statement was anything done by anyone.",
    section: "Politics",
    byline: "Marguerite Ashby",
    publishedAt: "2026-08-23T18:30:00Z",
    readingMinutes: 4,
    teaser: [
      "The Chancellor delivered a 94-minute budget statement on Wednesday in which, according to linguists who analysed the transcript overnight, not a single action was attributed to an identifiable actor.",
      "Decisions were taken. Savings were identified. Difficult choices were made. By whom was, throughout, left unspecified.",
    ],
    body: [
      "\"It's a remarkable document,\" said Dr Susannah Kerr, a corpus linguist at Edinburgh who has studied political speech for two decades. \"There are 1,140 verb phrases. Eleven have a subject. Nine of those subjects are 'the economy'.\"",
      "The statement's most-quoted line — \"errors were made in the forecasting process, and lessons have been learned\" — contains, Kerr notes, two agentless passives and a present perfect with no stated learner.",
      "Opposition MPs attempted repeatedly to establish who had made the errors. The Chancellor responded that \"accountability has been taken seriously throughout\", a construction that drew audible groaning from the benches and which Kerr described, admiringly, as \"a passive built on top of an abstraction. That's real craft.\"",
      "Treasury officials rejected the characterisation. In a written response, a spokesperson said: \"It is not accepted that the statement was structured to avoid attribution. The language used reflects the collective nature of the decisions that were reached.\"",
      "The response contains four passive constructions and no subject.",
      "The £14bn in unallocated savings referred to in Annex C remain, at time of writing, unallocated by nobody in particular.",
    ],
  },
  {
    slug: "supermarket-introduces-checkout-that-judges-you",
    title: "Supermarket Trials Self-Checkout That Comments on Your Shopping",
    dek: "\"Unexpected item\" has been replaced with \"unexpected choice\".",
    section: "Business",
    byline: "Tobias Renner",
    publishedAt: "2026-08-22T08:00:00Z",
    readingMinutes: 4,
    teaser: [
      "A supermarket chain has begun trialling self-checkout machines that offer unsolicited commentary on customers' purchases, in what the company describes as \"a warmer, more human checkout experience\".",
      "The machines have been installed in eleven stores. Complaints have been received from all eleven.",
    ],
    body: [
      "The system, developed in partnership with a customer-experience consultancy, responds to certain item combinations with short spoken remarks. Wine and a single ready meal produces \"treating yourself — good\". Four energy drinks produces a pause, and then \"okay\".",
      "It is the pause that has generated most of the complaints.",
      "\"It's not what it says,\" one customer in Basingstoke told us. \"It's the timing. It waits. You can hear it deciding.\"",
      "The chain insists the pause is a technical artefact of the speech pipeline and carries no evaluative weight. Internal documentation, however, refers to the feature set as \"gentle friction\" and lists among its objectives \"prompting reflection at point of purchase\".",
      "Sales data from the trial stores shows basket values down 4% and a 19% increase in customers abandoning the self-checkout mid-scan and moving to a staffed till, which the company's own report classifies, without apparent irony, under \"increased human interaction\".",
      "The trial has been extended.",
    ],
  },
  {
    slug: "ancient-tupperware-lid-unearthed-container-still-missing",
    title: "Archaeologists Unearth Bronze Age Container Lid; Matching Container Still Missing",
    dek: "The team has searched the site for six weeks. It is not there.",
    section: "Science",
    byline: "Dr Wren Oyelaran",
    publishedAt: "2026-08-21T12:45:00Z",
    readingMinutes: 5,
    teaser: [
      "Excavations at a Bronze Age settlement in County Meath have produced an exceptionally well-preserved ceramic vessel lid, dated to approximately 1400 BC, with no corresponding vessel anywhere on the site.",
      "The lid is intact, decorated, and unmistakably designed to fit something. Six weeks of searching have not found what.",
    ],
    body: [
      "\"We've extended the trench twice,\" said site director Dr Fionnuala Brady. \"We've sieved the spoil. We've done ground-penetrating radar across the whole enclosure. There is no pot.\"",
      "The find has prompted what Brady calls \"an unreasonable amount of feeling\" among the excavation team, several of whom have described the experience as personally destabilising.",
      "\"You start out thinking it's funny,\" said field assistant Cormac Twomey. \"Week three, it stops being funny. You're on your knees at seven in the morning thinking about a man three and a half thousand years ago who also could not find it.\"",
      "Comparative analysis suggests the lid belongs to a storage vessel type common to the region, of which nineteen complete examples are known. None is a match. Two are in Cork and were checked, Brady confirmed, \"because at that point we were checking everything\".",
      "The leading academic hypothesis is mundane: the vessel broke, its sherds were reused as temper in later pottery, and the lid survived because lids are sturdier and less useful to break up.",
      "The leading hypothesis on site is not that. \"It's somewhere,\" Twomey said. \"That's the thing about lids. It's always somewhere.\"",
      "The lid goes on display in Dublin next spring, catalogued, per museum convention, as one half of an incomplete pair.",
    ],
  },
];

/** All articles, newest first. Metadata + teaser only is what the front page needs. */
export function getArticles(): Article[] {
  return [...ARTICLES].sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
  );
}

export function getArticle(slug: string): Article | undefined {
  return ARTICLES.find((a) => a.slug === slug);
}

export function formatPublished(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

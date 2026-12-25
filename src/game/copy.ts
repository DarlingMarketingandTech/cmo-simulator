import type { FocusId, LevelId, MoveId, PriceId } from './model';

/** The public name. The web app manifest repeats it. */
export const GAME_NAME = 'Marketing Campaign Simulator';
/** Once the leaderboard works, add "and see how your strategy compares" (owner, 2026-12-25). Visitors never read the word "game". */
export const TAGLINE = 'Make a year of real-world marketing decisions and learn what works';

export const LEVEL_COPY: Record<LevelId, { name: string; text: string }> = {
  easy: { name: 'Good footing', text: '$11,000 a season, a decent reputation and a steady phone.' },
  normal: { name: 'Getting by', text: '$9,000 a season. One call in three goes unanswered.' },
  hard: { name: 'Uphill', text: '$7,000 a season, a tired website, a so-so rating and a strong rival.' },
};
export const FOCUS_COPY: Record<FocusId, { name: string; text: string }> = {
  urgent: { name: 'Urgent repairs', text: 'Plenty of calls at about $560 a job. People pick whoever answers.' },
  projects: { name: 'Bigger projects', text: 'Fewer calls at about $1,240 a job. People check your reviews first.' },
  upkeep: { name: 'Yearly upkeep', text: 'Smaller jobs, about $520, from customers who come back.' },
};

export const MOVE_COPY: Record<MoveId, { name: string; text: string; sizes: string[]; tip: string; without: string; once?: string }> = {
  phones: { name: 'Answer every call', text: 'An answering service picks up when you can’t, for this season.', sizes: ['No', 'Yes'], tip: 'It makes every ad you buy work harder.', without: 'answering every call' },
  website: { name: 'Fix the website', text: 'Fast on a phone, clear prices, easy to call from.', sizes: ['No', 'Yes'], tip: 'You pay once and it helps every season after.', without: 'fixing the website', once: 'Done. It keeps working.' },
  reviews: { name: 'Ask for reviews', text: 'A short note after each job. Your rating climbs over the next seasons.', sizes: ['No', 'Yes'], tip: 'A better rating wins more jobs and lets you charge more.', without: 'asking for reviews' },
  reminders: { name: 'Remind past customers', text: 'An email and a text to people who already know you.', sizes: ['No', 'Yes'], tip: 'Your cheapest work. It weakens if you send it every season.', without: 'reminding past customers' },
  search: { name: 'Search ads', text: 'Show up when someone nearby looks for help right now.', sizes: ['None', 'Small', 'Medium', 'Large'], tip: 'Each extra dollar buys a little less than the last.', without: 'search ads' },
  local: { name: 'Local search results', text: 'Keep your map listing and pages in order. Starts working next season.', sizes: ['No', 'Yes'], tip: 'Slow to start, then it brings calls you don’t pay for one by one.', without: 'local search work' },
  mail: { name: 'Postcards', text: 'Mail the streets around your recent jobs.', sizes: ['None', 'Some streets', 'More streets'], tip: 'Works better once people have heard of you.', without: 'postcards' },
  social: { name: 'Social posts and ads', text: 'Before-and-after photos to people in your area.', sizes: ['None', 'Small', 'Medium'], tip: 'Few calls this week. More people recognize your name later.', without: 'social posts' },
  trucks: { name: 'Letter the trucks', text: 'Your name and number on every truck and yard sign.', sizes: ['No', 'Yes'], tip: 'You pay once and people see it every day.', without: 'lettering the trucks', once: 'Done. People keep seeing it.' },
  crew: { name: 'Add a crew', text: 'Two more people for this season, about 60 more jobs.', sizes: ['No', 'Yes'], tip: 'Only pays when you have more work than you can do.', without: 'adding a crew' },
};
export const GROUPS: { title: string; moves: MoveId[] }[] = [
  { title: 'Win more of the calls you get', moves: ['phones', 'website', 'reviews'] },
  { title: 'Get more calls', moves: ['reminders', 'search', 'local', 'mail', 'social', 'trucks'] },
  { title: 'Do more jobs', moves: ['crew'] },
];
export const PRICE_COPY: Record<PriceId, { name: string; phrase: string }> = {
  lower: { name: '10% lower', phrase: 'cutting your prices 10%' },
  same: { name: 'As they are', phrase: 'keeping your prices as they were' },
  higher: { name: '8% higher', phrase: 'raising your prices 8%' },
};

export const EVENT_COPY: Record<string, { title: string; text: string; choices: Record<string, { name: string; text: string }> }> = {
  heatwave: { title: 'A heat wave hits', text: 'Air conditioners are failing all over town and your phone won’t stop.', choices: {
    overtime: { name: 'Pay overtime', text: 'More calls, and the crews to handle them.' },
    regulars: { name: 'Put regulars first', text: 'Fewer new calls. Your customers remember it.' },
    everyone: { name: 'Say yes to everyone', text: 'People will wait and some will complain.' } } },
  badreview: { title: 'A one-star review is going around', text: 'Someone waited two days for a call back and wrote about it.', choices: {
    makeright: { name: 'Go back and fix it', text: 'It costs a visit and earns a better review.' },
    reply: { name: 'Reply politely', text: 'It softens the damage.' },
    ignore: { name: 'Leave it', text: 'Nothing to do today. People will keep reading it.' } } },
  backlog: { title: 'People you turned away are talking', text: 'You had more work than you could do last season.', choices: {
    callback: { name: 'Call them back', text: 'Offer the first open dates.' },
    moveon: { name: 'Move on', text: 'They’ll find someone else.' } } },
  neighbors: { title: 'A neighborhood group recommends you', text: 'Forty people are asking who you are.', choices: {
    groupday: { name: 'Offer a neighborhood day', text: 'One street, one day, one good price.' },
    thanks: { name: 'Say thank you', text: 'A few will still call.' } } },
  rival: { title: 'A new competitor is undercutting you', text: 'Their flyers are on every door.', choices: {
    whyus: { name: 'Show why you’re worth it', text: 'Photos, guarantees and your reviews, sent around town.' },
    match: { name: 'Match their extras', text: 'Nothing up front, but every job costs you more to do.' },
    ignore: { name: 'Ignore them', text: 'Some callers will go to them.' } } },
  adprices: { title: 'Search ads just got more expensive', text: 'Another company is bidding on the same words.', choices: {
    tune: { name: 'Clean up your ads', text: 'Drop the searches that never turn into jobs.' },
    pay: { name: 'Pay the higher price', text: 'Each call from an ad costs about 30% more.' } } },
  truck: { title: 'A truck breaks down', text: 'It’s the one with all the tools in it.', choices: {
    repair: { name: 'Fix it today', text: 'Back on the road tomorrow.' },
    wait: { name: 'Wait for the part', text: 'You can do about 30 fewer jobs.' } } },
};

export const RANKS = [
  { from: 800, name: 'The one everybody calls', text: 'Marketing paid for itself many times over, and next year starts ahead.' },
  { from: 600, name: 'First name people think of', text: 'Your spending worked together, and it shows in the profit.' },
  { from: 400, name: 'Growing on purpose', text: 'Marketing earned well over what it cost. A few leaks kept it from earning more.' },
  { from: 200, name: 'Paying its way', text: 'Marketing earned more than it cost. Some choices did the work, and others ate into it.' },
  { from: 0, name: 'Off the ground', text: 'Marketing came out ahead, with a lot of money still on the table. Look at the choices below, then try again.' },
];
const PIT = { from: 0, name: 'The money pit', text: 'This is what marketing feels like when the pieces don’t connect. Look at the choices below, then try again.' };
/** A year that marketing left poorer is the money pit, whatever else went well. A year it left richer never is. */
export const rankFor = (score: number, gain: number) => gain < 0 ? PIT : RANKS.find(rank => score >= rank.from)!;

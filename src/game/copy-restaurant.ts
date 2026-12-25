import type { Copy } from './copy';

export const RESTAURANT_COPY: Copy = {
  levels: {
    easy: { name: 'Good footing', text: '$8,000 a season, a decent reputation and weekends that nearly fill themselves.' },
    normal: { name: 'Getting by', text: '$6,500 a season. One person in three gives up before they reach you.' },
    hard: { name: 'Uphill', text: '$5,000 a season, a menu nobody can read on a phone and a so-so rating.' },
  },
  focus: {
    neighbors: { name: 'Weeknight regulars', text: 'People who live nearby, about $54 a table. They come back if they like you.' },
    nights: { name: 'Big nights out', text: 'Dates and birthdays, about $88 a table. They check your reviews, and they all want Saturday.' },
    parties: { name: 'Parties and groups', text: 'Few bookings at about $460 each. People search for these, so ads can pay.' },
  },
  moves: {
    phones: { name: 'Online booking', text: 'People book a table or order pickup from their phone, any time, for this season.', sizes: ['No', 'Yes'], tip: 'When Saturday is full, it shows them Wednesday.', without: 'online booking' },
    special: { name: 'Weeknight special', text: 'A set dinner at a good price, Sunday to Thursday only.', sizes: ['No', 'Yes'], tip: 'It fills tables that would have sat empty.', without: 'the weeknight special' },
    crew: { name: 'Extra weekend staff', text: 'More hands on Friday and Saturday, about 290 more tables this season.', sizes: ['No', 'Yes'], tip: 'Only pays when you’re turning people away.', without: 'the extra weekend staff' },
    patio: { name: 'Open a patio', text: 'Tables outside from spring to fall, where everyone walking by can see them.', sizes: ['No', 'Yes'], tip: 'You pay once. It does nothing in January.', without: 'the patio', once: 'Built. It’s busy from spring to fall.' },
    search: { name: 'Search ads', text: 'Show up when someone nearby looks for a place to eat.', sizes: ['None', 'Small', 'Medium', 'Large'], tip: 'One dinner rarely covers the ad. A party can, and so can someone who comes back.', without: 'search ads' },
    social: { name: 'Food photos and ads', text: 'Tonight’s plates, shown to people who live close by.', sizes: ['None', 'Small', 'Medium'], tip: 'A few come this week. More think of you next time they’re hungry.', without: 'food photos and ads' },
    reminders: { name: 'Write to your regulars', text: 'A birthday treat and a note about what’s new, by email and text.', sizes: ['No', 'Yes'], tip: 'Your cheapest work. It weakens if you send it every season.', without: 'writing to your regulars' },
    mail: { name: 'Coupons in the mail', text: 'Money off dinner, mailed to the streets around you.', sizes: ['None', 'Some streets', 'More streets'], tip: 'It brings a crowd, and most of them wait for the next coupon.', without: 'coupons' },
    website: { name: 'Fix the website', text: 'A menu you can read on a phone, real photos, prices and hours.', sizes: ['No', 'Yes'], tip: 'You pay once and it helps every season after.', without: 'fixing the website', once: 'Done. It keeps working.' },
    reviews: { name: 'Ask for reviews', text: 'A small card with the check. Your rating climbs over the next seasons.', sizes: ['No', 'Yes'], tip: 'A better rating brings more people in and more of them back.', without: 'asking for reviews' },
    local: { name: 'Local search results', text: 'Keep your map listing, hours and photos right. Starts working next season.', sizes: ['No', 'Yes'], tip: 'Slow to start, then people find you when they’re already hungry.', without: 'local search work' },
    delivery: { name: 'Delivery apps', text: 'Orders come in from the couch. The app keeps a quarter of each one.', sizes: ['No', 'Yes'], tip: 'Sales go up a lot. Profit goes up a little.', without: 'the delivery apps' },
  },
  staff: {
    office: { name: 'Manager', text: 'Greets people, turns tables a little faster and keeps the room happy. Your rating holds up better.', without: 'a manager' },
    crews: { name: 'Cooks and servers', text: 'A cook and two servers, about 620 more tables a season. New people manage about half of that at first.', without: 'more cooks and servers' },
    marketer: { name: 'Marketing person', text: 'Gets more from the same ads, photos and coupons. Only pays if you give them something to work with.', without: 'a marketing person' },
  },
  events: {
    streetfair: { title: 'A street fair on your block', text: 'Three thousand people will walk past your door on Saturday.', choices: {
      booth: { name: 'Set up a booth', text: 'Small plates and a menu to take home. People learn your name.' },
      window: { name: 'Just open the doors', text: 'Some of them will come in.' } } },
    badreview: { title: 'A one-star review is going around', text: 'Someone waited an hour for cold pasta and wrote about it.', choices: {
      makeright: { name: 'Invite them back', text: 'Dinner is on you, and they write a better review.' },
      reply: { name: 'Reply politely', text: 'It softens the damage.' },
      ignore: { name: 'Leave it', text: 'Nothing to do today. People will keep reading it.' } } },
    backlog: { title: 'People who couldn’t get a table are talking', text: 'You turned a lot of them away last season.', choices: {
      callback: { name: 'Offer them a weeknight', text: 'A short note and a dessert on the house.' },
      moveon: { name: 'Move on', text: 'They’ll find somewhere else.' } } },
    neighbors: { title: 'The school asks for a fundraiser night', text: 'Every family in the neighborhood would hear about it.', choices: {
      groupday: { name: 'Host it on a Tuesday', text: 'You give the school a share. The room is full of new faces.' },
      thanks: { name: 'Put up their poster', text: 'A few families will notice.' } } },
    rival: { title: 'A chain is opening down the road', text: 'They’re giving away appetizers all month.', choices: {
      whyus: { name: 'Show what makes you different', text: 'Your cook, your recipes and your reviews, all over the neighborhood.' },
      match: { name: 'Give away appetizers too', text: 'Nothing up front, but every table costs you more to feed.' },
      ignore: { name: 'Ignore them', text: 'Some people will try them first.' } } },
    viral: { title: 'A video of your dumplings takes off', text: 'Half the city has seen it, and they’re hungry.', choices: {
      ready: { name: 'Get ready for them', text: 'Extra hands and extra dumplings, so the wait stays short.' },
      share: { name: 'Share it and hope', text: 'More people will come. Some will find a long line.' } } },
    cooler: { title: 'The walk-in cooler quits', text: 'There’s a week of food in it.', choices: {
      repair: { name: 'Fix it today', text: 'You save the food and the menu.' },
      limp: { name: 'Get by on ice', text: 'You throw food away all season, and people notice what’s missing.' } } },
    adprices: { title: 'Search ads just got more expensive', text: 'Another restaurant is bidding on the same words.', choices: {
      tune: { name: 'Clean up your ads', text: 'Drop the searches that never turn into dinner.' },
      pay: { name: 'Pay the higher price', text: 'Each person an ad brings costs about 30% more.' } } },
    snow: { title: 'A big snowstorm', text: 'The street is quiet and your regulars are stuck at home.', choices: {
      soup: { name: 'Walk soup to the neighbors', text: 'It costs a little. They’ll remember it all year.' },
      close: { name: 'Close for a few days', text: 'You lose those dinners.' } } },
    poached: { title: 'Another kitchen wants your best cook', text: 'They’re offering more money.', choices: {
      raise: { name: 'Pay a bonus', text: 'The cook stays, and the food tastes the way people like it.' },
      goodbye: { name: 'Wish them well', text: 'You serve fewer tables while you find someone new.' } } },
    lunches: { title: 'An office wants lunch every week', text: 'It’s steady work, and they want a discount.', choices: {
      yes: { name: 'Take it on', text: 'More repeat business this season, and a little less profit on each table.' },
      no: { name: 'Politely say no', text: 'The kitchen keeps its mind on dinner.' } } },
    critic: { title: 'The local paper is writing about you', text: 'They’re looking for places people love.', choices: {
      invite: { name: 'Cook them the whole menu', text: 'A long lunch with a photographer. A lot more people learn your name.' },
      quiet: { name: 'Treat them like anyone', text: 'A short mention near the back.' } } },
    eggs: { title: 'Food prices jump', text: 'Eggs, beef and oil all cost more this week.', choices: {
      menu: { name: 'Rework the menu', text: 'Swap a few dishes and print it again.' },
      absorb: { name: 'Pay it', text: 'Every table this season costs a bit more to feed.' } } },
  },
};

// Newest first. Each entry: version, title, list of changes.
export const VERSION = 'v40';
export const CHANGELOG = [
  { v: 'v40', title: 'Main menu and changelog', items: [
    'New main menu: Continue, New game with all options in one place, and this changelog.',
    'A Menu button in the top bar brings the menu back at any time and pauses the game.',
  ] },
  { v: 'v39', title: 'Forms of government', items: [
    'New government choice at the start of a game: Republic, Kingdom or Planned state.',
    'Kingdom: rule by decree, four noble houses with loyalty and power, revolts you can crush or buy off, heirs with traits, regencies, civil war without an heir, royal marriages that also improve relations abroad, and legitimacy as the way you can fall.',
    'Planned state: five-year plans with quotas for cement, steel, chemicals, textiles, chips and machinery, a black market driven by shortages, police and militia raids, and three party factions (hardliners, reformers, the army) that can remove you.',
    'The planned state starts with a steelworks, chemical plant and textile mills, and gets +8% tax, +8% factory output and +10% mine output.',
    'Republic, kingdom and planned state each get their own advisor alerts with one-tap fixes.',
    'Kingdom and planned state have no parliament and no elections; reforms, taxes and war are decreed.',
  ] },
  { v: 'v38', title: 'Elections switch', items: [
    'Choose at the start of a game whether elections are on. With elections off, approval is only a statistic: no votes, no revolution, no no-confidence motions.',
    'Impeachment, coups, default and defeat in war can still end an elections-off game.',
  ] },
  { v: 'v37', title: 'Smaller repay steps', items: [
    'Debt repayment buttons are now 5%, 20% and 100% of a month of revenue, plus a "Repay up to 90% of cash" button.',
  ] },
  { v: 'v36', title: 'Trillions', items: [
    'Money of a thousand billion or more now shows as T (for example $1.20T). People and large counts do too.',
  ] },
  { v: 'v35', title: 'Election countdown', items: [
    'The top bar shows months to the next election and what the polls give you.',
    'A final warning one month before the vote pauses the game so you can run a rally or handouts.',
    'Vote share no longer carries a hidden 1-point penalty: 50% approval now means about 50% of the vote.',
    'The defeat message explains that approval and votes are different things.',
  ] },
  { v: 'v34', title: 'New game button', items: [
    'A ↻ New button in the top bar resets the game (it asks before abandoning a running one).',
  ] },
  { v: 'v33', title: 'Map fix', items: [
    'The two northern islands were moved up and made smaller so they no longer touch the mainland coast.',
  ] },
  { v: 'v32', title: 'Supply chains', items: [
    'Seven new materials: timber and copper (mined from deposits), and steel, chemicals, textiles, microchips and machinery (made in plants).',
    'Seven new buildings: logging camp, copper mine, steelworks, chemical plant, textile mills, semiconductor fab and machine works. The fab needs the new Semiconductors tech.',
    'Plants run at the speed of their scarcest input, so one shortage cascades down the chain.',
    'Shortages slow construction, factories, car exports and farms (fertiliser), and textile shortages lower happiness.',
    'New Industry tab with each chain, plant status, value added, what depends on what, and a one-tap build button.',
    'All new materials can be imported and exported, and advisors suggest building a plant when you import a lot.',
  ] },
  { v: 'Earlier', title: 'Releases before the changelog', items: [
    'Map with neighbouring countries, provinces to conquer, war goals (limited, province, total), supply lines and occupation unrest.',
    'Parliament with a coalition, bills, lobbying and a cabinet; no-confidence votes, impeachment and coups.',
    'Sovereign debt with bonds, credit ratings from CCC to AAA, an auto-borrow option and IMF programmes.',
    'Space programme: satellites, a spaceport, the Moon and Mars.',
    'Legacy score and achievements, and a legacy line in the end-of-run summary.',
    'Hosting international events, trade deals and embargoes, and more AI countries.',
    'Oil usage, more trade items, cement and minerals, crown exchange rate, Gini and poverty, crime.',
    'City list in the Cities tab, grouped tabs, a full-screen tabs mode, and corner notifications with a close button.',
  ] },
];

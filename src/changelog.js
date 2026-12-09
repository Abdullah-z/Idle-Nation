// Newest first. Each entry: version, title, list of changes.
export const VERSION = 'v49';
export const CHANGELOG = [
  { v: 'v49', title: 'World map by default, cities on hexes', items: [
    'The main map is now the world map, centred on Aurelia and its neighbours. Click a country for its relations, diplomacy and a shortcut to the war planner.',
    'Zoom right into Aurelia (or click it, or press the city button) to open the detailed national map with roads, rail, cities and buildings. The globe button or zooming out takes you back to the world.',
    'New cities must be founded on a hexagon: the national map now has a hex lattice of 85 land hexes, one city per hex. While placing, free hexes glow green and foreign land red. Land is now a limited, countable resource.',
    'Hexes of the neighbours cannot be built on until you win them in war. Conquering them hex by hex is the next step.',
  ] },
  { v: 'v48', title: 'A living world and theatre wars', items: [
    'New World map: 25 countries on five continents and island groups, drawn as a hex atlas you can pan and zoom. Colour it by country, bloc or relations with Aurelia. Ten new nations, from the steppe power Varnak to the chip island Taikoo.',
    'The world now lives without you. Countries form and break blocs, fall out, go to war, take border regions, annex weaker neighbours and collapse in coups. Follow it in World news.',
    'Your government type shapes how the world sees you: a kingdom is warmer to monarchies, a planned state to one-party states and juntas, a republic to democracies. Join a bloc for free trade and allies, or stay unaligned.',
    'World events reach Aurelia: bloc embargoes, oil cuts from the Sun Council, chip shortages, food and fuel price jumps when producers fight or fall, and refugees when a neighbour collapses.',
    'War is rebuilt around three theatres: air, sea and land. Each has its own strength, orders (air superiority, strategic strikes, close support; sea control, blockade, convoy escort; offensive or defensive) and a reserves slider for the flexible part of your army.',
    'Control of the sky and sea shapes the ground war: up to +30% land strength from the air and +12% from the sea. Lose them and bombers hit your cities, and blockades choke supply and trade.',
    'Any country can now be a foe. Its bloc joins it; your allies and bloc join you. Distant foes must be beaten at sea first. Strikes and blockades build pressure that can end a limited war without a land victory.',
    'Overseas conquests flip regions on the world map to Aurelia and pay tribute every month.',
    'Advisors warn when the enemy owns the sky or sea, explain overseas wars, and pass on bloc invitations.',
    'Older saves are upgraded automatically. All numbers are first-guess tuning.',
  ] },
  { v: 'v47', title: 'Advisors help you host the Games', items: [
    'Once you win a bid, the tourism advisor lists every requirement you still lack (sports venues, metro, airport, expo centre, tourist beds) with a one-tap build button in the best city.',
    'Alerts start the moment preparation begins, turn critical in the last 14 months, and switch to a reassurance note once the missing building is already under construction.',
  ] },
  { v: 'v46', title: 'Whole units after war', items: [
    'War losses now remove whole units and equipment instead of fractions. Older saves are rounded to whole numbers on load.',
  ] },
  { v: 'v45', title: 'Bulk import slider', items: [
    'Each Arsenal item has a quantity slider, so you can import or sell many at once. The Import button shows the total price; buying stops if cash, crews or requirements run out.',
  ] },
  { v: 'v44', title: 'Clearer military personnel', items: [
    'The older military units are now named as personnel: Army infantry, Army armoured corps, Navy personnel and Air force personnel. The card is titled "Armed forces: personnel" and explains that their tanks, ships and aircraft come from the Arsenal.',
  ] },
  { v: 'v43', title: 'Arsenal and arms industry', items: [
    'New Arsenal card in the Military tab with eight kinds of equipment: main battle tanks, air-defence batteries, fighter jets, combat drones, destroyers, submarines, aircraft carriers and missiles. Each adds defense power, needs crews, and costs upkeep.',
    'Import equipment at a 60% premium (120% in wartime), or sell surplus abroad for cash.',
    'Home production: new armoured vehicle plant, aircraft plant and missile works, plus shipyards for ships. Switch lines on, set a stock target, and build at about 55% of the import price.',
    'Production eats steel, machinery, chips, copper and chemicals from your supply chains, so a steel shortage slows your tanks and warships.',
    'Equipment is lost in war, with drones and missiles used up fastest.',
    'New technologies: Rocketry, Carrier Aviation and Stealth Aircraft (Drone Warfare already existed and now unlocks drones).',
    'The defense advisor suggests importing the best-value equipment when a rival outguns you.',
  ] },
  { v: 'v42', title: 'Public transport, policies and a big tech tree', items: [
    'Intercity public transport: tram and light rail, intercity coach terminals and a high-speed rail hub. Together with metro, bus rapid transit and railways they cut car use, so the country burns and imports less oil.',
    'Every railway into a city now counts as public transport, and a high-speed rail hub doubles that.',
    '11 new policies: fuel tax, public transport subsidy, electric car subsidy, carbon tax, R&D tax credit, apprenticeships, universal healthcare, anti-trust law, special economic zones, conscription and community policing.',
    '39 new technologies, 59 in total, grouped into five branches (Energy, Transport, Industry, Society, State and science). Highlights: electric vehicles, hybrid engines, biofuels, hydrogen, carbon capture, automated mining, additive manufacturing, crop genetics, telemedicine, genomics, drones and missile defence.',
    'The Research tab now filters by branch and can hide researched technologies.',
    'Advisors suggest airports properly: any big or tourist city without one, not just the first. They also suggest public transport when oil imports are costly.',
    'When many warnings are showing, each advisor still gets its first two minor notes instead of the list being cut off.',
  ] },
  { v: 'v41', title: 'New navigation', items: [
    'Two-tier navigation: five main groups, with icon sub-tabs and status badges underneath. Each group remembers the tab you last used.',
    'Full-screen mode now has a left navigation rail showing every group and screen at once.',
    'Breadcrumb bar with a Back button, so you can return to where you came from after jumping from the map, the top bar or an advisor.',
    'Quick Jump command palette (Ctrl+K, / or the Jump button) to search every screen and topic such as tax, bonds, war, mars or heir.',
    'Speed keys: 0 pauses, 1 to 5 set 1x to 48x.',
    'Top bar figures are clickable and open the matching screen; advisor alerts have Open buttons, and the Industry tab links to Trade, Projects and Research.',
    'Game-over and help text now match your government: reign and monarch, rule and premier, or presidency and president.',
  ] },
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

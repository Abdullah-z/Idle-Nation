// All game content lives here as data. Add a building, tech or city archetype = add one entry.

export const CONST = {
  version: 6,
  upkeep: 0.006, // monthly maintenance as a share of a building's cost
  startTreasury: 900, // $M
  workerOutput: 720, // $ per employed worker per month
  foodPerCap: 1,
  energyPerCap: 0.25,
  linkBase: 3500000,
  gridBase: 1600000,
  energyImportBase: 300000,
  energyImportPrice: 7,
  foodImportPrice: 12,
  foodExportPrice: 7,
  goodsPrice: 45,
  oilPerCap: 0.00005,
  oilPerFactory: 18,
  cementPerCap: 0.000008,
  vehShare: 0.004,
  vehExport: 16,
  airportBase: 5,
  airportPerRoute: 2.5,
  techparkIncome: 4.5,
  eventChance: 0.05,
  cityFoundCost: 250,
  costScale: 1.5,
  cityFoundMonths: 24,
  week: 0.25, // one simulation step = one week = 1/4 month
  OFFLINE_SEC_PER_MONTH: 8,
  OFFLINE_CAP_MONTHS: 36,
};

export const ARCH = {
  capital: { name: 'Capital', icon: '🏛️', color: '#e8c15a', prod: 1.25, foodSelf: 0.2, jobBase: 0.78, blurb: 'Admin hub: stable, expensive, well educated.' },
  port: { name: 'Port city', icon: '⚓', color: '#4fb3e8', prod: 1.05, foodSelf: 0.15, jobBase: 0.76, blurb: 'Gateway for imports and exports.' },
  industrial: { name: 'Manufacturing hub', icon: '🏭', color: '#e8805a', prod: 1.0, foodSelf: 0.2, jobBase: 0.72, blurb: 'Goods and jobs, but energy-hungry and polluting.' },
  tech: { name: 'IT hub', icon: '💻', color: '#a78bfa', prod: 1.7, foodSelf: 0.1, jobBase: 0.74, blurb: 'High productivity and research, needs skills and power.' },
  agri: { name: 'Agricultural belt', icon: '🌾', color: '#7bc96f', prod: 0.7, foodSelf: 3.4, jobBase: 0.84, blurb: 'Feeds the nation. Weather-sensitive.' },
  resort: { name: 'Beach resort', icon: '🏖️', color: '#ffb86b', prod: 0.8, foodSelf: 0.15, jobBase: 0.8, tour: 3, blurb: 'Sun, sand and visitors. Needs a coast, hotels and an airport.' },
  alpine: { name: 'Mountain resort', icon: '🏔️', color: '#9fd3ff', prod: 0.75, foodSelf: 0.2, jobBase: 0.8, tour: 2.6, blurb: 'Skiing, hiking and spas. Needs mountains nearby.' },
  energy: { name: 'Energy & mining', icon: '⛏️', color: '#c9a27b', prod: 0.95, foodSelf: 0.3, jobBase: 0.76, blurb: 'Power surplus for the grid.' },
};

// jobs = permanent jobs created, others = effects per building
export const BUILDINGS = {
  farm: { name: 'Farm cooperative', cost: 40, months: 6, jobs: 8000, food: 300000, desc: '+300k food/mo' },
  factory: { name: 'Factory complex', cost: 150, months: 12, jobs: 25000, goods: 100000, desc: '+100k goods/mo, uses 60 MW, pollutes' },
  coal: { name: 'Coal power plant', cost: 120, months: 12, jobs: 3000, power: 350000, burn: { coal: 40 }, desc: '+350 MW, burns 40 kt coal/mo, heavy pollution' },
  solar: { name: 'Solar farm', cost: 90, months: 9, jobs: 1200, power: 150000, variable: true, desc: '+150 MW × local sunshine. Clean, but only while the sun shines.' },
  wind: { name: 'Wind farm', cost: 100, months: 8, jobs: 900, power: 200000, variable: true, tech: 'wind', desc: '+200 MW × local wind quality. Clean but intermittent.' },
  offshorewind: { name: 'Offshore wind farm', cost: 260, months: 20, jobs: 1500, power: 450000, variable: true, tech: 'offshore', coastal: true, desc: '+450 MW × local wind. Coastal cities only.' },
  hydro: { name: 'Hydroelectric dam', cost: 280, months: 30, jobs: 2500, power: 500000, tech: 'hydro', site: 'hydro', max: 1, desc: '+500 MW × river potential. Steady and clean, dries up in dry spells. One per city.' },
  geothermal: { name: 'Geothermal plant', cost: 210, months: 18, jobs: 1200, power: 250000, tech: 'geothermal', site: 'geo', max: 2, desc: '+250 MW steady clean power. Needs volcanic ground.' },
  fusion: { name: 'Fusion reactor', cost: 1100, months: 60, jobs: 6000, power: 1800000, tech: 'fusion', max: 1, desc: '+1.8 GW of fuel-free, near-zero-emission power. One per city.' },
  nuclear: { name: 'Nuclear plant', cost: 420, months: 36, jobs: 4000, power: 900000, burn: { uranium: 1.5 }, tech: 'nuclear', desc: '+900 MW, burns 1.5 t uranium/mo, nearly clean' },
  gasplant: { name: 'Gas power plant', cost: 100, months: 10, jobs: 2000, power: 400000, burn: { gas: 30 }, desc: '+400 MW, burns 30 mcm gas/mo, fairly clean' },
  coalmine: { name: 'Coal mine', cost: 60, months: 8, jobs: 4000, mine: 'coal', yield: 50, desc: 'Digs 50 kt coal/mo from a coal deposit. Uses 20 MW.' },
  oilwell: { name: 'Oil wells', cost: 90, months: 10, jobs: 1500, mine: 'oil', yield: 150, desc: 'Pumps 150 kbbl oil/mo from an oil deposit. Uses 20 MW.' },
  quarry: { name: 'Limestone quarry & cement works', cost: 55, months: 7, jobs: 2200, mine: 'cement', yield: 70, desc: 'Makes 70 kt cement/mo. Construction needs cement: without it building slows.' },
  mineralmine: { name: 'Rare-mineral mine', cost: 130, months: 12, jobs: 2600, mine: 'minerals', yield: 14, desc: 'Digs 14 kt lithium, copper and rare earths/mo. Tech industry needs them; exports earn a lot.' },
  logging: { name: 'Logging camp & sawmill', cost: 45, months: 6, jobs: 1800, mine: 'timber', yield: 60, poll: 0.5, use: 8000, desc: 'Fells 60 kt timber/mo from forest stands. Building, textiles and furniture need it.' },
  coppermine: { name: 'Copper mine', cost: 85, months: 10, jobs: 2200, mine: 'copper', yield: 16, poll: 1.5, use: 20000, desc: 'Digs 16 kt copper/mo. Wires, chips and machines need it.' },
  steelworks: { name: 'Steelworks', cost: 170, months: 14, jobs: 7000, make: 'steel', yield: 30, poll: 4, use: 70000, desc: 'Smelts iron ore and coal into 30 kt steel/mo. Construction, cars, machines and ships need steel.' },
  chemplant: { name: 'Chemical plant', cost: 150, months: 12, jobs: 4500, make: 'chemicals', yield: 18, poll: 3, use: 50000, desc: 'Refines oil, gas and minerals into 18 kt chemicals/mo: fertiliser, plastics, dyes, chip chemicals.' },
  textilemill: { name: 'Textile mills', cost: 70, months: 8, jobs: 9000, make: 'textiles', yield: 4, poll: 1, use: 12000, desc: 'Weaves timber fibre and dyes into 4 kt textiles/mo. Clothing keeps people content; labour-heavy.' },
  chipfab: { name: 'Semiconductor fab', cost: 380, months: 20, jobs: 5000, make: 'chips', yield: 2.5, poll: 1, use: 150000, tech: 'semiconductors', desc: 'Fabricates 2.5 million chips/mo from minerals, chemicals and copper. Tech, cars and machines need them.' },
  machineworks: { name: 'Machine works', cost: 160, months: 14, jobs: 5500, make: 'machinery', yield: 7, poll: 2, use: 45000, era: 1, desc: 'Builds 7 kt machinery/mo from steel, copper and chips. Factories, mines and farms run on machines.' },
  carplant: { name: 'Car factory', cost: 190, months: 14, jobs: 6000, cat: 'economy', desc: 'Builds vehicles: cuts car imports and exports the rest. Uses ore and oil. Needs a developed economy.', era: 1, minPop: 800000 },
  oremine: { name: 'Iron ore mine', cost: 70, months: 9, jobs: 3000, mine: 'ore', yield: 45, desc: 'Digs 45 kt iron ore/mo. Factories need ore; the rest is exported. Uses 20 MW.' },
  gaswell: { name: 'Gas wells', cost: 80, months: 9, jobs: 1200, mine: 'gas', yield: 40, desc: 'Produces 40 mcm gas/mo from a gas deposit. Uses 20 MW.' },
  uraniummine: { name: 'Uranium mine', cost: 100, months: 12, jobs: 800, mine: 'uranium', yield: 4, tech: 'nuclear', desc: 'Mines 4 t uranium/mo. Needs Nuclear Power. Uses 20 MW.' },
  housing: { name: 'Housing district', cost: 60, months: 8, jobs: 6000, housing: 60000, desc: 'Homes for 60k people' },
  school: { name: 'School network', cost: 30, months: 6, jobs: 5000, desc: 'Raises education (1 per ~400k people)' },
  hospital: { name: 'Hospital', cost: 70, months: 10, jobs: 8000, desc: 'Raises health (1 per ~700k people)' },
  university: { name: 'University', cost: 110, months: 18, jobs: 6000, desc: 'Skills + research points' },
  techpark: { name: 'Technology park', cost: 130, months: 14, jobs: 12000, desc: 'Service exports + research, uses 30 MW', only: ['tech', 'capital'] },
  port: { name: 'Port terminal', cost: 140, months: 14, jobs: 7000, desc: '+250k trade capacity', only: ['port'] },
  airport: { name: 'International airport', cost: 220, months: 24, jobs: 15000, max: 1, minPop: 300000, desc: 'Business and tourism income, +4% city output, attracts migrants. Join airports with air routes for more traffic. Uses 40 MW.' },
  barracks: { name: 'Military base', cost: 60, months: 8, jobs: 4000, desc: '+6 defense power' },

  // ---- social
  clinic: { name: 'Community clinics', cost: 25, months: 5, jobs: 3000, max: 3, eff: { healthCov: 0.08 }, desc: 'Primary care: +8% health coverage.' },
  college: { name: 'Vocational college', cost: 45, months: 8, jobs: 3500, max: 3, eff: { eduCov: 0.08, outCity: 0.008 }, desc: '+8% school coverage and city output +0.8%.' },
  library: { name: 'Library & arts centre', cost: 30, months: 6, jobs: 1500, max: 2, eff: { happyCity: 1.5 }, tour: { appeal: 0.15, cap: 0 }, desc: 'Happiness +1.5 here. A little culture draws visitors.' },
  park: { name: 'City park & green belt', cost: 25, months: 5, jobs: 800, max: 3, eff: { happyCity: 2, pollCity: -0.06 }, tour: { appeal: 0.1, cap: 0 }, desc: 'Happiness +2 and pollution −6% here.' },
  sports: { name: 'Sports complex', cost: 70, months: 10, jobs: 2500, max: 2, minPop: 300000, eff: { happyCity: 2.5 }, tour: { appeal: 0.3, cap: 3000 }, desc: 'Happiness +2.5 here. Hosts local events.' },
  police: { name: 'Police & courts', cost: 60, months: 8, jobs: 5000, max: 2, eff: { happyCity: 2, corrupt: -0.01, crime: 0.06 }, desc: 'Order and justice: happiness +2 here, corruption −1 point, crime −6 points here.' },
  fire: { name: 'Emergency services', cost: 40, months: 6, jobs: 3000, max: 2, eff: { happyCity: 1 }, desc: 'Fire, rescue and ambulance. Cuts losses from accidents.' },
  tower: { name: 'Apartment towers', cost: 130, months: 12, jobs: 7000, housing: 120000, minPop: 800000, max: 3, desc: 'Homes for 120k people in a dense city.' },
  // ---- economy
  mall: { name: 'Shopping & retail centre', cost: 80, months: 10, jobs: 9000, max: 2, minPop: 300000, eff: { outCity: 0.02, svc: 3 }, tour: { appeal: 0.25, cap: 0 }, desc: 'City output +2%, +$3M/mo services.' },
  indpark: { name: 'Industrial park', cost: 120, months: 12, jobs: 14000, goods: 60000, max: 2, only: ['industrial', 'port'], eff: { outCity: 0.02 }, desc: '+60k goods/mo and city output +2%.' },
  logistics: { name: 'Logistics hub', cost: 90, months: 10, jobs: 6000, max: 2, eff: { outCity: 0.02, exportPct: 0.01 }, desc: 'Warehousing and trucking: city output +2%, exports +1%.' },
  bankhq: { name: 'Banking centre', cost: 100, months: 12, jobs: 6000, max: 1, only: ['capital', 'tech', 'port'], eff: { bank: 3, svc: 4 }, desc: 'Bank health +3 and +$4M/mo.' },
  datacenter: { name: 'Data centre', cost: 140, months: 12, jobs: 2000, max: 2, tech: 'digital', eff: { svc: 7, rp: 1 }, desc: 'Cloud services: +$7M/mo and +1 research. Uses 80 MW.' },
  lab: { name: 'Research laboratory', cost: 100, months: 12, jobs: 3000, max: 2, eff: { rp: 4 }, desc: '+4 research points a month.' },
  foodplant: { name: 'Food processing plant', cost: 70, months: 8, jobs: 6000, food: 120000, max: 2, desc: '+120k food/mo from less waste.' },
  coldstore: { name: 'Cold storage & silos', cost: 50, months: 6, jobs: 1500, food: 100000, max: 2, desc: '+100k food/mo by cutting spoilage.' },
  fishing: { name: 'Fishing harbour', cost: 60, months: 7, jobs: 5000, food: 150000, max: 2, coastal: true, desc: '+150k food/mo. Coastal only.' },
  greenhouse: { name: 'Greenhouse complex', cost: 90, months: 9, jobs: 3000, food: 200000, max: 2, desc: '+200k food/mo all year round.' },
  shipyard: { name: 'Shipyard', cost: 200, months: 16, jobs: 12000, goods: 40000, max: 1, only: ['port'], eff: { exportPct: 0.02 }, desc: '+40k goods/mo, exports +2%.' },
  recycling: { name: 'Recycling & water treatment', cost: 70, months: 8, jobs: 2500, max: 2, eff: { pollCity: -0.15, happyCity: 1 }, desc: 'Pollution −15% and happiness +1 here.' },
  substation: { name: 'Smart substations', cost: 80, months: 8, jobs: 1000, max: 2, tech: 'digital', eff: { energySave: 0.06 }, desc: 'Cuts this city\u2019s power demand by 6%.' },
  metro: { name: 'Metro system', cost: 260, months: 24, jobs: 5000, max: 1, minPop: 1200000, eff: { outCity: 0.03, happyCity: 2, pollCity: -0.05 }, tour: { appeal: 0.2, cap: 0 }, desc: 'City output +3%, happiness +2, pollution −5%.' },
  brt: { name: 'Bus rapid transit', cost: 60, months: 9, jobs: 2500, max: 1, minPop: 400000, eff: { outCity: 0.01, happyCity: 1, pollCity: -0.03 }, desc: 'Cheap, fast city transport.' },
  tram: { name: 'Tram and light rail', cost: 90, months: 10, jobs: 3000, max: 1, minPop: 250000, tech: 'transit', eff: { happyCity: 1, pollCity: -0.04 }, desc: 'Cuts car use here by 7%, so less oil. Happiness +1, pollution −4%.' },
  coach: { name: 'Intercity coach terminal', cost: 35, months: 6, jobs: 1500, max: 1, minPop: 150000, tech: 'transit', eff: { pollCity: -0.02 }, desc: 'Cheap express coaches to other cities. Cuts car use here by 5%.' },
  hsrhub: { name: 'High-speed rail hub', cost: 320, months: 26, jobs: 6000, max: 1, minPop: 800000, tech: 'maglev', eff: { outCity: 0.015, happyCity: 1, pollCity: -0.05 }, tour: { appeal: 0.25, cap: 0 }, desc: 'Fast intercity trains. Cuts car use here by 10% and every railway out of this city counts double.' },
  tankworks: { name: 'Armoured vehicle plant', cost: 180, months: 14, jobs: 5000, poll: 2, use: 40000, desc: 'Builds 2.5 tanks and 1 air-defence battery a month from steel and machinery. Cheaper than importing. Switch lines on in the Military tab.' },
  aircraftplant: { name: 'Aircraft plant', cost: 420, months: 22, jobs: 7000, poll: 1, use: 90000, tech: 'aviation', desc: 'Builds a fighter jet and 4 drones a month from steel, chips and machinery. Switch lines on in the Military tab.' },
  missileworks: { name: 'Missile works', cost: 300, months: 18, jobs: 4000, poll: 2, use: 60000, tech: 'rockets', desc: 'Builds 6 missiles a month from chemicals and steel. Switch the line on in the Military tab.' },
  // ---- tourism
  hotel: { name: 'Hotel district', cost: 70, months: 8, jobs: 6000, max: 4, tour: { appeal: 0.3, cap: 30000 }, desc: 'Beds for 30k visitors a month.' },
  beachresort: { name: 'Beach resort complex', cost: 160, months: 14, jobs: 9000, max: 3, coastal: true, tour: { appeal: 1.2, cap: 45000 }, desc: 'Beds for 45k visitors and a big draw. Coastal only.' },
  skiresort: { name: 'Ski resort', cost: 180, months: 16, jobs: 7000, max: 3, site: 'mountain', tour: { appeal: 1.2, cap: 35000 }, desc: 'Lifts and lodges for 35k visitors. Needs mountains.' },
  themepark: { name: 'Theme park', cost: 200, months: 16, jobs: 8000, max: 2, minPop: 600000, tour: { appeal: 1.0, cap: 40000 }, desc: 'Rides and shows: a family draw with room for 40k.' },
  marina: { name: 'Marina & cruise terminal', cost: 120, months: 12, jobs: 4000, max: 2, coastal: true, tour: { appeal: 0.6, cap: 30000 }, desc: 'Cruise ships and yachts. Coastal only.' },
  museum: { name: 'Museum & heritage quarter', cost: 90, months: 12, jobs: 3000, max: 2, eff: { happyCity: 1 }, tour: { appeal: 0.6, cap: 5000 }, desc: 'Culture lovers come. Happiness +1.' },
  natpark: { name: 'National park & lodges', cost: 70, months: 10, jobs: 2500, max: 2, site: 'wild', eff: { pollCity: -0.08 }, tour: { appeal: 0.7, cap: 15000 }, desc: 'Hiking and wildlife. Needs forest or mountains nearby.' },

  // ---- mega-projects: big, slow, costly, and they cost money to keep running (upkeep = 0.6%/mo of cost)
  stadium: { name: 'National stadium', mega: true, cost: 320, months: 18, jobs: 9000, minPop: 600000, max: 1, eff: { tourism: 5, happyCity: 4 }, desc: 'Sport and concerts. +$5M/mo tourism, +4 happiness here. Needed to host the Games.' },
  convention: { name: 'Expo & convention centre', mega: true, cost: 380, months: 20, jobs: 8000, minPop: 800000, max: 1, needs: ['airport'], eff: { tourism: 9, exportPct: 0.01 }, desc: 'Trade fairs bring visitors and deals: +$9M/mo, exports +1%. Needs an airport in the city.' },
  monument: { name: 'National monument & museum', mega: true, cost: 260, months: 16, jobs: 4000, minPop: 500000, unique: true, only: ['capital'], eff: { tourism: 5, happyNat: 1.5 }, desc: 'A landmark for the capital. +$5M/mo tourism, +1.5 happiness nationwide.' },
  fintower: { name: 'Financial district', mega: true, cost: 720, months: 28, jobs: 20000, minPop: 1200000, unique: true, only: ['capital', 'port', 'tech'], eff: { bank: 10, stockPE: 0.12, svc: 18 }, desc: 'Exchange and trading floors: bank health +10, stronger stock market, +$18M/mo services.' },
  highspeed: { name: 'High-speed rail backbone', mega: true, cost: 900, months: 36, jobs: 14000, minPop: 1500000, unique: true, tech: 'maglev', eff: { link: 0.25, outNat: 0.01 }, desc: 'All transport links +25% capacity, national output +1%.' },
  anticorr: { name: 'Anti-corruption agency', mega: true, cost: 420, months: 24, jobs: 3000, unique: true, only: ['capital'], eff: { corrupt: -0.07 }, desc: 'Independent prosecutors. Corruption down 7 points.' },
  megahousing: { name: 'Public housing programme', mega: true, cost: 600, months: 24, jobs: 20000, housing: 250000, minPop: 800000, max: 2, desc: 'Homes for 250k people. Eases homelessness in a growing city.' },
  medcenter: { name: 'National medical centre', mega: true, cost: 520, months: 26, jobs: 14000, minPop: 1000000, unique: true, eff: { healthT: 0.05, rp: 3 }, desc: 'Teaching hospital and research institute. Health +0.05 nationwide, +3 research/mo.' },
  freezone: { name: 'Free trade zone', mega: true, cost: 640, months: 22, jobs: 30000, only: ['port'], unique: true, eff: { exportPct: 0.08 }, desc: 'Tax-free warehousing and assembly. Goods exports +8%.' },
  airbase: { name: 'Air force base', mega: true, cost: 240, months: 14, jobs: 5000, eff: { defense: 12 }, desc: '+12 defense power.' },
  shield: { name: 'Missile defence shield', mega: true, cost: 1300, months: 40, jobs: 9000, unique: true, tech: 'automation', eff: { defense: 30 }, desc: '+30 defense power. Very expensive to keep running.' },
  supercomp: { name: 'AI & supercomputing institute', mega: true, cost: 850, months: 30, jobs: 12000, unique: true, tech: 'ai', only: ['tech', 'capital'], eff: { rp: 10, outNat: 0.015 }, desc: '+10 research/mo and national output +1.5%.' },
  spaceport: { name: 'Spaceport', mega: true, cost: 2400, months: 54, jobs: 16000, minPop: 800000, unique: true, tech: 'space', era: 2, eff: { rp: 22, svc: 40, happyNat: 2 }, desc: 'Launch services and national pride: +22 research/mo, +$40M/mo, +2 happiness.' },
};

const CAT = {
  social: ['housing', 'school', 'hospital', 'university', 'clinic', 'college', 'library', 'park', 'sports', 'police', 'fire', 'tower', 'barracks'],
  economy: ['farm', 'tankworks', 'aircraftplant', 'missileworks', 'factory', 'carplant', 'steelworks', 'chemplant', 'textilemill', 'chipfab', 'machineworks', 'techpark', 'mall', 'indpark', 'logistics', 'bankhq', 'datacenter', 'lab', 'foodplant', 'coldstore', 'fishing', 'greenhouse', 'shipyard', 'recycling'],
  transport: ['port', 'airport', 'metro', 'brt', 'tram', 'coach', 'hsrhub', 'substation'],
  tourism: ['hotel', 'beachresort', 'skiresort', 'themepark', 'marina', 'museum', 'natpark'],
};
for (const k in BUILDINGS) {
  const b = BUILDINGS[k];
  b.cat = b.mega ? 'mega' : Object.keys(CAT).find((c) => CAT[c].includes(k)) || 'energy';
}
export const BUILD_CATS = [['social', 'Social & public'], ['economy', 'Industry & economy'], ['transport', 'Transport & utilities'], ['tourism', 'Tourism'], ['energy', 'Energy & mining'], ['mega', 'Mega-projects']];

// Fuels. Prices are $M per unit. weight = port capacity used per unit shipped.
export const FUELS = {
  coal: { name: 'Coal', unit: 'kt', icon: '⚫', imp: 0.10, exp: 0.07, weight: 300, mineId: 'coalmine', color: '#9aa3ad' },
  oil: { name: 'Oil', unit: 'kbbl', icon: '🛢️', imp: 0.07, exp: 0.04, weight: 150, mineId: 'oilwell', color: '#c9955a' },
  gas: { name: 'Natural gas', unit: 'mcm', icon: '🔥', imp: 0.12, exp: 0.08, weight: 100, mineId: 'gaswell', color: '#6aa6e8' },
  cement: { name: 'Cement', unit: 'kt', icon: '🧱', imp: 0.05, exp: 0.032, weight: 500, mineId: 'quarry', color: '#b8b09a' },
  minerals: { name: 'Rare minerals', unit: 'kt', icon: '💎', imp: 0.3, exp: 0.22, weight: 150, mineId: 'mineralmine', color: '#7fd0d6' },
  ore: { name: 'Iron ore', unit: 'kt', icon: '⛏️', imp: 0.06, exp: 0.045, weight: 400, mineId: 'oremine', color: '#b5654a' },
  uranium: { name: 'Uranium', unit: 't', icon: '☢️', imp: 6, exp: 4, weight: 5000, mineId: 'uraniummine', color: '#9be37a' },
  timber: { name: 'Timber', unit: 'kt', icon: '🪵', imp: 0.07, exp: 0.05, weight: 350, mineId: 'logging', color: '#8f7a4e', group: 'material' },
  copper: { name: 'Copper', unit: 'kt', icon: '🟠', imp: 0.30, exp: 0.22, weight: 200, mineId: 'coppermine', color: '#d08a4f', group: 'material' },
  steel: { name: 'Steel', unit: 'kt', icon: '🔩', imp: 0.45, exp: 0.33, weight: 400, plantId: 'steelworks', make: { ore: 1.6, coal: 0.7 }, color: '#8fa3b8', group: 'industry' },
  chemicals: { name: 'Chemicals', unit: 'kt', icon: '🧪', imp: 0.35, exp: 0.25, weight: 250, plantId: 'chemplant', make: { oil: 0.5, gas: 0.3, minerals: 0.05 }, color: '#b58be0', group: 'industry' },
  textiles: { name: 'Textiles', unit: 'kt', icon: '🧵', imp: 1.0, exp: 0.7, weight: 120, plantId: 'textilemill', make: { chemicals: 0.2, timber: 0.3 }, color: '#e08bb5', group: 'industry' },
  chips: { name: 'Microchips', unit: 'M', icon: '🔲', imp: 2.4, exp: 1.8, weight: 20, plantId: 'chipfab', make: { minerals: 0.6, chemicals: 0.5, copper: 0.1 }, color: '#5fd0a0', group: 'industry' },
  machinery: { name: 'Machinery', unit: 'kt', icon: '⚙️', imp: 1.6, exp: 1.15, weight: 300, plantId: 'machineworks', make: { steel: 0.9, chips: 0.03, copper: 0.15 }, color: '#e0b05f', group: 'industry' },
};

for (const f in FUELS) FUELS[f].group ||= ['coal', 'oil', 'gas', 'uranium'].includes(f) ? 'energy' : 'material';

export const LINK_TYPES = {
  road: { name: 'Highway', cap: 1, build: [30, 0.9], up: 1, months: 14 },
  rail: { name: 'Railway', cap: 1.9, build: [60, 2.0], up: 2.2, months: 20 },
  air: { name: 'Air route', cap: 0, build: [40, 0.25], up: 0, months: 6 },
};

export const TECHS = {
  farming: { name: 'Precision Farming', cost: 45, desc: 'Farms and food output +25%', bonus: { farm: 0.25 } },
  solar: { name: 'Photovoltaic Efficiency', cost: 60, desc: 'Solar output +40%', bonus: { solar: 0.4 } },
  medicine: { name: 'Public Health Programs', cost: 70, desc: 'Health target +0.08', bonus: { healthT: 0.08 } },
  education: { name: 'Open Education', cost: 70, desc: 'Education target +0.08', bonus: { eduT: 0.08 } },
  logistics: { name: 'Logistics Networks', cost: 90, desc: 'All transport links +30% capacity', bonus: { link: 0.3 } },
  automation: { name: 'Industrial Automation', cost: 110, desc: 'Factory output +30%', bonus: { goods: 0.3 } },
  digital: { name: 'Digital Government', cost: 120, desc: 'Corruption -8 pts, +1 project slot', bonus: { corruption: -0.08, slots: 1 } },
  nuclear: { name: 'Nuclear Power', cost: 180, desc: 'Unlocks nuclear plants and uranium mines', bonus: {} },
  wind: { name: 'Wind Turbines', cost: 50, desc: 'Unlocks wind farms. Output depends on local wind.', bonus: {} },
  hydro: { name: 'Hydropower Engineering', cost: 80, desc: 'Unlocks dams in cities with a river site.', bonus: {} },
  geothermal: { name: 'Deep Geothermal Drilling', cost: 140, desc: 'Unlocks geothermal plants on volcanic ground.', bonus: {} },
  storage: { name: 'Grid-Scale Storage', cost: 130, req: ['solar'], desc: 'Batteries and pumped storage: solar and wind lose far less output.', bonus: { storage: 0.7 } },
  pv2: { name: 'Perovskite Solar Cells', cost: 150, req: ['solar'], desc: 'Solar output a further +60%.', bonus: { solar: 0.6 } },
  offshore: { name: 'Offshore Wind Platforms', cost: 160, req: ['wind'], desc: 'Unlocks offshore wind farms in coastal cities.', bonus: {} },
  smartgrid: { name: 'Smart Grid', cost: 170, req: ['digital'], desc: 'Transmission losses cut by 40%.', bonus: { lossCut: 0.4 } },
  fusion: { name: 'Fusion Power', cost: 450, req: ['nuclear', 'storage'], desc: 'Unlocks fusion reactors: 1.8 GW of fuel-free clean power.', bonus: {} },
  maglev: { name: 'Magnetic Levitation', cost: 200, req: ['logistics'], desc: 'All transport links +30% capacity. Unlocks high-speed rail.', bonus: { link: 0.3 } },
  robotics: { name: 'Industrial Robotics', cost: 230, req: ['automation'], desc: 'Factory output a further +40%.', bonus: { goods: 0.4 } },
  biotech: { name: 'Biotechnology', cost: 220, req: ['medicine'], desc: 'Health target +0.08.', bonus: { healthT: 0.08 } },
  ai: { name: 'Artificial Intelligence', cost: 300, req: ['digital', 'education'], desc: 'National output +2%. Unlocks the AI institute.', bonus: { outNat: 0.02 } },
  semiconductors: { name: 'Semiconductor Fabrication', cost: 220, req: ['digital'], desc: 'Unlocks the semiconductor fab: home-made microchips.', bonus: {} },
  rockets: { name: 'Rocketry', cost: 200, req: ['automation'], desc: 'Unlocks missile works and missiles.', bonus: {} },
  navalair: { name: 'Carrier Aviation', cost: 300, req: ['aviation', 'automation'], desc: 'Lets shipyards build aircraft carriers.', bonus: {} },
  stealth: { name: 'Stealth Aircraft', cost: 280, req: ['aviation', 'advmaterials'], desc: 'Defense power +8.', bonus: { defense: 8 } },
  space: { name: 'Orbital Launch Systems', cost: 380, req: ['automation', 'digital'], desc: 'Unlocks the Spaceport.', bonus: {} },
  // ---- transport and oil
  transit: { name: 'Urban Transit Engineering', cost: 90, req: ['logistics'], desc: 'Unlocks tram networks and intercity coach terminals. Oil use −3%.', bonus: { oilUse: 0.03 } },
  hybrid: { name: 'Hybrid Engines', cost: 80, req: ['logistics'], desc: 'Oil use −6%.', bonus: { oilUse: 0.06 } },
  biofuel: { name: 'Biofuels', cost: 100, req: ['farming'], desc: 'Oil use −7%, farm output +5%.', bonus: { oilUse: 0.07, farm: 0.05 } },
  ev: { name: 'Electric Vehicles', cost: 170, req: ['storage', 'hybrid'], desc: 'Oil use −15%. Cars charge on the grid instead.', bonus: { oilUse: 0.15 } },
  hydrogen: { name: 'Hydrogen Economy', cost: 240, req: ['storage', 'pv2'], desc: 'Oil use −8%, power output +4%.', bonus: { oilUse: 0.08, m_powerMult: 0.04 } },
  aviation: { name: 'Aviation Efficiency', cost: 110, req: ['logistics'], desc: 'Airport income +25%.', bonus: { air: 0.25 } },
  autofreight: { name: 'Autonomous Freight', cost: 260, req: ['ai', 'logistics'], desc: 'Transport links +25% capacity, oil use −5%.', bonus: { link: 0.25, oilUse: 0.05 } },
  // ---- energy and environment
  efficiency: { name: 'Energy Efficiency Standards', cost: 70, desc: 'Power demand −6%.', bonus: { energySave: 0.06 } },
  smartmeter: { name: 'LED and Smart Metering', cost: 90, req: ['digital'], desc: 'Power demand −5%.', bonus: { energySave: 0.05 } },
  scrubbers: { name: 'Clean Coal Scrubbers', cost: 80, desc: 'Pollution −10%.', bonus: { poll: -0.1 } },
  ccs: { name: 'Carbon Capture', cost: 200, req: ['scrubbers'], desc: 'Pollution a further −12%.', bonus: { poll: -0.12 } },
  hvdc: { name: 'HVDC Transmission', cost: 140, req: ['smartgrid'], desc: 'Transmission losses cut a further 25%.', bonus: { lossCut: 0.25 } },
  // ---- industry and trade
  deepdrill: { name: 'Deep Drilling', cost: 90, desc: 'Mines, wells and quarries produce +15%.', bonus: { m_mineMult: 0.15 } },
  automine: { name: 'Automated Mining', cost: 160, req: ['automation', 'deepdrill'], desc: 'Mining output a further +20%.', bonus: { m_mineMult: 0.2 } },
  circular: { name: 'Circular Economy', cost: 110, desc: 'Mining output +5%, pollution −6%.', bonus: { m_mineMult: 0.05, poll: -0.06 } },
  additive: { name: 'Additive Manufacturing', cost: 170, req: ['automation'], desc: 'Factory output +10%.', bonus: { m_goodsMult: 0.1 } },
  advmaterials: { name: 'Advanced Materials', cost: 200, req: ['robotics'], desc: 'Factory output +10%, exports +4%.', bonus: { m_goodsMult: 0.1, m_exportMult: 0.04 } },
  containers: { name: 'Containerisation', cost: 90, desc: 'Exports +6%, import prices −4%.', bonus: { m_exportMult: 0.06, m_importPriceMult: -0.04 } },
  tradelaw: { name: 'International Trade Law', cost: 80, desc: 'Import prices −5%.', bonus: { m_importPriceMult: -0.05 } },
  fintech: { name: 'Financial Technology', cost: 140, req: ['digital'], desc: 'Services output +6%.', bonus: { m_serviceMult: 0.06 } },
  hospitality: { name: 'Hospitality Standards', cost: 80, desc: 'Tourism income +10%.', bonus: { tour: 0.1 } },
  // ---- food, health, education
  irrigation: { name: 'Irrigation Networks', cost: 60, desc: 'Farm output +12%.', bonus: { farm: 0.12 } },
  cropgen: { name: 'Crop Genetics', cost: 150, req: ['farming', 'biotech'], desc: 'Farm output +25%.', bonus: { farm: 0.25 } },
  coldchain: { name: 'Cold Chain Logistics', cost: 90, req: ['logistics'], desc: 'Food output +6% as less spoils.', bonus: { m_foodMult: 0.06 } },
  sanitation: { name: 'Clean Water and Sanitation', cost: 60, desc: 'Health target +0.05, deaths −4%.', bonus: { healthT: 0.05, m_deathMult: -0.04 } },
  telemed: { name: 'Telemedicine', cost: 130, req: ['digital', 'medicine'], desc: 'Health target +0.05.', bonus: { healthT: 0.05 } },
  genomics: { name: 'Genomic Medicine', cost: 260, req: ['biotech', 'ai'], desc: 'Health target +0.06, deaths −5%.', bonus: { healthT: 0.06, m_deathMult: -0.05 } },
  elearning: { name: 'E-Learning', cost: 100, req: ['digital'], desc: 'Education target +0.06.', bonus: { eduT: 0.06 } },
  stem: { name: 'STEM Academies', cost: 150, req: ['education'], desc: 'Education target +0.05, research +8%.', bonus: { eduT: 0.05, rpPct: 0.08 } },
  // ---- security and science
  forensics: { name: 'Forensic Science', cost: 100, req: ['digital'], desc: 'Crime −4 points.', bonus: { crime: 0.04 } },
  cyber: { name: 'Cybersecurity', cost: 150, req: ['digital'], desc: 'Crime −3 points, corruption −3 points.', bonus: { crime: 0.03, corruption: -0.03 } },
  doctrine: { name: 'Combined Arms Doctrine', cost: 120, desc: 'Defense power +8.', bonus: { defense: 8 } },
  drones: { name: 'Drone Warfare', cost: 200, req: ['ai'], desc: 'Defense power +14.', bonus: { defense: 14 } },
  missiledef: { name: 'Missile Defence', cost: 260, req: ['drones', 'space'], desc: 'Defense power +18.', bonus: { defense: 18 } },
  labnet: { name: 'Research Networks', cost: 100, desc: 'Research +10%.', bonus: { rpPct: 0.1 } },
  supercompute: { name: 'Supercomputing', cost: 280, req: ['ai', 'semiconductors'], desc: 'Research +12%, national output +1%.', bonus: { rpPct: 0.12, outNat: 0.01 } },
  quantum: { name: 'Quantum Computing', cost: 520, req: ['ai'], desc: 'Research +15% and national output +2%.', bonus: { rpPct: 0.15, outNat: 0.02 } },
};

export const TECH_BRANCHES = {
  energy: ['solar', 'wind', 'hydro', 'geothermal', 'storage', 'pv2', 'offshore', 'smartgrid', 'fusion', 'nuclear', 'efficiency', 'smartmeter', 'scrubbers', 'ccs', 'hvdc', 'hydrogen'],
  transport: ['logistics', 'maglev', 'transit', 'hybrid', 'biofuel', 'ev', 'aviation', 'autofreight', 'space'],
  industry: ['automation', 'robotics', 'semiconductors', 'deepdrill', 'automine', 'circular', 'additive', 'advmaterials', 'containers', 'tradelaw', 'fintech', 'hospitality'],
  society: ['farming', 'irrigation', 'cropgen', 'coldchain', 'medicine', 'sanitation', 'telemed', 'biotech', 'genomics', 'education', 'elearning', 'stem'],
  state: ['digital', 'forensics', 'cyber', 'doctrine', 'drones', 'rockets', 'navalair', 'stealth', 'missiledef', 'ai', 'labnet', 'supercompute', 'quantum'],
};
for (const b in TECH_BRANCHES) for (const id of TECH_BRANCHES[b]) if (TECHS[id]) TECHS[id].branch = b;
for (const id in TECHS) TECHS[id].branch ||= 'state';

export const MINISTRIES = {
  health: { name: 'Health', icon: '🩺', perCap: 6.2, bias: 'Always asks for more hospitals.', effect: 'Drives health and life expectancy.' },
  education: { name: 'Education', icon: '🎓', perCap: 6.2, bias: 'Wants schools before anything else.', effect: 'Drives literacy and productivity.' },
  defense: { name: 'Defense', icon: '🛡️', perCap: 5.0, bias: 'Never believes the army is big enough.', effect: 'Defense power vs foreign threat.' },
  transport: { name: 'Transport', icon: '🛤️', perCap: 4.0, bias: 'Thinks every road needs widening.', effect: 'Maintains link condition and capacity.' },
  utilities: { name: 'Utilities', icon: '⚡', perCap: 3.0, bias: 'Worries about the grid constantly.', effect: 'Grid condition and transmission losses.' },
  science: { name: 'Science', icon: '🔬', perCap: 1.2, bias: 'Will always say research is underfunded.', effect: 'Research points per month.' },
  interior: { name: 'Interior & police', icon: '🚔', perCap: 1.6, bias: 'Sees crime on every corner.', effect: 'Policing: lowers crime, which protects tax income, tourism and trust.' },
  welfare: { name: 'Welfare', icon: '🤝', perCap: 7.2, bias: 'Counts every unemployed family.', effect: 'Happiness and homelessness relief.' },
};
export const ADMIN_PERCAP = 4.5;

export const ERAS = [
  { name: 'Developing', req: null },
  { name: 'Emerging', req: { gdpPc: 4000, literacy: 0.72, lifeExp: 66, approval: 40 } },
  { name: 'Industrial', req: { gdpPc: 7000, literacy: 0.8, lifeExp: 71, approval: 45 } },
  { name: 'Advanced', req: { gdpPc: 14000, literacy: 0.88, lifeExp: 76, approval: 50 } },
  { name: 'Superpower', req: { gdpPc: 28000, literacy: 0.94, lifeExp: 80, approval: 55 } },
];

export { COUNTRY, MAP } from './geo.js';

export const START_CITIES = [
  { id: 'valmora', name: 'Valmora', arch: 'capital', site: { wind: 0.9, sun: 1.0, hydro: 0.6, geo: false }, x: 800, y: 480, pop: 2200000, edu: 0.55,
    buildings: { housing: 2, school: 4, hospital: 2, university: 1, techpark: 1, barracks: 2, coal: 1, solar: 1 } },
  { id: 'kestrel', name: 'Port Kestrel', arch: 'port', site: { wind: 1.3, sun: 1.05, hydro: 0, geo: false }, x: 960, y: 185, cell: 546, coastal: true, pop: 1600000, edu: 0.45,
    buildings: { port: 2, factory: 2, housing: 1, school: 3, hospital: 1, coal: 1, solar: 1, oilwell: 3 },
    deposits: { oil: { amt: 150000, known: true }, gas: { amt: 9000, known: false } } },
  { id: 'ironhaven', name: 'Ironhaven', arch: 'industrial', site: { wind: 0.9, sun: 0.9, hydro: 0.7, geo: false }, x: 580, y: 670, pop: 1900000, edu: 0.42,
    buildings: { factory: 6, coal: 2, coalmine: 2, school: 3, hospital: 2, barracks: 1 },
    deposits: { coal: { amt: 12000, known: true }, ore: { amt: 20000, known: true }, minerals: { amt: 6000, known: false }, copper: { amt: 5000, known: true } } },
  { id: 'neonvale', name: 'Neonvale', arch: 'tech', site: { wind: 1.1, sun: 1.1, hydro: 1.3, geo: true }, x: 1120, y: 330, pop: 900000, edu: 0.6,
    buildings: { techpark: 2, university: 1, solar: 1, school: 2, hospital: 1, housing: 1 },
    deposits: { oil: { amt: 30000, known: false } } },
  { id: 'greenfield', name: 'Greenfield', arch: 'agri', site: { wind: 1.0, sun: 1.15, hydro: 0.9, geo: false }, x: 380, y: 470, pop: 2400000, edu: 0.38,
    buildings: { farm: 5, school: 3, hospital: 1, housing: 1, solar: 2 },
    deposits: { gas: { amt: 10000, known: false }, timber: { amt: 20000, known: true } } },
  { id: 'blackrock', name: 'Blackrock', arch: 'energy', site: { wind: 0.8, sun: 1.2, hydro: 0, geo: true }, x: 1280, y: 640, pop: 1000000, edu: 0.4,
    buildings: { coal: 4, coalmine: 4, farm: 1, school: 1, hospital: 1, barracks: 1 },
    deposits: { coal: { amt: 45000, known: true }, uranium: { amt: 500, known: false } } },
];

export const START_LINKS = [
  ['valmora', 'ironhaven'], ['valmora', 'neonvale'], ['valmora', 'greenfield'], ['valmora', 'blackrock'],
  ['ironhaven', 'kestrel'], ['blackrock', 'kestrel'], ['ironhaven', 'greenfield'], ['neonvale', 'blackrock'],
];

export const CITY_NAMES = ['Aldermere', 'Brightwater', 'Cinderfall', 'Dunmarrow', 'Eastholm', 'Fairhaven', 'Glenhurst', 'Highmoor', 'Ivybridge', 'Juniper Ridge', 'Kingsgate', 'Larkspur'];

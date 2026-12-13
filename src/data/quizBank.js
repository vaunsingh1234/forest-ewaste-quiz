// =============================================================================
// E-WASTE: THE LAST DEVICE — themed quiz bank (5 zones + finale)
// Save as: src/data/quizBank.js
//
// STORY THREAD ("The Broken Chain"):
// Nova City is being poisoned and its data is leaking. Each zone hands the
// player one CLUE. In the finale the clues combine into the answer: there is no
// single villain — the chain between "discard" and "authorized recycling" is
// broken, and the gap is filled by unregistered buyers and informal burning.
//
// FACT SOURCES (checked):
//  - Global E-waste Monitor 2024 (ITU/UNITAR): 62 Mt generated in 2022, 22.3%
//    formally collected and recycled, rising ~5x faster than documented recycling.
//  - WHO e-waste fact sheet: lead, mercury, dioxins; open burning and acid baths
//    are unsound; children and pregnant women most vulnerable; up to 1,000 chemicals.
//  - India E-Waste (Management) Rules 2022: CPCB online portal, registration of
//    producers/refurbishers/recyclers, EPR certificates from registered recyclers.
//  - Right to Repair Portal India (Dept. of Consumer Affairs): repair info for
//    mobile & electronics, consumer durables, automobiles, farm equipment.
//
// QUESTION TYPES
//  mcq       options[{id,text}], answer:'b'
//  myth      statement, answer:'myth' | 'fact'
//  sort      bins[{id,label}], items[{id,label,bin}]
//  order     steps[] listed in the CORRECT order (UI must shuffle them)
//  match     pairs[{left,right}] (UI shuffles the right column)
//  scenario  situation, choices[{id,text,best,effects,feedback}]
//            effects = change to the 3 city meters: eco, recovery, risk
//            (risk NEGATIVE = good, it lowers City Risk)
//  multi     options[{id,text,good,feedback}], pick:N (choose exactly N)
//  hotspot   hazards[{id,title,why,saferWay}] (tap them in the scene image)
//  rapid     statements[{id,statement,answer:'myth'|'fact'}], seconds per card
// Shuffle options/steps/pairs at runtime so answer positions are not memorable.
// =============================================================================

export const QUIZ_SCORING = {
  base: { 1: 50, 2: 75, 3: 100 }, // by difficulty
  streakBonus: [0, 0, 10, 20, 30], // bonus after N correct in a row (cap at last)
  hintCost: 15, // points deducted if the player opens Pip's hint
  perfectZoneBonus: 100,
  stars: { three: 0.9, two: 0.65 }, // accuracy thresholds for zone stars
};

export const QUIZ_BANK = {
  // ---------------------------------------------------------------------------
  // ZONE 1 — TECH DISTRICT : "Device Detective"
  // ---------------------------------------------------------------------------
  'tech-district': {
    title: 'Device Detective',
    intro:
      'Abandoned devices are piled up across the Tech District. Inspect them, spot what is dangerous, and decide what happens next.',
    clue: {
      id: 'clue-1',
      title: 'Clue 1: Orphaned Devices',
      text: 'Dead batteries and devices sit in ordinary bins because the district has no clear e-waste drop-off.',
    },
    questions: [
      {
        id: 'tech-1',
        type: 'scenario',
        difficulty: 1,
        prompt: 'A swollen phone',
        situation:
          'On a workbench you find a smartphone whose back cover is bulging. The battery inside has swollen.',
        choices: [
          {
            id: 'a',
            text: 'Press it flat so it fits back in its box.',
            best: false,
            effects: { eco: -4, recovery: -4, risk: 10 },
            feedback:
              'Pressing or puncturing a swollen lithium-ion battery can start a fire.',
          },
          {
            id: 'b',
            text: 'Stop using it, keep it away from heat and flammable things, and hand it to an authorized e-waste collection point.',
            best: true,
            effects: { eco: 8, recovery: 8, risk: -8 },
            feedback:
              'Correct. A swollen battery is a fire risk, so keep it cool and isolated and let trained handlers take it.',
          },
          {
            id: 'c',
            text: 'Drop it into the regular dustbin.',
            best: false,
            effects: { eco: -8, recovery: -8, risk: 8 },
            feedback:
              'Batteries crushed in garbage trucks and landfills cause fires and leak toxic chemicals.',
          },
          {
            id: 'd',
            text: 'Poke a tiny hole to let the gas out.',
            best: false,
            effects: { eco: -6, recovery: -6, risk: 12 },
            feedback:
              'Puncturing a lithium-ion cell can cause flames and toxic fumes. Never do this.',
          },
        ],
        pip: 'Think about what could happen to a battery that is already damaged inside.',
        explanation:
          'Swollen lithium-ion batteries are damaged inside and can overheat. Do not press, puncture, or charge them. Keep them somewhere cool, away from flammable things, and take them to an authorized collection point.',
      },
      {
        id: 'tech-2',
        type: 'mcq',
        difficulty: 1,
        prompt: "Recyclers call old electronics an 'urban mine'. Why?",
        options: [
          { id: 'a', text: 'Because old devices are buried in deep underground storage in cities.' },
          {
            id: 'b',
            text: 'Their circuit boards hold gold, copper and silver that can be recovered.',
          },
          { id: 'c', text: 'Because only mining companies are legally allowed to recycle them.' },
          { id: 'd', text: 'Because phones are mostly made of coal and clay dug up by miners.' },
        ],
        answer: 'b',
        pip: 'Think about where the metals in a phone come from in the first place.',
        explanation:
          'Devices contain metals like gold, silver, copper and palladium. Recovering them from old electronics means less new mining, which saves energy, land and water.',
        fact: 'Metals embedded in the e-waste generated worldwide in 2022 were worth around USD 91 billion (Global E-waste Monitor 2024).',
      },
      {
        id: 'tech-3',
        type: 'myth',
        difficulty: 1,
        statement: 'If a device no longer switches on, it is harmless.',
        answer: 'myth',
        pip: 'Does a dead device lose the materials it was built from?',
        explanation:
          'A dead device still contains everything it was built with: batteries, lead solder, flame retardants and more. These can leak or catch fire if the device is crushed, burned or dumped.',
      },
      {
        id: 'tech-4',
        type: 'sort',
        difficulty: 2,
        prompt: 'Sort each item by its biggest concern.',
        bins: [
          { id: 'toxic', label: 'Handle with care: toxic or fire risk' },
          { id: 'metal', label: 'Recover: valuable metals' },
        ],
        items: [
          { id: 'i1', label: 'Lithium-ion battery', bin: 'toxic' },
          { id: 'i2', label: 'Old CRT monitor glass (contains lead)', bin: 'toxic' },
          { id: 'i3', label: 'Fluorescent tube (contains mercury)', bin: 'toxic' },
          { id: 'i4', label: 'Copper wiring', bin: 'metal' },
          { id: 'i5', label: 'Gold-plated circuit board connectors', bin: 'metal' },
          { id: 'i6', label: 'Aluminium heat sink', bin: 'metal' },
        ],
        pip: 'Ask yourself: is the main problem what is inside it, or what it is worth?',
        explanation:
          'Batteries, CRT glass and fluorescent tubes need special handling because of fire, lead and mercury. Copper, gold-plated contacts and aluminium are valuable and recoverable when they go to a proper recycler.',
      },
      {
        id: 'tech-5',
        type: 'match',
        difficulty: 2,
        prompt: 'Match each old device part to the hidden danger inside.',
        pairs: [
          { left: 'Lithium-ion battery', right: 'Fire risk and toxic electrolyte' },
          { left: 'Old CRT monitor', right: 'Lead in the glass' },
          { left: 'Fluorescent lamp', right: 'Mercury vapour' },
          { left: 'PVC-coated cables', right: 'Release dioxins when burned' },
          { left: 'Plastic casings and circuit boards', right: 'Flame retardants that release toxins when burned' },
        ],
        pip: 'Each danger is hiding in a different material. Start with the one you are surest about.',
        explanation:
          'Different parts hide different hazards. WHO names lead, mercury and dioxins among the main e-waste hazards, and burning plastics releases many toxic chemicals.',
      },
      {
        id: 'tech-6',
        type: 'mcq',
        difficulty: 2,
        prompt:
          'Why should untrained people never open old power supplies or CRT TVs?',
        options: [
          {
            id: 'a',
            text: 'They can still hold a dangerous electric charge and contain toxic materials.',
          },
          { id: 'b', text: 'Opening them cancels the warranty and the maker’s support.' },
          { id: 'c', text: 'Their screws are sealed with a glue that is harmful to breathe.' },
          { id: 'd', text: 'They give off radio signals that disturb nearby devices.' },
        ],
        answer: 'a',
        pip: 'Unplugged does not always mean powered down.',
        explanation:
          'Capacitors in power supplies and CRT televisions can hold a charge long after they are unplugged, and the parts inside can contain lead and other toxic materials. Leave dismantling to trained, authorized recyclers.',
      },
      {
        id: 'tech-7',
        type: 'scenario',
        difficulty: 3,
        prompt: 'Forty laptops in a skip',
        situation:
          "Nova Tech Park has dumped forty old office laptops into the general waste skip. The garbage truck arrives in ten minutes. The laptops still have hard drives inside.",
        choices: [
          {
            id: 'a',
            text: 'Let the garbage truck take them. It is not your department.',
            best: false,
            effects: { eco: -10, recovery: -10, risk: 12 },
            feedback:
              'They would end up in landfill or with an informal dealer, with toxic materials and company data still on board.',
          },
          {
            id: 'b',
            text: 'Pull them out, label them as e-waste, secure the drives, and arrange pickup by an authorized recycler.',
            best: true,
            effects: { eco: 10, recovery: 10, risk: -10 },
            feedback:
              'Correct. Segregating them keeps toxins out of landfill, protects data, and sends metals to proper recovery.',
          },
          {
            id: 'c',
            text: 'Sell them to the first cash buyer who offers at the gate.',
            best: false,
            effects: { eco: -6, recovery: -4, risk: 10 },
            feedback:
              'An unregistered buyer leaves no trail: no data wipe, no proof of safe recycling.',
          },
          {
            id: 'd',
            text: 'Strip out the copper yourself and burn the rest.',
            best: false,
            effects: { eco: -12, recovery: -6, risk: 14 },
            feedback:
              'Burning releases toxic fumes. It is dangerous and also illegal outside authorized facilities.',
          },
        ],
        pip: 'Two things are at stake here: the materials and the data.',
        explanation:
          "Bulk e-waste should go to registered, authorized recyclers, with drives securely wiped or destroyed first. Acting quickly keeps both pollution and a data leak from happening.",
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // ZONE 2 — RESIDENTIAL BLOCK : "Home and Data Guardian"
  // ---------------------------------------------------------------------------
  'residential-block': {
    title: 'Home and Data Guardian',
    intro:
      'Old phones and chargers are hiding in every apartment. Protect the data, protect the families, and find out where the devices disappear to.',
    clue: {
      id: 'clue-2',
      title: 'Clue 2: The Cash Buyer',
      text: 'An unregistered "cash for old phones" buyer is collecting devices door to door, with no data wipe and no records.',
    },
    questions: [
      {
        id: 'res-1',
        type: 'order',
        difficulty: 2,
        prompt: 'Put the steps for retiring an old phone in the safest order.',
        steps: [
          'Back up the photos and files you want to keep',
          'Sign out of your accounts and turn off tracking locks',
          'Remove the SIM card and memory card',
          'Run a factory reset',
        ],
        pip: 'Save first, then cut the links, and wipe last.',
        explanation:
          'Back up first. Sign out of accounts and tracking locks before resetting, so the phone is not locked to you and your accounts are not left connected. Remove the SIM and memory card, then reset. Only after that is the phone ready for an authorized collection point.',
      },
      {
        id: 'res-2',
        type: 'mcq',
        difficulty: 2,
        prompt:
          'You delete all files and empty the recycle bin on an old laptop before selling it. What is true?',
        options: [
          { id: 'a', text: 'Your data is gone forever, because the recycle bin was emptied.' },
          {
            id: 'b',
            text: 'Much of it can still be recovered with free tools until the drive is securely wiped.',
          },
          { id: 'c', text: 'Only photos can be recovered; documents and messages are gone.' },
          { id: 'd', text: 'Data disappears on its own after the laptop has been off for a week.' },
        ],
        answer: 'b',
        pip: 'Deleting usually just removes the label, not the data.',
        explanation:
          'Simply deleting files often only removes the shortcut to them. Use the device’s secure erase or factory reset on an encrypted drive, or have the drive physically destroyed.',
      },
      {
        id: 'res-3',
        type: 'myth',
        difficulty: 1,
        statement:
          'Old phones can go in the household dustbin. The municipal truck will recycle them.',
        answer: 'myth',
        pip: 'What do the wet and dry waste bins normally lead to?',
        explanation:
          'Household waste does not go through e-waste recycling. Batteries in the bin can start fires, and metals and toxins end up in landfill. E-waste needs its own collection channel.',
      },
      {
        id: 'res-4',
        type: 'scenario',
        difficulty: 2,
        prompt: 'The cash buyer',
        situation:
          'A man at your door offers ₹500 for your old phone: "No questions asked, no forms." He is carrying a bag already full of phones.',
        choices: [
          {
            id: 'a',
            text: 'Sell it. He will handle the rest.',
            best: false,
            effects: { eco: -6, recovery: -4, risk: 10 },
            feedback:
              'With no records, you cannot tell where it goes. It could be dumped, burned for parts, or its data could be misused.',
          },
          {
            id: 'b',
            text: 'Say no, wipe the phone, and give it to an authorized collection point or a registered take-back or refurbisher.',
            best: true,
            effects: { eco: 8, recovery: 8, risk: -8 },
            feedback:
              'Correct. A registered channel is accountable, and your wiped phone is either reused or properly recycled.',
          },
          {
            id: 'c',
            text: 'Sell it and throw in the charger and SIM card too.',
            best: false,
            effects: { eco: -6, recovery: -4, risk: 12 },
            feedback:
              'Leaving the SIM adds an identity risk, and the buyer is still untracked.',
          },
          {
            id: 'd',
            text: 'Hide it in a drawer forever.',
            best: false,
            effects: { eco: -3, recovery: -5, risk: 3 },
            feedback:
              'Safer than selling it, but the materials stay locked away and the battery slowly degrades.',
          },
        ],
        pip: 'Ask who is accountable if something goes wrong.',
        explanation:
          'Under India’s E-Waste Rules 2022, producers, refurbishers and recyclers must be registered on the CPCB portal. Unregistered buyers sit outside that system, so there is no accountability.',
      },
      {
        id: 'res-5',
        type: 'mcq',
        difficulty: 1,
        prompt:
          "Many homes keep dead phones and chargers in a drawer 'just in case'. What is the problem?",
        options: [
          { id: 'a', text: 'Nothing. Keeping devices at home is the greenest choice.' },
          {
            id: 'b',
            text: 'The metals stay locked away and the batteries slowly degrade.',
          },
          { id: 'c', text: 'The drawer makes the devices heavier and harder to carry later.' },
          { id: 'd', text: 'Phones recycle themselves after a year of storage.' },
        ],
        answer: 'b',
        pip: 'Think about what the drawer prevents from happening.',
        explanation:
          'Unused devices stored at home are called "hibernating" e-waste. Their valuable materials are not recovered, and the batteries can swell over time. It is better to hand them in for reuse or recycling.',
      },
      {
        id: 'res-6',
        type: 'sort',
        difficulty: 1,
        prompt: 'Which bin does each item belong in?',
        bins: [
          { id: 'ewaste', label: 'E-waste collection point' },
          { id: 'regular', label: 'Regular wet or dry bin' },
        ],
        items: [
          { id: 'i1', label: 'Broken Bluetooth earphones', bin: 'ewaste' },
          { id: 'i2', label: 'Old phone charger', bin: 'ewaste' },
          { id: 'i3', label: 'Dead power bank', bin: 'ewaste' },
          { id: 'i4', label: 'Plastic water bottle', bin: 'regular' },
          { id: 'i5', label: 'Vegetable peels', bin: 'regular' },
          { id: 'i6', label: 'Old newspaper', bin: 'regular' },
        ],
        pip: 'If it has a battery, a cable or a circuit, it is not household trash.',
        explanation:
          'Anything with circuits, batteries or cables is e-waste and needs a separate channel. Bottles, peels and paper belong in regular wet or dry waste.',
      },
      {
        id: 'res-7',
        type: 'mcq',
        difficulty: 2,
        prompt:
          'A product has a crossed-out wheelie bin symbol on it. What does it tell you?',
        options: [
          { id: 'a', text: 'It is made from recycled plastic and can be recycled again at home.' },
          {
            id: 'b',
            text: 'Do not put it in household waste; take it to a separate e-waste collection.',
          },
          { id: 'c', text: 'It cannot be repaired and must be thrown away after a year.' },
          { id: 'd', text: 'It is waterproof and safe to use outdoors in all weather.' },
        ],
        answer: 'b',
        pip: 'The crossing-out is a "do not" sign.',
        explanation:
          'The crossed-out wheelie bin is the international symbol for electrical and electronic products that must be collected separately from household waste.',
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // ZONE 3 — REPAIR LAB : "Repair Before You Replace"
  // ---------------------------------------------------------------------------
  'repair-lab': {
    title: 'Repair Before You Replace',
    intro:
      'The Repair Lab is the heart of the second life. Decide what can be fixed, what can be reused, and what truly has to be recycled.',
    clue: {
      id: 'clue-3',
      title: 'Clue 3: Thrown Away Too Early',
      text: 'Most of the "junk" in the crisis was still repairable or reusable. It was discarded years too soon.',
    },
    questions: [
      {
        id: 'rep-1',
        type: 'order',
        difficulty: 1,
        prompt:
          'Rank these from best to worst for the planet (the R-hierarchy).',
        steps: [
          'Repair it',
          'Reuse it (donate or resell after wiping)',
          'Recycle it at an authorized recycler',
          'Throw it away',
        ],
        pip: 'The less new work and energy a choice needs, the higher it ranks.',
        explanation:
          'Repair keeps the whole device working. Reuse gives it to someone else. Recycling recovers materials. Disposal wastes everything and can pollute. This is the Repair, Reuse, Recycle order.',
      },
      {
        id: 'rep-2',
        type: 'scenario',
        difficulty: 2,
        prompt: 'A slow laptop',
        situation:
          'A student’s 4-year-old laptop is slow and the battery dies in an hour. The screen and keyboard are perfectly fine. A new laptop costs ₹60,000.',
        choices: [
          {
            id: 'a',
            text: 'Buy a new laptop right away.',
            best: false,
            effects: { eco: -6, recovery: -2, risk: 2 },
            feedback:
              'It works, but making a new laptop uses lots of resources, and the old one becomes e-waste early.',
          },
          {
            id: 'b',
            text: 'Replace the battery and upgrade to an SSD or more RAM.',
            best: true,
            effects: { eco: 10, recovery: 6, risk: -4 },
            feedback:
              'Correct. A small repair and upgrade can give it years more life for a fraction of the cost.',
          },
          {
            id: 'c',
            text: 'Throw it in the bin and take the cheapest new one.',
            best: false,
            effects: { eco: -10, recovery: -8, risk: 8 },
            feedback:
              'Dumping it wastes metals and risks data leaks and pollution.',
          },
          {
            id: 'd',
            text: 'Keep it in a drawer and leave the problem for later.',
            best: false,
            effects: { eco: -3, recovery: -4, risk: 2 },
            feedback:
              'It avoids waste for now, but the laptop does nothing and its battery will keep degrading.',
          },
        ],
        pip: 'What is actually broken here: the whole laptop, or one part?',
        explanation:
          'When only a part is worn out, repair or upgrade is usually cheaper and much greener than replacing the whole machine.',
      },
      {
        id: 'rep-3',
        type: 'mcq',
        difficulty: 2,
        prompt:
          'For a typical smartphone, where does most of its lifetime carbon footprint come from?',
        options: [
          { id: 'a', text: 'Charging it every night over the years.' },
          { id: 'b', text: 'Making it: mining and manufacturing.' },
          { id: 'c', text: 'Shipping it to the shop by air and road.' },
          { id: 'd', text: 'Throwing it away at the end of its life.' },
        ],
        answer: 'b',
        pip: 'Think about how many steps happen before you even unbox it.',
        explanation:
          'For smartphones, most of the footprint is created before you ever turn them on. That is why keeping a phone for longer, or repairing it, is one of the best things you can do.',
      },
      {
        id: 'rep-4',
        type: 'match',
        difficulty: 2,
        prompt: 'Match each problem to the smartest fix.',
        pairs: [
          { left: 'Cracked phone screen', right: 'Replace the display module' },
          { left: 'Phone battery drains in hours', right: 'Battery replacement by a qualified technician' },
          { left: 'Old laptop with a slow hard drive', right: 'Swap in an SSD' },
          { left: 'Phone dropped in water', right: 'Switch it off, do not charge it, and take it to a technician' },
          { left: 'Loose charging port', right: 'Replace the port or cable, not the whole phone' },
        ],
        pip: 'Match the smallest part that is broken to the smallest repair.',
        explanation:
          'Most faults are in one component. Replacing just that part is cheaper, faster and creates far less waste than replacing the entire device.',
      },
      {
        id: 'rep-5',
        type: 'mcq',
        difficulty: 2,
        prompt:
          'What does India’s Right to Repair portal help consumers do?',
        options: [
          { id: 'a', text: 'Get a free replacement from the maker for any device that breaks.' },
          {
            id: 'b',
            text: 'Find repair information such as manuals, spare-part details and service centres.',
          },
          { id: 'c', text: 'Sell their old devices to refurbishers at a fixed government price.' },
          { id: 'd', text: 'Report illegal e-waste dumping to the local police station.' },
        ],
        answer: 'b',
        pip: 'It is an information tool, not a shop or a courier.',
        explanation:
          'The portal run by the Department of Consumer Affairs lists repair information and service centres so people can fix products instead of discarding them. It covers sectors such as mobile and electronics, consumer durables, automobiles and farm equipment.',
      },
      {
        id: 'rep-6',
        type: 'myth',
        difficulty: 2,
        statement:
          'A repaired device is always less safe than a brand-new one.',
        answer: 'myth',
        pip: 'What decides whether a repair is safe: the idea of repairing, or how it is done?',
        explanation:
          'Repairs by qualified technicians with good-quality parts are safe. The danger comes from untrained repairs, counterfeit batteries or unsafe chargers, so choose a qualified repairer.',
      },
      {
        id: 'rep-7',
        type: 'scenario',
        difficulty: 3,
        prompt: 'Twenty working phones',
        situation:
          'An office upgraded and has twenty perfectly working phones from three years ago. Someone suggests sending them all to be shredded.',
        choices: [
          {
            id: 'a',
            text: 'Shred them. It is the quickest way to clear the shelf.',
            best: false,
            effects: { eco: -8, recovery: 2, risk: 0 },
            feedback:
              'Recycling recovers some materials, but a working phone has far more value when it is reused.',
          },
          {
            id: 'b',
            text: 'Wipe the data, then give them to a registered refurbisher or donate them to a school.',
            best: true,
            effects: { eco: 10, recovery: 8, risk: -6 },
            feedback:
              'Correct. Reuse gives each phone years of extra life, and wiping protects the data.',
          },
          {
            id: 'c',
            text: 'Sell them in bulk to an unregistered dealer for cash.',
            best: false,
            effects: { eco: -6, recovery: -4, risk: 10 },
            feedback:
              'Without registration there is no accountability for data or for what happens to the phones later.',
          },
          {
            id: 'd',
            text: 'Store them in the office cupboard for years.',
            best: false,
            effects: { eco: -3, recovery: -4, risk: 3 },
            feedback:
              'Phones lose value and their batteries age while they sit unused.',
          },
        ],
        pip: 'These phones still work. What is the most valuable thing they can still do?',
        explanation:
          'Reuse sits above recycling in the R-hierarchy. Refurbishers are part of the registered chain in India’s E-Waste Rules 2022, so choosing a registered one keeps the process accountable.',
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // ZONE 4 — SCRAP YARD : "Hazard Hunt"
  // ---------------------------------------------------------------------------
  'scrap-yard': {
    title: 'Hazard Hunt',
    intro:
      'An unauthorized scrap yard is hiding at the edge of the city. Spot the dangerous practices, and learn why they hurt the people who work there.',
    clue: {
      id: 'clue-4',
      title: 'Clue 4: Where the Phones Went',
      text: 'The same unregistered buyers deliver here. The "no questions asked" phones end up in open burning and acid baths.',
    },
    questions: [
      {
        id: 'scrap-1',
        type: 'hotspot',
        difficulty: 2,
        prompt: 'Tap all five unsafe practices in the scrap yard.',
        hazards: [
          {
            id: 'open-burning',
            title: 'Open Burning',
            why: 'Burning cables and plastics releases toxic fumes, including dioxins, that people breathe in and that settle on soil and water.',
            saferWay:
              'Strip cables mechanically in an authorized facility with proper filtration.',
          },
          {
            id: 'unsafe-dismantling',
            title: 'Unsafe Dismantling',
            why: 'Smashing devices with hammers can release lead dust and break batteries and CRT glass.',
            saferWay:
              'Dismantle with the right tools, in a ventilated space, by trained workers.',
          },
          {
            id: 'no-ppe',
            title: 'No Protective Equipment',
            why: 'Workers without gloves, masks and eye protection absorb toxic dust and fumes through skin and lungs.',
            saferWay:
              'Provide gloves, respirators, eye protection and safety training.',
          },
          {
            id: 'no-tracking',
            title: 'No Material Tracking',
            why: 'Without records, nobody knows where hazardous parts end up, and illegal dumping goes unnoticed.',
            saferWay:
              'Keep registers and manifests so every batch can be traced end to end.',
          },
          {
            id: 'acid-processing',
            title: 'Acid Processing',
            why: 'Acid baths used to pull gold out of circuit boards poison water and soil and burn skin.',
            saferWay:
              'Recover precious metals only in authorized refineries with treatment systems.',
          },
        ],
        pip: 'Look for fire and smoke, bare hands, chemicals, and anything with no paperwork.',
        explanation:
          'WHO describes open burning and acid baths as the most hazardous unsound practices. Each of these five hazards harms workers first, then the surrounding community.',
      },
      {
        id: 'scrap-2',
        type: 'mcq',
        difficulty: 1,
        prompt: 'Why is burning cables to get the copper dangerous?',
        options: [
          { id: 'a', text: 'It makes the copper brittle and much less valuable to sell.' },
          {
            id: 'b',
            text: 'The plastic insulation burns into toxic fumes, including dioxins.',
          },
          { id: 'c', text: 'It uses too much firewood, which causes deforestation nearby.' },
          { id: 'd', text: 'The heat turns the copper into a different, unusable metal.' },
        ],
        answer: 'b',
        pip: 'The copper is not the problem. What is wrapped around it?',
        explanation:
          'Cable insulation is plastic. When it burns it gives off toxic smoke that people breathe in and that pollutes the air and soil. WHO lists dioxins among the key e-waste hazards.',
      },
      {
        id: 'scrap-3',
        type: 'myth',
        difficulty: 2,
        statement:
          'Dipping circuit boards in acid to get gold is just a cheaper way of recycling.',
        answer: 'myth',
        pip: 'Where does the used acid end up?',
        explanation:
          'Acid leaching without proper controls pollutes soil and water and exposes workers to toxic chemicals. Metals should be recovered only in authorized facilities that treat their waste.',
      },
      {
        id: 'scrap-4',
        type: 'mcq',
        difficulty: 2,
        prompt:
          'Who is most vulnerable to harm from informal e-waste sites?',
        options: [
          { id: 'a', text: 'Adult office workers far away.' },
          { id: 'b', text: 'Children and pregnant women.' },
          { id: 'c', text: 'Only the owners of the yard.' },
          { id: 'd', text: 'Nobody. The effects are very small.' },
        ],
        answer: 'b',
        pip: 'Think about who is still growing.',
        explanation:
          'WHO says children and pregnant women are the most vulnerable. Exposure is linked to harm to brain development, lung function and birth outcomes, and children often take part in waste picking and dismantling.',
      },
      {
        id: 'scrap-5',
        type: 'match',
        difficulty: 2,
        prompt: 'Match each pollutant to where it comes from.',
        pairs: [
          { left: 'Lead', right: 'Solder and CRT glass' },
          { left: 'Mercury', right: 'Fluorescent lamps and some backlights' },
          { left: 'Dioxins', right: 'Burning plastic-coated cables' },
          { left: 'Cadmium', right: 'Older rechargeable Ni-Cd batteries' },
        ],
        pip: 'Which one is created by burning, rather than found inside?',
        explanation:
          'Lead, mercury and cadmium are found inside parts of electronics. Dioxins are created when plastics are burned. All of them harm people and the environment when released.',
      },
      {
        id: 'scrap-6',
        type: 'scenario',
        difficulty: 3,
        prompt: 'The unauthorized yard',
        situation:
          'You find workers without masks hammering CRT monitors apart while a child sorts parts nearby. Black smoke drifts from a pile of burning cables.',
        choices: [
          {
            id: 'a',
            text: 'Ignore it. It is not your business.',
            best: false,
            effects: { eco: -6, recovery: -4, risk: 8 },
            feedback:
              'Ignoring it lets the harm continue, especially to the child.',
          },
          {
            id: 'b',
            text: 'Stay out of the fumes, note the location and what you saw, and report it to the pollution control authorities (State Pollution Control Board or CPCB).',
            best: true,
            effects: { eco: 10, recovery: 4, risk: -10 },
            feedback:
              'Correct. Staying safe and reporting to the regulator is the way to stop it.',
          },
          {
            id: 'c',
            text: 'Buy the copper and move on.',
            best: false,
            effects: { eco: -8, recovery: -6, risk: 8 },
            feedback:
              'Buying from the yard supports the unsafe practice and keeps it profitable.',
          },
          {
            id: 'd',
            text: 'Join in to help them work faster.',
            best: false,
            effects: { eco: -6, recovery: -2, risk: 12 },
            feedback:
              'You would be exposing yourself to the same toxic fumes and dust.',
          },
        ],
        pip: 'Protect yourself first, then think about who has the power to shut this down.',
        explanation:
          'Pollution control authorities enforce e-waste rules. A clear report with the location and what you saw helps them act, while you stay away from the hazards.',
      },
      {
        id: 'scrap-7',
        type: 'mcq',
        difficulty: 3,
        prompt:
          'According to WHO, unsound e-waste recycling can release up to how many different chemicals?',
        options: [
          { id: 'a', text: 'About 10' },
          { id: 'b', text: 'About 100' },
          { id: 'c', text: 'Up to 1,000' },
          { id: 'd', text: 'Exactly 5' },
        ],
        answer: 'c',
        pip: 'Think of how many materials a single phone is made of.',
        explanation:
          'WHO says unsound recycling can release up to 1,000 different chemicals, many of them harmful. That is why informal burning and acid baths are so dangerous.',
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // ZONE 5 — RECYCLING CENTER : "Close the Loop"
  // ---------------------------------------------------------------------------
  'recycling-center': {
    title: 'Close the Loop',
    intro:
      'The Circular Core is the one place doing it right. Sort the incoming devices, and learn the rules that make this system work.',
    clue: {
      id: 'clue-5',
      title: 'Clue 5: One in Five',
      text: 'Worldwide only about 22 percent of e-waste reaches a formal recycler. The rest slips through the gaps.',
    },
    questions: [
      {
        id: 'rec-1',
        type: 'sort',
        difficulty: 2,
        prompt: 'Send each item to the right stream.',
        bins: [
          { id: 'reuse', label: 'Reuse or refurbish' },
          { id: 'material', label: 'Shred and recover materials' },
          { id: 'hazard', label: 'Special hazardous treatment' },
        ],
        items: [
          { id: 'i1', label: 'Working 2-year-old laptop', bin: 'reuse' },
          { id: 'i2', label: 'Phone with only a cracked screen', bin: 'reuse' },
          { id: 'i3', label: 'Broken keyboard and mouse', bin: 'material' },
          { id: 'i4', label: 'Old circuit boards', bin: 'material' },
          { id: 'i5', label: 'Dead lithium-ion power bank', bin: 'hazard' },
          { id: 'i6', label: 'Fluorescent tube', bin: 'hazard' },
        ],
        pip: 'Best first: can it still work? If not, can the metals be recovered? Hazards need special care.',
        explanation:
          'Working or easily repaired devices go to reuse. Broken but safe items are shredded and their metals recovered. Batteries and mercury lamps need hazardous-waste treatment.',
      },
      {
        id: 'rec-2',
        type: 'order',
        difficulty: 2,
        prompt: 'Put the formal recycling chain in order.',
        steps: [
          'Collection from homes and offices',
          'Segregation and manual dismantling',
          'Shredding and separation into metals, plastics and glass',
          'Refining and material recovery',
          'Materials used to make new products',
        ],
        pip: 'Start where the device leaves the owner, and end where it is born again.',
        explanation:
          'In the formal chain, e-waste is collected, sorted and dismantled, shredded and separated, refined, and the recovered materials go back into new products. That is the loop.',
      },
      {
        id: 'rec-3',
        type: 'mcq',
        difficulty: 2,
        prompt: 'What does Extended Producer Responsibility (EPR) mean?',
        options: [
          { id: 'a', text: 'Consumers pay an extra tax every time they buy a new phone.' },
          {
            id: 'b',
            text: 'Producers are responsible for collecting and recycling e-waste from what they sell.',
          },
          { id: 'c', text: 'Producers can ignore a product’s fate once it has been sold.' },
          { id: 'd', text: 'Only the government is responsible for recycling e-waste.' },
        ],
        answer: 'b',
        pip: 'The word "producer" is the clue.',
        explanation:
          'Under EPR, companies that make electronics carry responsibility for the end of life of their products, including collection and recycling targets.',
      },
      {
        id: 'rec-4',
        type: 'mcq',
        difficulty: 3,
        prompt:
          'Under India’s E-Waste (Management) Rules 2022, how do producers show they met their recycling targets?',
        options: [
          { id: 'a', text: 'By paying a fixed fine to the government at the end of each year.' },
          {
            id: 'b',
            text: 'By buying EPR certificates from registered recyclers on the CPCB portal.',
          },
          { id: 'c', text: 'By burying the collected waste in an approved landfill site.' },
          { id: 'd', text: 'By sending a self-declaration letter that needs no supporting records.' },
        ],
        answer: 'b',
        pip: 'The system relies on registered recyclers and an online record.',
        explanation:
          'The 2022 Rules (in force from 1 April 2023) run through the CPCB online portal. Registered recyclers generate EPR certificates, and producers use them to meet their targets. Entities must register and may not deal with unregistered parties.',
      },
      {
        id: 'rec-5',
        type: 'mcq',
        difficulty: 2,
        prompt:
          'In 2022, roughly what share of the world’s e-waste was formally collected and recycled?',
        options: [
          { id: 'a', text: 'About 2%' },
          { id: 'b', text: 'About 22%' },
          { id: 'c', text: 'About 62%' },
          { id: 'd', text: 'About 92%' },
        ],
        answer: 'b',
        pip: 'It is less than a quarter, but more than a tiny fraction.',
        explanation:
          'The world generated 62 million tonnes of e-waste in 2022, and only 22.3 percent was documented as formally collected and recycled. E-waste is growing about five times faster than documented recycling.',
        fact: 'The Global E-waste Monitor 2024 projects 82 million tonnes by 2030.',
      },
      {
        id: 'rec-6',
        type: 'myth',
        difficulty: 2,
        statement:
          'E-waste recycling has no real economic value. It is only a cost.',
        answer: 'myth',
        pip: 'What is inside a phone that people already pay for?',
        explanation:
          'Recovered metals and materials have major value. The metals embedded in the e-waste generated in 2022 were worth roughly USD 91 billion, and much of that value was lost.',
      },
      {
        id: 'rec-7',
        type: 'scenario',
        difficulty: 3,
        prompt: 'Two bidders',
        situation:
          'Nova City needs a recycler for 5,000 old devices. Bidder A is registered on the CPCB portal and gives full paperwork. Bidder B is cheaper, unregistered, and says, "Do not worry, we will take care of it."',
        choices: [
          {
            id: 'a',
            text: 'Choose Bidder A, the registered and traceable recycler.',
            best: true,
            effects: { eco: 10, recovery: 10, risk: -10 },
            feedback:
              'Correct. Registration and paperwork mean accountability for pollution, safety and data.',
          },
          {
            id: 'b',
            text: 'Choose Bidder B to save money.',
            best: false,
            effects: { eco: -10, recovery: -8, risk: 12 },
            feedback:
              'Saving money by skipping accountability risks dumping, burning and data leaks.',
          },
          {
            id: 'c',
            text: 'Split the devices between both to be safe.',
            best: false,
            effects: { eco: -4, recovery: -2, risk: 6 },
            feedback:
              'Half of the devices would still leave the accountable chain.',
          },
          {
            id: 'd',
            text: 'Hold the devices in storage and decide next year.',
            best: false,
            effects: { eco: -3, recovery: -5, risk: 5 },
            feedback:
              'Delaying keeps batteries ageing in storage and leaves the problem unsolved.',
          },
        ],
        pip: 'Who can be held responsible if something goes wrong?',
        explanation:
          'Only registered entities can operate legally in the formal chain. Choosing a registered, traceable recycler protects people, the environment and data.',
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // FINALE — THE BROKEN CHAIN
  // ---------------------------------------------------------------------------
  finale: {
    title: 'The Broken Chain',
    intro:
      'Five clues, one answer. Put the evidence together and decide how Nova City fixes the problem for good.',
    reveal: {
      headline: 'There was never a single villain.',
      text: 'The source of the crisis is a broken chain: devices were discarded with no proper collection point, picked up by unregistered buyers, and sent to informal yards where burning and acid baths poisoned the city and leaked its data. Only about 1 in 5 devices worldwide reaches a formal recycler. Everyone who skipped the authorized route helped keep the gap open.',
    },
    questions: [
      {
        id: 'fin-1',
        type: 'order',
        difficulty: 2,
        prompt: 'Rebuild the chain of events behind the crisis, in order.',
        steps: [
          'Old devices are discarded with no clear collection point',
          'An unregistered buyer collects them with no data wipe',
          'Informal yards burn the cables and use acid baths',
          'Toxins and leaked data reach the city',
        ],
        pip: 'Follow one phone from the drawer to the smoke.',
        explanation:
          'This is the broken chain: no collection point, an unaccountable buyer, unsafe processing, and finally harm to people and data.',
      },
      {
        id: 'fin-2',
        type: 'mcq',
        difficulty: 2,
        prompt: 'What is the real source of Nova City’s crisis?',
        options: [
          { id: 'a', text: 'A rogue hacker who broke in and stole everyone’s personal data.' },
          {
            id: 'b',
            text: 'A broken collection chain, with devices bypassing registered recyclers.',
          },
          { id: 'c', text: 'One factory that kept producing faulty batteries for years.' },
          { id: 'd', text: 'A natural disaster that scattered the city’s old electronics.' },
        ],
        answer: 'b',
        pip: 'Re-read the five clues you collected.',
        explanation:
          'Every clue points to the same gap between "I am done with this device" and "an authorized recycler has it". Fixing that chain fixes the crisis.',
      },
      {
        id: 'fin-3',
        type: 'multi',
        difficulty: 3,
        prompt: 'Build the city’s action plan. Choose the 4 best actions.',
        pick: 4,
        options: [
          {
            id: 'a',
            text: 'Set up authorized e-waste drop-off points in every district.',
            good: true,
            feedback: 'A clear collection point closes the first gap in the chain.',
          },
          {
            id: 'b',
            text: 'Require collectors, refurbishers and recyclers to be registered and traceable.',
            good: true,
            feedback: 'Registration brings accountability to the middle of the chain.',
          },
          {
            id: 'c',
            text: 'Run free data-wipe and e-waste awareness camps in residential blocks.',
            good: true,
            feedback: 'Informed residents protect their data and choose the right channel.',
          },
          {
            id: 'd',
            text: 'Support repair cafes and share Right to Repair information.',
            good: true,
            feedback: 'Repair and reuse keep devices out of the chain in the first place.',
          },
          {
            id: 'e',
            text: 'Ban people from owning old devices.',
            good: false,
            feedback: 'This is not practical and does not create a safe route for devices.',
          },
          {
            id: 'f',
            text: 'Close the Repair Lab to cut costs.',
            good: false,
            feedback: 'Repair is the best-ranked step in the hierarchy.',
          },
          {
            id: 'g',
            text: 'Burn the backlog at the scrap yard to clear it quickly.',
            good: false,
            feedback: 'Open burning is exactly what created the toxic smoke.',
          },
        ],
        pip: 'Pick actions that fix the chain, not ones that hide it.',
        explanation:
          'The strongest plan closes each gap: collect, register, educate, and repair. Banning, closing or burning make things worse.',
      },
      {
        id: 'fin-4',
        type: 'rapid',
        difficulty: 2,
        prompt: 'Rapid Response: Myth or Fact? (12 seconds each)',
        seconds: 12,
        statements: [
          {
            id: 'r1',
            statement: 'Burning cables releases toxic fumes, including dioxins.',
            answer: 'fact',
          },
          {
            id: 'r2',
            statement: 'Only about 1 in 5 tonnes of the world’s e-waste is formally collected and recycled.',
            answer: 'fact',
          },
          {
            id: 'r3',
            statement: 'It is safe to press a swollen phone battery flat.',
            answer: 'myth',
          },
          {
            id: 'r4',
            statement: 'In India, recyclers and refurbishers must be registered to operate in the formal e-waste chain.',
            answer: 'fact',
          },
          {
            id: 'r5',
            statement: 'Deleting your files and emptying the recycle bin always erases data for good.',
            answer: 'myth',
          },
        ],
        explanation:
          'Quick recall of the main lessons: toxic burning, the 22% gap, battery safety, registration, and real data wiping.',
      },
    ],
    pledges: [
      'I will keep old devices out of the household bin.',
      'I will wipe and sign out of my devices before handing them over.',
      'I will give e-waste only to authorized collection points or registered recyclers.',
      'I will repair or upgrade before replacing.',
      'I will donate working devices after wiping them.',
      'I will never burn cables or open batteries.',
      'I will tell two friends about the crossed-out bin symbol.',
      'I will report illegal dumping to the pollution control authorities.',
    ],
  },
};

export const ZONE_ORDER = [
  'tech-district',
  'residential-block',
  'repair-lab',
  'scrap-yard',
  'recycling-center',
];

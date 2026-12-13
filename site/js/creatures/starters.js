// Starter creatures, so a beginner never faces a blank form.
// Every name and line of text here is our own. Each one is tuned so the
// checker gives it a green light at its CR, in both editions (the tests check that).

export const CREATURE_STARTERS = {
  beast: {
    label: "Prowling beast",
    blurb: "A pack hunter that knocks prey down. Good in groups.",
    icon: "paw",
    fields: {
      name: "Bramble Wolf", size: "Medium", type: "Beast", alignment: "Unaligned", cr: "1/4",
      ac: 13, ac_note: "natural armor", hd_count: 3, speed: "40 ft.",
      str: 12, dex: 15, con: 12, int: 3, wis: 12, cha: 6,
      skills: "Perception, Stealth", senses: "", languages: "",
      traits: "**Pack Tactics.** The wolf has Advantage on attack rolls against a creature if at least one of its allies is within 5 feet of that creature and isn't Incapacitated.",
      attacks: [{ name: "Thorn Bite", kind: "melee", ability: "dex", dice: "1d6", damage_type: "piercing", uses: 1,
        effect: "If the target is a Medium or smaller creature, it has the Prone condition." }],
      flavor_text: "Briars grow through its fur, and it smells of crushed berries.",
    },
  },
  raider: {
    label: "Bandit raider",
    blurb: "A sneaky humanoid with a blade and a bow. Easy to reskin.",
    icon: "dagger",
    fields: {
      name: "Ashfang Raider", size: "Medium", type: "Humanoid", alignment: "Neutral Evil", cr: "1/2",
      ac: 14, ac_note: "leather armor", hd_count: 5, speed: "30 ft.",
      str: 11, dex: 15, con: 12, int: 10, wis: 11, cha: 10,
      skills: "Stealth, Survival", languages: "Common",
      traits: "**Smoke Step.** The raider can take the Hide action as a Bonus Action while it's in dim light or darkness.",
      attacks: [
        { name: "Scimitar", kind: "melee", ability: "dex", dice: "1d6", damage_type: "slashing", uses: 2 },
        { name: "Shortbow", kind: "ranged", ability: "dex", dice: "1d6", damage_type: "piercing", reach: "80/320 ft.", uses: 0 },
      ],
      flavor_text: "They paint their teeth with soot so they don't shine in the dark.",
    },
  },
  fey: {
    label: "Tricky fey",
    blurb: "A small spellcaster that uses a saving-throw power.",
    icon: "leaf",
    fields: {
      name: "Thistle Sprite", size: "Small", type: "Fey", alignment: "Chaotic Neutral", cr: "1",
      ac: 13, hd_count: 10, speed: "25 ft., Fly 40 ft.",
      str: 6, dex: 16, con: 12, int: 12, wis: 13, cha: 16,
      skills: "Deception, Stealth", senses: "Darkvision 60 ft.", languages: "Common, Sylvan",
      condition_immunities: "charmed",
      attacks: [
        { name: "Needle", kind: "melee", ability: "dex", dice: "1d4", damage_type: "piercing", uses: 2 },
        { name: "Dazzling Pollen", kind: "save", ability: "cha", save: "con", dice: "2d8", damage_type: "poison",
          target: "each creature in a 10-foot Emanation originating from the sprite", half_on_success: true, uses: 1,
          recharge: "5-6", effect: "A creature that fails also has the Blinded condition until the end of its next turn." },
      ],
      flavor_text: "Its laugh sounds like wind chimes, right before the sneezing starts.",
    },
  },
  undead: {
    label: "Restless undead",
    blurb: "A grave guardian that drains life and shrugs off poison.",
    icon: "skull",
    fields: {
      name: "Barrow Warden", size: "Medium", type: "Undead", alignment: "Lawful Evil", cr: "3",
      ac: 15, ac_note: "chain shirt", hd_count: 14, speed: "30 ft.",
      str: 16, dex: 12, con: 15, int: 10, wis: 13, cha: 12,
      saves: ["wis"], skills: "Perception", senses: "Darkvision 60 ft.", languages: "the languages it knew in life",
      resistances: "necrotic", immunities: "poison", condition_immunities: "exhaustion, poisoned",
      traits: "**Grave Sense.** The warden knows the location of every living creature within 30 feet of the tomb it guards.",
      attacks: [
        { name: "Rusted Blade", kind: "melee", ability: "str", dice: "1d10", damage_type: "slashing", uses: 2 },
        { name: "Life Drain", kind: "melee", ability: "str", dice: "1d6", damage_type: "necrotic", uses: 0,
          effect: "The target's Hit Point maximum decreases by the same amount until it finishes a Long Rest." },
      ],
      flavor_text: "It still wears the crest of a kingdom no one remembers.",
    },
  },
  brute: {
    label: "Hulking brute",
    blurb: "A big, slow bruiser with lots of hit points.",
    icon: "fist",
    fields: {
      name: "Mossback Brute", size: "Large", type: "Giant", alignment: "Chaotic Neutral", cr: "4",
      ac: 13, ac_note: "natural armor", hd_count: 11, speed: "40 ft.",
      str: 20, dex: 8, con: 18, int: 6, wis: 10, cha: 7,
      skills: "Athletics", senses: "Darkvision 60 ft.", languages: "Giant",
      traits: "**Mossy Hide.** The brute has Advantage on Dexterity (Stealth) checks made to hide in forests and swamps.",
      attacks: [
        { name: "Tree-Trunk Club", kind: "melee", ability: "str", dice: "2d8", damage_type: "bludgeoning", reach: "10 ft.", uses: 2 },
        { name: "Hurl Boulder", kind: "ranged", ability: "str", dice: "2d10", damage_type: "bludgeoning", reach: "60/240 ft.", uses: 0 },
      ],
      flavor_text: "Birds nest in its shoulders, and it doesn't seem to mind.",
    },
  },
  dragon: {
    label: "Breath-weapon boss",
    blurb: "A young drake with a recharging breath attack.",
    icon: "flame",
    fields: {
      name: "Cinder Drake", size: "Large", type: "Dragon", alignment: "Chaotic Evil", cr: "7",
      ac: 17, ac_note: "natural armor", hd_count: 19, speed: "40 ft., Climb 30 ft., Fly 80 ft.",
      str: 19, dex: 12, con: 17, int: 10, wis: 11, cha: 15,
      saves: ["dex", "wis"], skills: "Perception, Stealth", senses: "Blindsight 10 ft., Darkvision 60 ft.",
      languages: "Common, Draconic", immunities: "fire",
      attacks: [
        { name: "Rend", kind: "melee", ability: "str", dice: "2d10", damage_type: "slashing", reach: "10 ft.", uses: 2 },
        { name: "Cinder Breath", kind: "save", ability: "con", save: "dex", dice: "10d8", damage_type: "fire",
          target: "each creature in a 30-foot Cone", half_on_success: true, uses: 1, recharge: "5-6" },
      ],
      flavor_text: "Ash falls like snow wherever it has slept.",
    },
  },
};

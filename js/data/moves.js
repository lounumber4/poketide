G.Spells = [
  {
    "id": "helio-thread",
    "name": "Helio Thread",
    "color": "W",
    "learn": [
      "W"
    ],
    "kind": "projectile",
    "desc": "Pierce the front line and restore health.",
    "params": {
      "cd": 0.44,
      "dmg": 14,
      "speed": 350,
      "count": 1,
      "spread": 0.1,
      "pierce": 1,
      "life": 1.5,
      "size": 6,
      "drain": 0.4
    },
    "ladder": [
      {
        "t": "+1 projectile",
        "m": {
          "count": 1,
          "spread": 1.4
        }
      },
      {
        "t": "+45% damage",
        "m": {
          "dmg": 1.45
        }
      },
      {
        "t": "-25% cooldown",
        "m": {
          "cd": 0.75
        }
      },
      {
        "t": "+1 projectile and +1 pierce",
        "m": {
          "count": 1,
          "pierce": 1,
          "spread": 1.2
        }
      }
    ],
    "ascended": {
      "name": "Meridian Loom",
      "mods": {
        "dmg": 1.8,
        "count": 2,
        "pierce": 2,
        "size": 1.3,
        "spread": 1.1
      }
    }
  },
  {
    "id": "chapel-oath",
    "name": "Chapel Oath",
    "color": "W",
    "learn": [
      "W"
    ],
    "kind": "buff",
    "desc": "Stack a temporary guard.",
    "params": {
      "cd": 0.85,
      "stat": "def",
      "amount": 0.07,
      "dur": 7,
      "stacks": 5
    },
    "ladder": [
      {
        "t": "+1 max stack",
        "m": {
          "stacks": 1
        }
      },
      {
        "t": "+40% power",
        "m": {
          "amount": 1.4
        }
      },
      {
        "t": "+50% duration",
        "m": {
          "dur": 1.5
        }
      },
      {
        "t": "+1 stack and +40% power",
        "m": {
          "stacks": 1,
          "amount": 1.4
        }
      }
    ],
    "ascended": {
      "name": "Cathedral Promise",
      "mods": {
        "amount": 1.5,
        "stacks": 2
      }
    }
  },
  {
    "id": "bell-relay",
    "name": "Bell Relay",
    "color": "W",
    "learn": [
      "W"
    ],
    "kind": "chain",
    "desc": "Light leaps between nearby foes.",
    "params": {
      "cd": 0.95,
      "dmg": 21,
      "count": 4,
      "radius": 140
    },
    "ladder": [
      {
        "t": "+2 jumps",
        "m": {
          "count": 2
        }
      },
      {
        "t": "+45% damage",
        "m": {
          "dmg": 1.45
        }
      },
      {
        "t": "-25% cooldown",
        "m": {
          "cd": 0.75
        }
      },
      {
        "t": "+2 jumps and +40% damage",
        "m": {
          "count": 2,
          "dmg": 1.4
        }
      }
    ],
    "ascended": {
      "name": "Carillon March",
      "mods": {
        "dmg": 1.7,
        "count": 3,
        "radius": 1.2
      }
    }
  },
  {
    "id": "rimewake",
    "name": "Rimewake",
    "color": "U",
    "learn": [
      "U"
    ],
    "kind": "beam",
    "desc": "Slow a whole lane with a ray of ice.",
    "params": {
      "cd": 1.1,
      "dmg": 20,
      "radius": 220,
      "width": 30,
      "slow": 0.7
    },
    "ladder": [
      {
        "t": "+45% damage",
        "m": {
          "dmg": 1.45
        }
      },
      {
        "t": "+30% range and width",
        "m": {
          "radius": 1.3,
          "width": 1.3
        }
      },
      {
        "t": "-25% cooldown",
        "m": {
          "cd": 0.75
        }
      },
      {
        "t": "+50% damage",
        "m": {
          "dmg": 1.5
        }
      }
    ],
    "ascended": {
      "name": "Firn Channel",
      "mods": {
        "dmg": 1.8,
        "width": 1.5,
        "radius": 1.2,
        "cd": 0.85
      }
    }
  },
  {
    "id": "foam-spiral",
    "name": "Foam Spiral",
    "color": "U",
    "learn": [
      "U"
    ],
    "kind": "nova",
    "desc": "Cast a widening circle of slowing spray.",
    "params": {
      "cd": 1,
      "dmg": 9,
      "speed": 210,
      "count": 8,
      "pierce": 0,
      "life": 1.3,
      "size": 8,
      "slow": 0.45
    },
    "ladder": [
      {
        "t": "+4 projectiles",
        "m": {
          "count": 4
        }
      },
      {
        "t": "+40% damage",
        "m": {
          "dmg": 1.4
        }
      },
      {
        "t": "-25% cooldown",
        "m": {
          "cd": 0.75
        }
      },
      {
        "t": "+4 projectiles and +1 pierce",
        "m": {
          "count": 4,
          "pierce": 1
        }
      }
    ],
    "ascended": {
      "name": "Gyre Bloom",
      "mods": {
        "count": 6,
        "dmg": 1.6,
        "pierce": 1
      }
    }
  },
  {
    "id": "skyshells",
    "name": "Skyshells",
    "color": "U",
    "learn": [
      "U"
    ],
    "kind": "orbit",
    "desc": "Flying shells circle you.",
    "params": {
      "cd": 0.26,
      "dmg": 14,
      "count": 4,
      "radius": 74,
      "speed": 2.6,
      "size": 8
    },
    "ladder": [
      {
        "t": "+1 orb",
        "m": {
          "count": 1
        }
      },
      {
        "t": "+55% damage",
        "m": {
          "dmg": 1.55
        }
      },
      {
        "t": "+25% radius and spins faster",
        "m": {
          "radius": 1.25,
          "speed": 1.35
        }
      },
      {
        "t": "+1 orb and +55% damage",
        "m": {
          "count": 1,
          "dmg": 1.55
        }
      }
    ],
    "ascended": {
      "name": "Nimbus Fleet",
      "mods": {
        "count": 2,
        "dmg": 1.7,
        "radius": 1.15
      }
    }
  },
  {
    "id": "murk-siphon",
    "name": "Murk Siphon",
    "color": "B",
    "learn": [
      "B"
    ],
    "kind": "chain",
    "desc": "Drain a chain of enemies. Afflictions amplify the bite.",
    "params": {
      "cd": 0.9,
      "dmg": 17,
      "count": 4,
      "radius": 150,
      "hex": 1.7,
      "drain": 1,
      "execute": 0.06
    },
    "ladder": [
      {
        "t": "+2 jumps",
        "m": {
          "count": 2
        }
      },
      {
        "t": "+45% damage",
        "m": {
          "dmg": 1.45
        }
      },
      {
        "t": "-25% cooldown",
        "m": {
          "cd": 0.75
        }
      },
      {
        "t": "+2 jumps and +40% damage",
        "m": {
          "count": 2,
          "dmg": 1.4
        }
      }
    ],
    "ascended": {
      "name": "Hollow Veins",
      "mods": {
        "dmg": 1.7,
        "count": 3,
        "radius": 1.2
      }
    }
  },
  {
    "id": "mire-choir",
    "name": "Mire Choir",
    "color": "B",
    "learn": [
      "B"
    ],
    "kind": "aura",
    "desc": "Leech health from nearby foes.",
    "params": {
      "cd": 0.55,
      "dmg": 9,
      "radius": 76,
      "drain": 1.5
    },
    "ladder": [
      {
        "t": "+30% radius",
        "m": {
          "radius": 1.3
        }
      },
      {
        "t": "+45% damage",
        "m": {
          "dmg": 1.45
        }
      },
      {
        "t": "Hits 40% more often",
        "m": {
          "cd": 0.7
        }
      },
      {
        "t": "+30% radius and +50% damage",
        "m": {
          "radius": 1.3,
          "dmg": 1.5
        }
      }
    ],
    "ascended": {
      "name": "Reed Requiem",
      "mods": {
        "dmg": 1.8,
        "radius": 1.35
      }
    }
  },
  {
    "id": "inkfoot",
    "name": "Inkfoot",
    "color": "B",
    "learn": [
      "B"
    ],
    "kind": "trail",
    "desc": "Leave poisonous footprints.",
    "params": {
      "cd": 0.3,
      "dmg": 6,
      "radius": 26,
      "dur": 3,
      "poison": 1
    },
    "ladder": [
      {
        "t": "+40% damage",
        "m": {
          "dmg": 1.4
        }
      },
      {
        "t": "+40% duration",
        "m": {
          "dur": 1.4
        }
      },
      {
        "t": "Pools 30% bigger",
        "m": {
          "radius": 1.3
        }
      },
      {
        "t": "+50% damage and +30% radius",
        "m": {
          "dmg": 1.5,
          "radius": 1.3
        }
      }
    ],
    "ascended": {
      "name": "Tar Procession",
      "mods": {
        "dmg": 1.8,
        "radius": 1.25,
        "dur": 1.3
      }
    }
  },
  {
    "id": "kiln-spark",
    "name": "Kiln Spark",
    "color": "R",
    "learn": [
      "R"
    ],
    "kind": "projectile",
    "desc": "Set the nearest foe ablaze.",
    "params": {
      "cd": 0.52,
      "dmg": 18,
      "speed": 310,
      "count": 1,
      "spread": 0.12,
      "pierce": 0,
      "life": 1.6,
      "size": 7,
      "burn": 1
    },
    "ladder": [
      {
        "t": "+1 projectile",
        "m": {
          "count": 1,
          "spread": 1.4
        }
      },
      {
        "t": "+45% damage",
        "m": {
          "dmg": 1.45
        }
      },
      {
        "t": "-25% cooldown",
        "m": {
          "cd": 0.75
        }
      },
      {
        "t": "+1 projectile and +1 pierce",
        "m": {
          "count": 1,
          "pierce": 1,
          "spread": 1.2
        }
      }
    ],
    "ascended": {
      "name": "Furnace Volley",
      "mods": {
        "dmg": 1.8,
        "count": 2,
        "pierce": 2,
        "size": 1.3,
        "spread": 1.1
      }
    }
  },
  {
    "id": "coal-fan",
    "name": "Coal Fan",
    "color": "R",
    "learn": [
      "R"
    ],
    "kind": "cone",
    "desc": "Scorch a wide arc.",
    "params": {
      "cd": 0.7,
      "dmg": 7,
      "count": 7,
      "arc": 0.9,
      "speed": 380,
      "life": 0.42,
      "size": 6,
      "pierce": 1,
      "burn": 1
    },
    "ladder": [
      {
        "t": "+3 shots",
        "m": {
          "count": 3
        }
      },
      {
        "t": "+40% damage",
        "m": {
          "dmg": 1.4
        }
      },
      {
        "t": "+30% range",
        "m": {
          "life": 1.3
        }
      },
      {
        "t": "+3 shots and +1 pierce",
        "m": {
          "count": 3,
          "pierce": 1
        }
      }
    ],
    "ascended": {
      "name": "Cinder Gale",
      "mods": {
        "dmg": 1.7,
        "count": 4,
        "pierce": 1
      }
    }
  },
  {
    "id": "flashstride",
    "name": "Flashstride",
    "color": "R",
    "learn": [
      "R"
    ],
    "kind": "dash",
    "desc": "Dash through a foe for a searing strike.",
    "params": {
      "cd": 0.75,
      "dmg": 18,
      "radius": 120,
      "width": 40,
      "knock": 60
    },
    "ladder": [
      {
        "t": "+40% damage",
        "m": {
          "dmg": 1.4
        }
      },
      {
        "t": "+30% distance",
        "m": {
          "radius": 1.3
        }
      },
      {
        "t": "-25% cooldown",
        "m": {
          "cd": 0.75
        }
      },
      {
        "t": "+60% damage and wider",
        "m": {
          "dmg": 1.6,
          "width": 1.4
        }
      }
    ],
    "ascended": {
      "name": "Scoria Rush",
      "mods": {
        "dmg": 1.9,
        "radius": 1.25,
        "cd": 0.8
      }
    }
  },
  {
    "id": "briar-loop",
    "name": "Briar Loop",
    "color": "G",
    "learn": [
      "G"
    ],
    "kind": "boomerang",
    "desc": "Cut twice with returning thorns.",
    "params": {
      "cd": 0.9,
      "dmg": 10,
      "speed": 330,
      "count": 2,
      "spread": 0.5,
      "radius": 210,
      "size": 6
    },
    "ladder": [
      {
        "t": "+1 boomerang",
        "m": {
          "count": 1
        }
      },
      {
        "t": "+45% damage",
        "m": {
          "dmg": 1.45
        }
      },
      {
        "t": "+30% range",
        "m": {
          "radius": 1.3
        }
      },
      {
        "t": "+1 boomerang and +40% damage",
        "m": {
          "count": 1,
          "dmg": 1.4
        }
      }
    ],
    "ascended": {
      "name": "Thicket Return",
      "mods": {
        "dmg": 1.8,
        "count": 1,
        "radius": 1.2,
        "size": 1.2
      }
    }
  },
  {
    "id": "rootsnare",
    "name": "Rootsnare",
    "color": "G",
    "learn": [
      "G"
    ],
    "kind": "mine",
    "desc": "Plant traps that erupt on contact.",
    "params": {
      "cd": 1.2,
      "dmg": 18,
      "count": 2,
      "radius": 60,
      "dur": 8
    },
    "ladder": [
      {
        "t": "+1 mine",
        "m": {
          "count": 1
        }
      },
      {
        "t": "+50% damage",
        "m": {
          "dmg": 1.5
        }
      },
      {
        "t": "+30% blast radius",
        "m": {
          "radius": 1.3
        }
      },
      {
        "t": "+1 mine and -25% cooldown",
        "m": {
          "count": 1,
          "cd": 0.75
        }
      }
    ],
    "ascended": {
      "name": "Burrfield",
      "mods": {
        "dmg": 1.8,
        "count": 2,
        "radius": 1.25
      }
    }
  },
  {
    "id": "budwatch",
    "name": "Budwatch",
    "color": "G",
    "learn": [
      "G"
    ],
    "kind": "turret",
    "desc": "Grow a seed launcher.",
    "params": {
      "cd": 3.5,
      "dmg": 15,
      "rate": 0.55,
      "dur": 6,
      "count": 1,
      "range": 300,
      "speed": 300,
      "size": 7
    },
    "ladder": [
      {
        "t": "+50% damage",
        "m": {
          "dmg": 1.5
        }
      },
      {
        "t": "Fires 35% faster",
        "m": {
          "rate": 0.74
        }
      },
      {
        "t": "+1 at a time",
        "m": {
          "count": 1
        }
      },
      {
        "t": "+50% duration and +40% damage",
        "m": {
          "dur": 1.5,
          "dmg": 1.4
        }
      }
    ],
    "ascended": {
      "name": "Canopy Sentinels",
      "mods": {
        "dmg": 1.8,
        "count": 1,
        "rate": 0.8
      }
    }
  },
  {
    "id": "flint-sweep",
    "name": "Flint Sweep",
    "color": "C",
    "learn": [
      "C"
    ],
    "kind": "melee",
    "desc": "Sweep a close arc.",
    "params": {
      "cd": 0.5,
      "dmg": 16,
      "radius": 60,
      "arc": 2.13,
      "knock": 90
    },
    "ladder": [
      {
        "t": "+40% damage",
        "m": {
          "dmg": 1.4
        }
      },
      {
        "t": "+25% range",
        "m": {
          "radius": 1.25
        }
      },
      {
        "t": "-25% cooldown",
        "m": {
          "cd": 0.75
        }
      },
      {
        "t": "Hits in 360° and +50% damage",
        "m": {
          "arc": 9,
          "dmg": 1.5
        }
      }
    ],
    "ascended": {
      "name": "Quarry Waltz",
      "mods": {
        "dmg": 1.9,
        "radius": 1.3,
        "arc": 9
      }
    }
  },
  {
    "id": "vaultfall",
    "name": "Vaultfall",
    "color": "C",
    "learn": [
      "C"
    ],
    "kind": "meteor",
    "desc": "Drop heavy crystals on the horde.",
    "params": {
      "cd": 1.4,
      "dmg": 34,
      "count": 2,
      "radius": 54,
      "knock": 80
    },
    "ladder": [
      {
        "t": "+1 meteor",
        "m": {
          "count": 1
        }
      },
      {
        "t": "+45% damage",
        "m": {
          "dmg": 1.45
        }
      },
      {
        "t": "+30% radius",
        "m": {
          "radius": 1.3
        }
      },
      {
        "t": "+2 meteors and -20% cooldown",
        "m": {
          "count": 2,
          "cd": 0.8
        }
      }
    ],
    "ascended": {
      "name": "Geode Rain",
      "mods": {
        "dmg": 1.7,
        "count": 2,
        "radius": 1.2
      }
    }
  },
  {
    "id": "prism-post",
    "name": "Prism Post",
    "color": "C",
    "learn": [
      "C"
    ],
    "kind": "turret",
    "desc": "Raise a prism that fires on its own.",
    "params": {
      "cd": 3.5,
      "dmg": 15,
      "rate": 0.55,
      "dur": 6,
      "count": 1,
      "range": 300,
      "speed": 300,
      "size": 7
    },
    "ladder": [
      {
        "t": "+50% damage",
        "m": {
          "dmg": 1.5
        }
      },
      {
        "t": "Fires 35% faster",
        "m": {
          "rate": 0.74
        }
      },
      {
        "t": "+1 at a time",
        "m": {
          "count": 1
        }
      },
      {
        "t": "+50% duration and +40% damage",
        "m": {
          "dur": 1.5,
          "dmg": 1.4
        }
      }
    ],
    "ascended": {
      "name": "Mirror Bastion",
      "mods": {
        "dmg": 1.8,
        "count": 1,
        "rate": 0.8
      }
    }
  }
];

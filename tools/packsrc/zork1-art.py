#!/usr/bin/env python3
"""Zork I art manifest: what to draw, described in my own words (never the game's text).
    python3 tools/packsrc/zork1-art.py private/rooms-draft.json
Writes public/packs/zork1/art/manifest.json (for tools/art-gen.mjs) and art/index.json
(for the pack builder). Rooms that share a name share a picture unless listed by number."""
import json, os, re, sys
OUT = "public/packs/zork1/art"
BASE = ("Illustration from a 1980s fantasy role-playing game book, gouache painting in muted earthy colours, "
        "soft faded print on slightly yellowed paper, no text, no lettering. ")
STYLES = {"room": BASE + "{subject}",
          "item": BASE + "A single object centred on plain aged parchment, nothing else: {subject}"}
draft = json.load(open(sys.argv[1]))

ROOMS = {  # by room name
 "West of House": "An open field west of a white clapboard house with a boarded-up front door, a small mailbox on a post in the grass, forest behind.",
 "North of House": "The north side of a white clapboard house with boarded windows and no door, a narrow path leading into the trees.",
 "South of House": "The south side of a white clapboard house, all windows boarded up, grass and forest edge.",
 "Behind House": "The back of a white clapboard house with one small window slightly ajar, a path leading east into forest.",
 "Kitchen": "A farmhouse kitchen with a wooden table, a dark staircase leading up, a brick chimney and a small window.",
 "Living Room": "A living room with a large oriental rug in the centre, a glass trophy case, an old sword hanging on the wall and a nailed-shut wooden door with gothic lettering.",
 "Attic": "A dark attic with a table, a coiled rope and rafters, lit by a lantern.",
 "Forest": "A dim forest of large trees in every direction, shafts of light.",
 "Forest Path": "A path winding through a forest past one particularly large climbable tree.",
 "Up a Tree": "View from high in the branches of a large tree, a bird's nest on a branch, forest canopy all around.",
 "Clearing": "A small forest clearing covered with a pile of leaves.",
 "Canyon View": "The top of a great canyon cliff, a river far below and a rainbow in the distance over a waterfall.",
 "Rocky Ledge": "A rocky ledge halfway down a canyon wall.",
 "Canyon Bottom": "The bottom of a canyon beside a rushing river, cliffs towering above.",
 "End of Rainbow": "A small rocky beach by a river where a shimmering rainbow touches the ground.",
 "On the Rainbow": "Standing on top of a solid rainbow arching over a waterfall gorge.",
 "Aragain Falls": "The top of a huge waterfall with a rainbow crossing the gorge.",
 "Stone Barrow": "A huge ancient stone barrow with a massive stone door in a hillside.",
 "Cellar": "A dark damp cellar with a narrow passage, a steep metal ramp and stairs up to a trap door.",
 "The Troll Room": "A small underground room with passages east and south, bloodstains and deep axe scratches on the walls.",
 "East of Chasm": "The east edge of a bottomless underground chasm, a narrow passage.",
 "Gallery": "An underground art gallery, mostly stripped bare, one fine painting on the wall.",
 "Studio": "An artist's studio underground splattered with paint, a fireplace chimney in the wall.",
 "East-West Passage": "A narrow underground east-west passage with a stairway leading down.",
 "Round Room": "A circular stone underground room with passages leading off in all directions.",
 "North-South Passage": "A high underground north-south passage.",
 "Chasm": "A deep underground chasm running southwest to northeast, a path along the rim.",
 "Deep Canyon": "The south edge of a deep underground canyon, the roar of water below.",
 "Loud Room": "A large underground room with a ceiling too high to see, deafening with the roar of water, a platinum bar on the ground.",
 "Damp Cave": "A damp cave narrowing to a crack.",
 "Reservoir South": "The south shore of a huge underground reservoir, dark water.",
 "Reservoir": "The muddy bed of a drained underground reservoir.",
 "Reservoir North": "The north shore of a huge underground reservoir, a slimy stairway.",
 "Stream View": "Beside a gently flowing underground stream.",
 "Stream": "On a quiet underground stream in a small boat.",
 "Dam": "The top of a great concrete underground dam with a control panel and a large metal bolt.",
 "Dam Lobby": "A waiting room of a dam visitor centre, with brochures and matchbooks.",
 "Maintenance Room": "A maintenance room with a row of coloured buttons, tool chests and a leaking pipe.",
 "Dam Base": "The base of a towering dam beside a river.",
 "Narrow Passage": "A long narrow underground passage.",
 "Mirror Room": "A large square underground room with an enormous mirror filling one wall.",
 "Winding Passage": "A winding underground passage.",
 "Cave": "A small cave with a dark staircase leading down.",
 "Twisting Passage": "A twisting underground passage.",
 "Cold Passage": "A cold damp underground corridor.",
 "Slide Room": "A small chamber with a steep metal slide twisting downward.",
 "Engravings Cave": "A cave whose wall is covered with ancient engravings.",
 "Atlantis Room": "An ancient underwater-themed room, long submerged, with a crystal trident.",
 "Dome Room": "The rim of a vast dome, a wooden railing around a dark pit far below.",
 "Torch Room": "A large room with a white marble pedestal holding a flaming torch.",
 "Temple": "The north end of a large underground temple, prayers inscribed on the wall.",
 "Egyptian Room": "A room like an Egyptian tomb with a gold coffin.",
 "Altar": "The south end of a temple with an altar, candles and a black book.",
 "Entrance to Hades": "The gateway to the underworld, a crowd of evil spirits barring the way.",
 "Land of the Dead": "A desolate land of the dead with heaps of bones and a crystal skull.",
 "Mine Entrance": "The entrance to an abandoned coal mine, timbered tunnel.",
 "Squeaky Room": "A small room echoing with squeaks from a passage.",
 "Bat Room": "A cave with a giant vampire bat hanging from the ceiling.",
 "Shaft Room": "A large room with a shaft in the floor and a basket hanging on a chain.",
 "Smelly Room": "A small room with a foul smell rising from a hole in the floor.",
 "Gas Room": "A small room that reeks of coal gas.",
 "Coal Mine": "A branching non-descript coal mine tunnel.",
 "Ladder Top": "The top of a rickety wooden ladder in a mine.",
 "Ladder Bottom": "The bottom of a rickety wooden ladder in a mine.",
 "Timber Room": "A mine room with broken timbers and a narrow crawlway.",
 "Drafty Room": "A small drafty room at the bottom of a shaft, a basket on a chain.",
 "Machine Room": "A large cold room with a strange machine like a clothes dryer with a lid and a switch.",
 "Maze": "A maze of twisty little underground passages, all alike.",
 "Dead End": "A dead end in a rock passage.",
 "Grating Room": "A small underground room below a locked iron grating in the ceiling.",
 "Cyclops Room": "A room with a staircase, guarded by a huge hungry one-eyed cyclops.",
 "Strange Passage": "A long strange passage.",
 "Treasure Room": "A thief's lair: a large room piled with stolen treasures.",
 "Frigid River": "A fast cold river between high cliffs, seen from a small inflatable boat.",
 "White Cliffs Beach": "A narrow beach at the foot of white cliffs beside a river.",
 "Sandy Beach": "A large sandy beach beside a river.",
 "Sandy Cave": "A sand-filled cave.",
 "Shore": "The river shore just above a great waterfall.",
}
VARIANTS = [  # (room name, key, what to draw, condition); most specific first
 ("Living Room", "trapdoor-open", "A living room with an oriental rug pushed aside, an open trap door in the floor showing a dark staircase down, a glass trophy case.", {"open": "trap-door"}),
 ("Living Room", "rug-moved", "A living room with an oriental rug pushed aside revealing a closed wooden trap door in the floor, a glass trophy case.", {"not": {"attr": ["trap-door", 7]}}),
 ("Kitchen", "window-open", "A farmhouse kitchen with a wooden table, a dark staircase leading up, a brick chimney and a small window wide open.", {"open": "kitchen-window"}),
 ("Behind House", "window-open", "The back of a white clapboard house with one small window wide open, a path leading east into forest.", {"open": "kitchen-window"}),
 ("West of House", "mailbox-open", "An open field west of a white clapboard house with a boarded-up front door, a small mailbox on a post with its door hanging open, forest behind.", {"open": "mailbox"}),
 ("The Troll Room", "troll", "A small underground room where a nasty-looking troll brandishing a bloody axe blocks the passages.", {"in": ["troll", "troll-room"]}),
 ("Cyclops Room", "empty", "A room with a staircase and a huge cyclops-shaped hole smashed through the wall.", {"not": {"in": ["cyclops", "cyclops-room"]}}),
 ("Up a Tree", "no-egg", "View from high in the branches of a large tree, an empty bird's nest on a branch, forest canopy all around.", {"not": {"in": ["egg", "nest"]}}),
 ("Loud Room", "no-bar", "A large underground room with a ceiling too high to see, deafening with the roar of water.", {"not": {"in": ["platinum-bar", "loud-room"]}}),
]
ITEMS = {  # by object number: (id, what to draw)
 10: ("jade-figurine", "an exquisite jade figurine"), 12: ("torch", "a flaming ivory torch"), 14: ("lunch", "a hot pepper sandwich wrapped in paper"),
 17: ("matchbook", "a matchbook"), 23: ("trident", "a crystal trident"), 24: ("map", "an ancient parchment map of a forest"),
 26: ("candles", "a pair of candles"), 36: ("axe", "a bloody battle axe"), 41: ("manual", "a small paper owner's manual booklet"),
 58: ("rope", "a large coil of rope"), 60: ("coal", "a small pile of coal"), 68: ("punctured-boat", "a punctured, deflated rubber boat"),
 76: ("leaflet", "a folded printed leaflet"), 80: ("canary", "a golden clockwork canary"), 83: ("bell", "a small brass bell"),
 91: ("burned-out-lantern", "a burned-out, useless old lantern"), 92: ("painting", "a beautiful oil painting in a frame"),
 96: ("skeleton-key", "an old skeleton key"), 97: ("bag-of-coins", "an old leather bag bulging with coins"), 99: ("sack", "an elongated brown paper sack"),
 105: ("egg", "a large jewel-encrusted golden egg"), 109: ("pump", "a small hand-held air pump"), 114: ("screwdriver", "a screwdriver"),
 115: ("broken-egg", "a smashed jewel-encrusted golden egg"), 119: ("emerald", "a large emerald"), 126: ("scarab", "a beautiful jeweled scarab"),
 132: ("shovel", "a shovel"), 133: ("bauble", "a beautiful brass bauble"), 135: ("nest", "a bird's nest"), 136: ("gunk", "a blob of viscous gunk from a tube"),
 138: ("bottle", "a clear glass bottle"), 140: ("skull", "a crystal skull"), 142: ("slag", "a small lump of black vitreous slag"),
 146: ("lantern", "a battery-powered brass lantern, unlit"), 149: ("broken-canary", "a broken golden clockwork canary"), 154: ("pot-of-gold", "a pot of gold coins"),
 157: ("leaves", "a pile of autumn leaves"), 163: ("broken-lantern", "a smashed brass lantern"), 165: ("nasty-knife", "a nasty-looking knife"),
 179: ("coffin", "a solid gold coffin, Egyptian style"), 180: ("label", "a small tan paper label"), 181: ("timber", "a broken wooden timber"),
 185: ("buoy", "a red river buoy"), 186: ("water", "a splash of clear water"), 192: ("diamond", "a huge sparkling diamond"),
 195: ("tube", "a tube like a toothpaste tube"), 196: ("black-book", "a large black book"), 201: ("platinum-bar", "a large bar of platinum"),
 204: ("sceptre", "an ornamented royal sceptre"), 208: ("boat", "an inflated rubber raft boat"), 214: ("bracelet", "a sapphire-encrusted bracelet"),
 215: ("guidebook", "a tourist guidebook"), 217: ("garlic", "a clove of garlic"), 219: ("plastic", "a folded pile of plastic with a valve, a deflated boat"),
 227: ("sword", "an elvish sword of great antiquity"), 229: ("trunk", "a trunk overflowing with jewels"), 232: ("rusty-knife", "a rusty knife"),
 236: ("wrench", "a wrench"), 242: ("chalice", "a silver chalice"), 246: ("stiletto", "a vicious stiletto dagger"),
 230: ("mailbox", "a small mailbox on a post"), 197: ("trophy-case", "a glass-fronted wooden trophy case"), 169: ("kitchen-table", "a plain wooden kitchen table"),
 150: ("troll", "A creature: a nasty-looking troll brandishing a bloody axe"), 164: ("thief", "A creature: a lean, suspicious-looking thief carrying a large bag and a stiletto"),
 199: ("cyclops", "A creature: a huge hungry one-eyed cyclops"), 70: ("bat", "A creature: a giant vampire bat holding its nose"),
 211: ("ghosts", "A creature: a host of jeering evil spirits"),
}
EXTRA = [("objects/lantern-lit.webp", "item", "a battery-powered brass lantern, glowing brightly", "objects/lantern.webp")]

slug = lambda s: re.sub(r"[^a-z0-9]+", "-", s.lower().replace("the ", "")).strip("-")
images, rooms, objects, variants = [], {}, {}, {}
for name, prompt in ROOMS.items():
    out = f"rooms/{slug(name)}.webp"; images.append({"out": out, "size": "room", "prompt": prompt})
    for k, r in draft.items():
        if r["name"] == name: rooms[k] = out
for name, key, prompt, cond in VARIANTS:
    out = f"rooms/{slug(name)}-{key}.webp"
    images.append({"out": out, "size": "room", "prompt": prompt, "seedOf": f"rooms/{slug(name)}.webp"})
    for k, r in draft.items():
        if r["name"] == name: variants.setdefault(k, []).append({"when": cond, "art": out})
for n, (oid, prompt) in ITEMS.items():
    out = f"{'creatures' if prompt.startswith('A creature') else 'objects'}/{oid}.webp"
    images.append({"out": out, "size": "item", "prompt": prompt}); objects[str(n)] = {"id": oid, "art": out}
for out, size, prompt, seed_of in EXTRA: images.append({"out": out, "size": size, "prompt": prompt, "seedOf": seed_of})
missing = sorted({r["name"] for r in draft.values()} - set(ROOMS))
if missing: print("rooms with no picture:", missing)
os.makedirs(OUT, exist_ok=True)
json.dump({"styles": STYLES, "images": images}, open(f"{OUT}/manifest.json", "w"), indent=1)
json.dump({"rooms": rooms, "objects": objects, "variants": variants}, open(f"{OUT}/index.json", "w"), indent=1)
print(len(images), "images")

#!/usr/bin/env python3
"""Zork I art manifest: what to draw, described in my own words (never the game's text).
    python3 tools/packsrc/zork1-art.py private/rooms-draft.json
Writes public/packs/zork1/art/manifest.json (for tools/art-gen.mjs) and art/index.json
(for the pack builder). Rooms that share a name share a picture unless listed by number."""
import json, os, re, sys
OUT = "public/packs/zork1/art"
# The subject comes first and nothing is phrased as "no X": the generator draws whatever is
# named, wanted or not. Unwanted things go in the negative prompt instead.
LOOK = "1980s fantasy role-playing game illustration, gouache painting, muted earthy colours, aged and slightly faded"
STYLES = {"room": "{subject} Empty scene, wide view, " + LOOK + ".",
          "item": "{subject}. A single object alone on a plain dark brown backdrop, still life, " + LOOK + "."}
NEGATIVE = {"room": "people, person, figure, crowd, text, lettering, caption, frame, border",
            "under": "window, windows, daylight, sky, sunlight, trees, people, person, figure, text, lettering, frame, border",
            "item": "person, hands, face, text, writing, book, page, paper, document, frame, room, furniture"}
STYLES["under"] = "{subject} Deep underground, windowless, lit only by lantern light, darkness beyond. Empty scene, wide view, " + LOOK + "."
# Everything not listed here is under the ground: those pictures must never show a window or the sky.
ABOVE = {"West of House", "North of House", "South of House", "Behind House", "Kitchen", "Living Room", "Attic", "Forest", "Forest Path",
         "Up a Tree", "Clearing", "Canyon View", "Rocky Ledge", "Canyon Bottom", "End of Rainbow", "On the Rainbow", "Aragain Falls",
         "Stone Barrow", "Dam", "Dam Base", "Dam Lobby", "Frigid River", "White Cliffs Beach", "Sandy Beach", "Shore", "Reservoir South",
         "Reservoir", "Reservoir North", "Stream View", "Stream"}
draft = json.load(open(sys.argv[1]))

ROOMS = {  # by room name
 "West of House": "An open field west of a big bright white painted wooden colonial house with a boarded-up front door, a small mailbox on a post in the grass, forest behind.",
 "North of House": "The north side of a big bright white painted wooden colonial house with boarded windows and no door, a narrow path leading into the trees.",
 "South of House": "The south side of a big bright white painted wooden colonial house, all windows boarded up, grass and forest edge.",
 "Behind House": "The back of a big bright white painted wooden colonial house with one small window slightly ajar, a path leading east into forest.",
 "Kitchen": "A farmhouse kitchen with a wooden table, a dark staircase leading up, a brick chimney and a small window.",
 "Living Room": "A living room with a large oriental rug in the centre, a glass trophy case, an old sword hanging on the wall and a nailed-shut wooden door with gothic lettering.",
 "Attic": "A dark attic with a table, a coiled rope and rafters, lit by a lantern.",
 "Forest": "A dim forest of large trees in every direction, shafts of light.",
 "Forest Path": "A path winding through a forest past one particularly large climbable tree.",
 "Up a Tree": "View from high in the branches of a large tree, a bird's nest on a branch, forest canopy all around.",
 "Clearing": "A small sunny forest clearing, the ground covered by a big pile of fallen leaves.",
 "Canyon View": "The top of a great canyon cliff, a river far below and a rainbow in the distance over a waterfall.",
 "Rocky Ledge": "A rocky ledge halfway down a canyon wall.",
 "Canyon Bottom": "The bottom of a canyon beside a rushing river, cliffs towering above.",
 "End of Rainbow": "A bright rainbow arching down to touch a small rocky river beach.",
 "On the Rainbow": "Standing on top of a solid rainbow arching over a waterfall gorge.",
 "Aragain Falls": "The top of a huge waterfall with a rainbow crossing the gorge.",
 "Stone Barrow": "A huge ancient stone barrow with a massive stone door in a hillside.",
 "Cellar": "A dark damp cellar with a narrow passage, a steep metal ramp and stairs up to a trap door.",
 "The Troll Room": "A small underground room with passages east and south, bloodstains and deep axe scratches on the walls.",
 "East of Chasm": "The east edge of a bottomless underground chasm, a narrow passage.",
 "Gallery": "A stone-walled underground hall with empty picture hooks and one fine framed painting hanging on the wall.",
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
 "Dam": "The top of a great concrete dam holding back dark water, a control panel with a large metal bolt.",
 "Dam Lobby": "A waiting room of a dam visitor centre, with brochures and matchbooks.",
 "Maintenance Room": "A maintenance room with a row of coloured buttons, tool chests and a leaking pipe.",
 "Dam Base": "The base of a towering dam beside a river.",
 "Narrow Passage": "A long narrow underground passage.",
 "Mirror Room": "An enormous mirror in an ornate frame filling the whole wall of a square stone chamber.",
 "Winding Passage": "A winding underground passage.",
 "Cave": "A small cave with a dark staircase leading down.",
 "Twisting Passage": "A twisting underground passage.",
 "Cold Passage": "A cold damp underground corridor.",
 "Slide Room": "A small stone chamber with a steep metal chute sloping down into a dark hole in the floor.",
 "Engravings Cave": "A cave whose wall is covered with ancient engravings.",
 "Atlantis Room": "An ancient underwater-themed room, long submerged, with a crystal trident.",
 "Dome Room": "A wooden railing around the edge of a huge dark pit beneath a vast stone dome.",
 "Torch Room": "A large room with a white marble pedestal holding a flaming torch.",
 "Temple": "The north end of a large underground temple, prayers inscribed on the wall.",
 "Egyptian Room": "A room like an Egyptian tomb with a gold coffin.",
 "Altar": "The south end of a temple with an altar, candles and a black book.",
 "Entrance to Hades": "The gateway to the underworld, a crowd of evil spirits barring the way.",
 "Land of the Dead": "A desolate land of the dead with heaps of bones and a crystal skull.",
 "Mine Entrance": "The entrance to an abandoned coal mine, timbered tunnel.",
 "Squeaky Room": "A small room echoing with squeaks from a passage.",
 "Bat Room": "A dark cave with a giant bat hanging upside down from the ceiling.",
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
 "Strange Passage": "A long narrow stone tunnel.",
 "Treasure Room": "A thief's lair: a large room piled with stolen treasures.",
 "Frigid River": "A fast cold river between high cliffs, seen from a small inflatable boat.",
 "White Cliffs Beach": "A narrow beach at the foot of white cliffs beside a river.",
 "Sandy Beach": "A large sandy beach beside a river.",
 "Sandy Cave": "A sand-filled cave.",
 "Shore": "A rocky river bank just above the brink of a great waterfall.",
}
VARIANTS = [  # (room name, key, what to draw, condition); most specific first
 ("Living Room", "trapdoor-open", "A living room with an oriental rug pushed aside, an open trap door in the floor showing a dark staircase down, a glass trophy case.", {"open": "trap-door"}),
 ("Living Room", "rug-moved", "A living room with an oriental rug pushed aside revealing a closed wooden trap door in the floor, a glass trophy case.", {"not": {"attr": ["trap-door", 7]}}),
 ("Kitchen", "window-open", "A farmhouse kitchen with a wooden table, a dark staircase leading up, a brick chimney and a small window wide open.", {"open": "kitchen-window"}),
 ("Behind House", "window-open", "The back of a big bright white painted wooden colonial house with one small window wide open, a path leading east into forest.", {"open": "kitchen-window"}),
 ("West of House", "mailbox-open", "An open field west of a big bright white painted wooden colonial house with a boarded-up front door, a small mailbox on a post with its door hanging open, forest behind.", {"open": "mailbox"}),
 ("The Troll Room", "troll", "A small underground room where a nasty-looking troll brandishing a bloody axe blocks the passages.", {"in": ["troll", "troll-room"]}),
 ("Cyclops Room", "empty", "A room with a staircase and a huge cyclops-shaped hole smashed through the wall.", {"not": {"in": ["cyclops", "cyclops-room"]}}),
 ("Up a Tree", "no-egg", "View from high in the branches of a large tree, an empty bird's nest on a branch, forest canopy all around.", {"not": {"in": ["egg", "nest"]}}),
 ("Loud Room", "no-bar", "A large underground room with a ceiling too high to see, deafening with the roar of water.", {"not": {"in": ["platinum-bar", "loud-room"]}}),
]
ITEMS = {  # by object number: (id, what to draw)
 10: ("jade-figurine", "an exquisite jade figurine"), 12: ("torch", "an ivory torch, a carved white handle with a flame burning at the top"), 14: ("lunch", "a sandwich"),
 17: ("matchbook", "a small book of paper matches"), 23: ("trident", "a three-pronged trident fork made of clear crystal"), 24: ("map", "an ancient parchment map of a forest"),
 26: ("candles", "a pair of candles"), 36: ("axe", "a bloody battle axe"), 41: ("manual", "a small paper owner's manual booklet"),
 58: ("rope", "a large coil of rope"), 60: ("coal", "a small pile of coal"), 68: ("punctured-boat", "a flat, deflated rubber dinghy lying crumpled on the ground"),
 76: ("leaflet", "a folded advertising flyer"), 80: ("canary", "a golden clockwork canary"), 83: ("bell", "a small brass bell"),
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
    out = f"rooms/{slug(name)}.webp"; images.append({"out": out, "size": "room" if name in ABOVE else "under", "prompt": prompt})
    for k, r in draft.items():
        if r["name"] == name: rooms[k] = out
for name, key, prompt, cond in VARIANTS:
    out = f"rooms/{slug(name)}-{key}.webp"
    images.append({"out": out, "size": "room" if name in ABOVE else "under", "prompt": prompt, "seedOf": f"rooms/{slug(name)}.webp"})
    for k, r in draft.items():
        if r["name"] == name: variants.setdefault(k, []).append({"when": cond, "art": out})
for n, (oid, prompt) in ITEMS.items():
    out = f"{'creatures' if prompt.startswith('A creature') else 'objects'}/{oid}.webp"
    images.append({"out": out, "size": "item", "prompt": prompt}); objects[str(n)] = {"id": oid, "art": out}
for out, size, prompt, seed_of in EXTRA: images.append({"out": out, "size": size, "prompt": prompt, "seedOf": seed_of})
missing = sorted({r["name"] for r in draft.values()} - set(ROOMS))
if missing: print("rooms with no picture:", missing)
os.makedirs(OUT, exist_ok=True)
# Plainer wording for pictures that came out wrong on review, keyed by file.
AGAIN = {
 "rooms/west-of-house.webp": "A big white wooden house seen from its front lawn, the front door boarded up with planks, a small mailbox on a post in the foreground.",
 "rooms/west-of-house-mailbox-open.webp": "A big white wooden house seen from its front lawn, the front door boarded up with planks, a small mailbox on a post in the foreground with its door hanging open.",
 "rooms/on-rainbow.webp": "A huge bright rainbow arching like a bridge across a river gorge beside a waterfall, seen from on top of the rainbow.",
 "rooms/cellar.webp": "A dark damp stone cellar, a steep metal ramp rising on one side and wooden stairs up to a trap door in the ceiling.",
 "rooms/gallery.webp": "A stone hall with bare walls and empty picture hooks, one fine framed oil painting hanging in the middle.",
 "rooms/north-south-passage.webp": "A high narrow stone tunnel running straight ahead.",
 "rooms/chasm.webp": "A narrow path along the rim of a bottomless black chasm inside a cavern.",
 "rooms/dome-room.webp": "A wooden railing at the edge of a huge dark pit, a stone dome overhead.",
 "rooms/squeaky-room.webp": "A small bare stone room with a low ceiling.",
 "rooms/bat-room.webp": "A cave ceiling with one giant bat hanging upside down, wings folded.",
 "rooms/living-room-trapdoor-open.webp": "A square open trap door in a wooden floor, dark stairs leading down, a rolled-up rug beside it, in a living room.",
 "objects/trident.webp": "a crystal pitchfork with three prongs", "objects/punctured-boat.webp": "a heap of crumpled grey plastic sheeting",
 "objects/plastic.webp": "a folded pile of grey plastic sheeting with a valve", "objects/leaflet.webp": "a small folded pamphlet",
 "objects/canary.webp": "a golden mechanical toy songbird", "objects/broken-canary.webp": "a smashed golden mechanical toy songbird, springs and gears spilling out",
 "objects/burned-out-lantern.webp": "an unlit dark brass lantern, cold and dead", "objects/broken-lantern.webp": "a smashed brass lantern with broken glass, unlit",
 "objects/screwdriver.webp": "a screwdriver", "objects/buoy.webp": "a red floating marker buoy", "objects/black-book.webp": "a closed black leather prayer book",
 "objects/platinum-bar.webp": "a shiny silver-white platinum ingot", "objects/wrench.webp": "a steel spanner",
}
AGAIN.update({
 "objects/trident.webp": "Poseidon's trident made of clear glass", "objects/canary.webp": "a small golden statue of a songbird",
 "objects/burned-out-lantern.webp": "a dark brass lantern, extinguished, its glass black with soot",
 "objects/broken-lantern.webp": "a dented brass lantern lying on its side, glass shattered, dark",
 "objects/screwdriver.webp": "a single screwdriver with a wooden handle", "objects/buoy.webp": "a round red buoy floating on water",
 "objects/wrench.webp": "a single steel wrench", "objects/matchbook.webp": "a small cardboard book of matches",
 "objects/bracelet.webp": "a silver bracelet set with blue sapphires",
 "rooms/gallery.webp": "A fine framed oil painting of a landscape hanging alone on a bare stone wall.",
 "rooms/chasm.webp": "A bottomless black crack splitting the floor of a cavern, a narrow ledge beside it.",
 "rooms/dome-room.webp": "Looking down over a wooden railing into a vast dark circular pit.",
 "rooms/living-room-trapdoor-open.webp": "An open trap door in a wooden floor, a square hole with stairs going down into darkness, close view.",
})
missing = set(AGAIN) - {im["out"] for im in images}
assert not missing, missing
for im in images: im["prompt"] = AGAIN.get(im["out"], im["prompt"])
for im in images: im["label"] = im["out"].split("/")[-1].replace(".webp", "")
json.dump({"styles": STYLES, "negative": NEGATIVE, "images": images}, open(f"{OUT}/manifest.json", "w"), indent=1)
json.dump({"rooms": rooms, "objects": objects, "variants": variants}, open(f"{OUT}/index.json", "w"), indent=1)
print(len(images), "images")

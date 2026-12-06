#!/usr/bin/env python3
"""One-off: assemble packs/zork1/pack.json from the layout draft plus curated entries.
After this first run the pack is edited by hand; rerun only to rebuild from scratch.
    python3 tools/build-zork1-pack.py private/rooms-draft.json > public/packs/zork1/pack.json
"""
import codecs, json, sys

draft = json.load(open(sys.argv[1]))
rot = lambda s: codecs.encode(s, "rot13")

SURFACE_HOUSE = {"27", "75", "187"}
UNDER_CURATED = {"33", "127"}
H = lambda x: {"use": "house", "x": x}
curated_rooms = {
    "64": {"region": "fields", "art": "rooms/west-of-house.svg"},
    "137": {"region": "fields", "scene": {"backdrop": "field", "items": ["far-hills", "clouds", "pines", H(118), "road", "grass"]}},
    "209": {"region": "fields", "scene": {"backdrop": "field", "items": ["far-hills", "sun", {"use": "pines", "x": 66}, H(204), "grass"]}},
    "85": {"region": "fields", "scene": {"backdrop": "field", "items": ["far-hills", "clouds", {"use": "pine", "x": 40}, {"use": "pine", "x": 286, "s": 1.15}, H(160), "grass"], "sky": "day"}},
    "27": {"region": "house", "scene": {"backdrop": "room", "items": ["window", "chimney", "table"]}},
    "75": {"region": "house", "scene": {"backdrop": "room", "items": [{"use": "door", "x": 88}, "case", "rug"]}},
    "187": {"region": "house", "scene": {"backdrop": "room", "items": ["crates", {"use": "table", "x": 210}]}},
    "33": {"region": "underground", "scene": {"backdrop": "stone", "items": ["stairs", "crates"]}},
    "244": {"region": "wilds", "scene": {"backdrop": "field", "items": ["far-hills", "rocks", {"use": "rocks", "x": 220, "s": 1.6}, "grass"], "sky": "dusk"}},
    "22": {"region": "wilds", "scene": {"backdrop": "sky", "items": ["far-hills", "sun", "canyon"]}},
    "21": {"region": "wilds", "scene": {"backdrop": "sky", "items": ["far-hills", "canyon", "cliff"]}},
    "74": {"region": "wilds", "scene": {"backdrop": "sky", "items": ["canyon", "rocks"], "sky": "day"}},
    "125": {"region": "wilds", "scene": {"backdrop": "water", "items": ["far-hills", "rainbow", "rocks"], "sky": "day"}},
    "202": {"region": "wilds", "scene": {"backdrop": "water", "items": ["far-hills", "rainbow"], "sky": "day"}},
    "47": {"region": "wilds", "scene": {"backdrop": "water", "items": ["far-hills", "rainbow", "falls"], "sky": "day"}},
    "5": {"region": "forest", "scene": {"backdrop": "forest", "items": [{"use": "oak", "x": 160, "y": 210, "s": 2.4}]}},
}
rooms = {}
for k, r in draft.items():
    entry = {"id": r["id"], "name": r["name"]}
    if r["map"]:
        entry["map"] = r["map"]
    else:
        entry["map"] = None
    layer = (r["map"] or {}).get("layer")
    if k in curated_rooms:
        entry.update(curated_rooms[k])
    elif layer == "surface":
        entry.setdefault("region", "forest" if r["name"] in ("Forest", "Forest Path", "Clearing", "Up a Tree") else "wilds")
    else:
        entry.setdefault("region", layer or "underground")
    rooms[k] = entry

O = lambda id, name, kind, **kw: (id, dict(id=id, name=name, kind=kind, **kw))
objects = dict([
    ("230",) + O("mailbox", "small mailbox", "container", art="objects/mailbox.svg",
                 caption="A dented tin mailbox on a post. The flag is down.")[1:],
    ("76",) + O("leaflet", "leaflet", "item", art="objects/leaflet.svg",
                caption="A folded leaflet, printed in a hurry and in earnest.")[1:],
    ("121",) + O("front-door", "door", "door", title="Front door", hidden=True)[1:],
    ("65",) + O("white-house", "white house", "scenery", hidden=True)[1:],
    ("243",) + O("kitchen-window", "kitchen window", "door", hidden=True)[1:],
    ("169",) + O("kitchen-table", "kitchen table", "container", caption="Scrubbed pine, with a sack and a bottle on it.")[1:],
    ("99",) + O("sack", "brown sack", "container", art="objects/sack.svg", caption="An elongated paper sack. Something in it smells of hot peppers.")[1:],
    ("138",) + O("bottle", "glass bottle", "container", art="objects/bottle.svg", caption="A clear bottle with a stopper.")[1:],
    ("186",) + O("water", "quantity of water", "item", title="Water")[1:],
    ("14",) + O("lunch", "lunch", "item", art="objects/lunch.svg")[1:],
    ("217",) + O("garlic", "clove of garlic", "item", art="objects/garlic.svg")[1:],
    ("146",) + O("lantern", "brass lantern", "item", art="objects/lantern.svg",
                 caption="Battery-powered, brass, dependable. For now.",
                 variants=[{"when": {"attr": ["lantern", 19]}, "art": "objects/lantern-lit.svg", "caption": "Lit, and throwing a warm circle around you."}])[1:],
    ("227",) + O("sword", "sword", "item", art="objects/sword.svg",
                 caption="An elvish blade of great age. It glows faintly blue when danger is near.")[1:],
    ("55",) + O("rug", "carpet", "scenery", title="Oriental rug", caption="A large, heavy rug. It sits a little high in the middle.")[1:],
    ("240",) + O("trap-door", "trap door", "door", title="Trap door")[1:],
    ("197",) + O("trophy-case", "trophy case", "container", art="objects/trophy-case.svg",
                 caption="Glass-fronted and empty. It looks made to be filled.")[1:],
    ("100",) + O("wooden-door", "wooden door", "door", title="Wooden door", caption="Gothic lettering, nailed shut.")[1:],
    ("58",) + O("rope", "rope", "item", art="objects/rope.svg")[1:],
    ("165",) + O("knife", "nasty knife", "item")[1:],
    ("150",) + O("troll", "troll", "creature", art="creatures/troll.svg",
                 caption="A brutish troll blocking the way, axe in hand.",
                 stats=[{"label": "Strength", "source": {"prop": 7, "signed": True}, "max": 2,
                         "hint": "Wounds reduce it; at zero the troll is out of the fight."}])[1:],
    ("36",) + O("axe", "bloody axe", "item", title="Bloody axe")[1:],
    ("164",) + O("thief", "thief", "creature", art="creatures/thief.svg",
                 caption="A lean figure with a bag and a long stiletto, watching you more than you'd like.",
                 stats=[{"label": "Strength", "source": {"prop": 7, "signed": True}, "max": 5}])[1:],
    ("199",) + O("cyclops", "cyclops", "creature", art="creatures/cyclops.svg",
                 caption="A one-eyed giant with an appetite.")[1:],
    ("70",) + O("bat", "bat", "creature", art="creatures/bat.svg")[1:],
    ("211",) + O("ghosts", "number of ghosts", "creature", title="Spirits")[1:],
    ("105",) + O("egg", "jewel-encrusted egg", "treasure", art="objects/egg.svg")[1:],
    ("135",) + O("nest", "bird's nest", "container")[1:],
    ("5000",) + O("_unused", "_", "item")[1:],
])
del objects["5000"]
# Global and local-global scenery the game never lists in a room.
for n, name in [("1", "forest"), ("43", "chimney"), ("29", "grating"), ("107", "tree"), ("177", "stairs"),
                ("213", "boarded window"), ("77", "board"), ("98", "cliff"), ("226", "river"), ("59", "rainbow")]:
    objects.setdefault(n, {"id": name.replace(" ", "-"), "name": name, "kind": "scenery", "hidden": True})

# ---- generated artwork: every room and object the art manifest covers ----
import subprocess, glob, os
art = json.load(open("public/packs/zork1/art/index.json"))
node = (glob.glob(".tools/node-v26*/bin/node") + ["node"])[0]
names = {}
for line in subprocess.run([node, "tools/zdump.ts", "public/stories/zork1.z3"], capture_output=True, text=True).stdout.split("\n")[1:]:
    f = line.split("\t")
    if len(f) > 1: names[f[0]] = f[1].strip('"')
for k, r in rooms.items():
    if k in art["rooms"]: r["art"] = art["rooms"][k]
    if k in art["variants"]: r["variants"] = art["variants"][k]
CONTAINERS = {"230", "197", "169", "99", "138", "135", "179", "195", "185"}
for n, o in art["objects"].items():
    kind = "creature" if o["art"].startswith("creatures/") else "container" if n in CONTAINERS else "item"
    if n in objects: objects[n]["art"] = o["art"]
    else: objects[n] = {"id": o["id"], "name": names[n], "kind": kind, "art": o["art"]}
objects["146"]["variants"] = [{"when": {"attr": ["lantern", 19]}, "art": "objects/lantern-lit.webp"}]
for o in objects.values():
    if o.get("art", "").endswith(".svg"): del o["art"]

hints = {"sections": [
    {"id": "house", "title": "The White House", "questions": [
        {"id": "into-house", "q": "How do I get into the house?",
         "when": {"visited": "west-of-house"}, "done": {"visited": "kitchen"},
         "clues": ["The front door is not the only way in.",
                   "Walk all the way around the house and examine what you find.",
                   "Behind the house, one window is not quite closed.",
                   "Behind House: OPEN WINDOW, then WEST."]},
        {"id": "leaflet", "q": "Is the leaflet important?",
         "when": {"seen": "leaflet"},
         "clues": ["Read it.", "It's a welcome note and nothing more. Take it or leave it."]},
        {"id": "light", "q": "Is there anything in the house I should take?",
         "when": {"visited": "living-room"}, "done": {"carrying": "lantern"},
         "clues": ["You'll be going somewhere dark before long.",
                   "Something brass in the living room gives light.",
                   "TAKE LANTERN. Turn it on only when you need it: TURN ON LAMP."]},
        {"id": "down", "q": "Where does the adventure go from here?",
         "when": {"visited": "living-room"}, "done": {"visited": "cellar"},
         "clues": ["Downward.",
                   "The rug in the living room sits a little high in the middle.",
                   "MOVE RUG reveals a trap door.",
                   "OPEN TRAP DOOR, light your lamp, and go DOWN."]},
        {"id": "case", "q": "What is the trophy case for?",
         "when": {"seen": "trophy-case"},
         "clues": ["It is empty for a reason.",
                   "Treasures you find score points when you put them in the case.",
                   "Filling the case is how you win the game."]},
    ]},
    {"id": "forest", "title": "The Forest", "questions": [
        {"id": "tree", "q": "Is there anything in the forest worth finding?",
         "when": {"visited": "forest-path"}, "done": {"seen": "egg"},
         "clues": ["Look up.", "The forest path has one climbable tree.",
                   "CLIMB TREE. Handle what you find there gently: you can't open it yourself without breaking it."]},
    ]},
    {"id": "troll", "title": "The Troll", "questions": [
        {"id": "troll", "q": "The troll won't let me past. What do I do?",
         "when": {"seen": "troll"}, "done": {"not": {"in": ["troll", "troll-room"]}},
         "clues": ["There's no talking your way past him.",
                   "You need a weapon, and there's a good one in the house.",
                   "ATTACK TROLL WITH SWORD, as many times as it takes. Fights are random: save first."]},
    ]},
]}
for sec in hints["sections"]:
    for q in sec["questions"]:
        q["clues"] = [rot(c) for c in q["clues"]]

pack = {
    "format": "mif-pack/1",
    "id": "zork1",
    "title": "Zork I",
    "subtitle": "The Great Underground Empire",
    "story": {"file": "zork1.z3", "source": "bundled", "release": 119, "serial": "880429",
              "licence": "MIT (Microsoft, 2025-11-20)"},
    "screen": {"cols": 80, "rows": 25},
    "description": {"source": "look"},
    "map": {"showUnexploredExits": False},
    "memory": {
        "player": 44,
        "location": {"global": 0},
        "score": {"global": 1}, "maxScore": 350,
        "moves": {"global": 2},
        "roomsParent": 39,
        "exits": {"format": "zil-v3", "openAttr": 11,
                  "props": {"31": "n", "30": "e", "29": "w", "28": "s", "27": "ne", "26": "nw", "25": "se",
                            "24": "sw", "23": "u", "22": "d", "21": "in", "20": "out", "19": "land"}},
        "attrs": {"visited": 3, "open": 11, "container": 18, "creature": 30, "takeable": 17,
                  "scenery": 14, "invisible": 7, "lightSource": 31, "lit": 19, "weapon": 29},
        "ignoreParents": [48, 61],
    },
    "regions": {
        "fields": {"name": "Fields", "tint": "#9fbf7a"},
        "house": {"name": "The White House", "tint": "#e8dcc0"},
        "forest": {"name": "Forest", "tint": "#5e8a5a"},
        "wilds": {"name": "Wilderness", "tint": "#b49a6a"},
        "underground": {"name": "Great Underground Empire", "tint": "#8c7fb0"},
        "temple": {"name": "Temple and Hades"}, "mine": {"name": "The Coal Mine"}, "maze": {"name": "The Maze"}, "river": {"name": "The Frigid River"},
    },
    "layers": {
        "surface": {"name": "Above Ground", "decor": [{"type": "house", "x": 3, "y": -0.45, "w": 4.2, "h": 2.3}]},
        "underground": {"name": "The Great Underground Empire"}, "temple": {"name": "Temple and Hades"},
        "mine": {"name": "The Coal Mine"}, "maze": {"name": "The Maze"}, "river": {"name": "The Frigid River"},
    },
    "artBase": "art/",
    "rooms": rooms,
    "objects": objects,
    "hints": hints,
}
print(json.dumps(pack, indent=1))

class_name GameData
extends RefCounted

# Exact 20-Tier Blacksmith Weapon Progression (Lv.1 Starter -> Lv.5 Legendary)
const WEAPONS := {
	"swordsman": {
		1: {"name": "Basic Keris", "icon": "weapon_swordsman_1", "atk": 0.0, "hp": 0.0},
		2: {"name": "Iron Keris", "icon": "weapon_swordsman_2", "atk": 7.0, "hp": 10.0},
		3: {"name": "Engraved Keris", "icon": "weapon_swordsman_3", "atk": 15.0, "hp": 22.0},
		4: {"name": "Golden Keris", "icon": "weapon_swordsman_4", "atk": 25.0, "hp": 36.0},
		5: {"name": "Divine Keris", "icon": "weapon_swordsman_5", "atk": 38.0, "hp": 55.0},
	},
	"mage": {
		1: {"name": "Basic Spells", "icon": "weapon_mage_1", "atk": 0.0, "hp": 0.0},
		2: {"name": "Apprentice Tome", "icon": "weapon_mage_2", "atk": 8.0, "hp": 8.0},
		3: {"name": "Mystic Book", "icon": "weapon_mage_3", "atk": 17.0, "hp": 18.0},
		4: {"name": "Runed Grimoire", "icon": "weapon_mage_4", "atk": 28.0, "hp": 30.0},
		5: {"name": "Ornate Grimoire", "icon": "weapon_mage_5", "atk": 42.0, "hp": 45.0},
	},
	"tank": {
		1: {"name": "Poor Shield", "icon": "weapon_tank_1", "atk": 0.0, "hp": 0.0},
		2: {"name": "Reinforced Shield", "icon": "weapon_tank_2", "atk": 5.0, "hp": 30.0},
		3: {"name": "Brass Crest Shield", "icon": "weapon_tank_3", "atk": 11.0, "hp": 65.0},
		4: {"name": "Guardian Shield", "icon": "weapon_tank_4", "atk": 18.0, "hp": 105.0},
		5: {"name": "Bless Shield", "icon": "weapon_tank_5", "atk": 27.0, "hp": 155.0},
	},
	"support": {
		1: {"name": "Heal Staff", "icon": "weapon_support_1", "atk": 0.0, "hp": 0.0},
		2: {"name": "Bamboo Staff", "icon": "weapon_support_2", "atk": 6.0, "hp": 20.0},
		3: {"name": "Brass Staff", "icon": "weapon_support_3", "atk": 13.0, "hp": 42.0},
		4: {"name": "Gemmed Staff", "icon": "weapon_support_4", "atk": 21.0, "hp": 68.0},
		5: {"name": "Holy Staff", "icon": "weapon_support_5", "atk": 32.0, "hp": 100.0},
	},
}

const HEROES := {
	"hang_tuah": {
		"name": "Hang Tuah", "role": "swordsman",
		"hp": 145, "mp": 60, "atk": 24, "speed": 265.0,
		"portrait": "hang_tuah", "sprite": "hang_tuah"
	},
	"merong": {
		"name": "Merong Mahawangsa", "role": "swordsman",
		"hp": 155, "mp": 60, "atk": 26, "speed": 255.0,
		"portrait": "merong", "sprite": "merong"
	},
	"ledang": {
		"name": "Puteri Gunung Ledang", "role": "mage",
		"hp": 115, "mp": 120, "atk": 28, "speed": 260.0,
		"portrait": "ledang", "sprite": "ledang"
	},
	"ulek_mayang": {
		"name": "Ulek Mayang", "role": "mage",
		"hp": 120, "mp": 120, "atk": 26, "speed": 270.0,
		"portrait": "ulek_mayang", "sprite": "ulek_mayang"
	},
	"mayang_selida": {
		"name": "Mayang Selida", "role": "mage",
		"hp": 118, "mp": 115, "atk": 25, "speed": 260.0,
		"portrait": "mayang_selida", "sprite": "mayang_selida"
	},
	"hang_lekir": {
		"name": "Hang Lekir", "role": "tank",
		"hp": 215, "mp": 70, "atk": 19, "speed": 245.0,
		"portrait": "hang_lekir", "sprite": "hang_lekir"
	},
	"hang_lekiu": {
		"name": "Hang Lekiu", "role": "tank",
		"hp": 225, "mp": 70, "atk": 18, "speed": 240.0,
		"portrait": "hang_lekiu", "sprite": "hang_lekiu"
	},
	"hang_jebat": {
		"name": "Hang Jebat", "role": "tank",
		"hp": 205, "mp": 70, "atk": 22, "speed": 255.0,
		"portrait": "hang_jebat", "sprite": "hang_jebat"
	},
	"mahsuri": {
		"name": "Mahsuri", "role": "support",
		"hp": 135, "mp": 115, "atk": 18, "speed": 262.0,
		"portrait": "mahsuri", "sprite": "mahsuri"
	},
	"hang_kasturi": {
		"name": "Hang Kasturi", "role": "support",
		"hp": 145, "mp": 105, "atk": 19, "speed": 258.0,
		"portrait": "hang_kasturi", "sprite": "hang_kasturi"
	},
	"hang_nadim": {
		"name": "Hang Nadim", "role": "support",
		"hp": 130, "mp": 115, "atk": 18, "speed": 268.0,
		"portrait": "hang_nadim", "sprite": "hang_nadim"
	},
}

const ITEMS := {
	"enchanted_fruit": {
		"name": "Enchanted Fruit", "cost": 80, "icon": "item_enchanted_fruit",
		"desc": "Restores 70 HP immediately"
	},
	"geliga": {
		"name": "Geliga", "cost": 100, "icon": "item_geliga",
		"desc": "Resets skill cooldowns & restores MP"
	},
	"elves_mushroom": {
		"name": "Elves Mushroom", "cost": 100, "icon": "item_elves_mushroom",
		"desc": "Grants party Shield + 35 HP heal"
	},
	"dragon_heart": {
		"name": "Dragon Heart", "cost": 250, "icon": "item_dragon_heart",
		"desc": "Adds +1 Extra Life immediately"
	},
}

const CHAPTER_TITLES := {
	1: "Chapter 1: Tutorial & Hero Selection",
	2: "Chapter 2: Kampung Town Hub",
	3: "Chapter 3: Batu Belah Training Dungeon",
	4: "Chapter 4: Si Tanggang's Cursed Harbour",
	5: "Chapter 5: Nenek Kebayan's Misty Woods",
	6: "Chapter 6: Istana Bersiong Siege",
	7: "Chapter 7: Pak Pandir's Puzzle Glade",
	8: "Chapter 8: Naga Tasik Chini",
	9: "Chapter 9: Berserk Ragnarok Jungle",
	10: "Chapter 10: Sealed Infinite Dungeon",
}

# Seamless 3840 x 2160 Malaysian Open World Regions (matches overworld.jpg layout 1:1!)
const OVERWORLD_REGIONS := [
	{
		"id": "kampung_hub", "name": "Kampung Town Hub", "rec_level": 1,
		"rect": Rect2(0, 0, 1340, 760), "center": Vector2(820, 490), "safe": true
	},
	{
		"id": "sawah_padi", "name": "Sawah Padi Fields", "rec_level": 1,
		"rect": Rect2(0, 760, 1260, 580), "center": Vector2(640, 1040), "safe": true
	},
	{
		"id": "batu_belah_ext", "name": "Batu Belah Cavern Ridge", "rec_level": 2,
		"rect": Rect2(1340, 0, 1080, 720), "center": Vector2(1820, 450), "safe": false
	},
	{
		"id": "cursed_harbour", "name": "Cursed Harbour & Si Tanggang Ship", "rec_level": 4,
		"rect": Rect2(2420, 0, 1420, 760), "center": Vector2(3040, 470), "safe": false
	},
	{
		"id": "misty_woods", "name": "Misty Bamboo Woods (Nenek Kebayan)", "rec_level": 5,
		"rect": Rect2(1260, 720, 1320, 640), "center": Vector2(1980, 1060), "safe": false
	},
	{
		"id": "istana_bersiong", "name": "Old Castle (Istana Bersiong)", "rec_level": 6,
		"rect": Rect2(2580, 760, 1260, 620), "center": Vector2(3260, 1060), "safe": false
	},
	{
		"id": "puzzle_glade", "name": "Pak Pandir's Puzzle Glade", "rec_level": 7,
		"rect": Rect2(0, 1340, 1280, 820), "center": Vector2(600, 1740), "safe": false
	},
	{
		"id": "tasik_chini", "name": "Tasik Chini Sacred Lotus Lake", "rec_level": 8,
		"rect": Rect2(1280, 1360, 1300, 800), "center": Vector2(1960, 1740), "safe": false
	},
	{
		"id": "ragnarok_jungle", "name": "Berserk Ragnarok Jungle", "rec_level": 9,
		"rect": Rect2(2580, 1380, 1260, 780), "center": Vector2(3220, 1750), "safe": false
	},
]

const PAK_PANDIR_QUIZZES := [
	{
		"stage": 1, "category": "Math",
		"question": "Pak Pandir trades 7 chests of 8 Upgrade Gems each, then spends 14 Gems forging Keris blades. How many Gems remain?",
		"choices": ["38 Gems", "42 Gems", "46 Gems", "52 Gems"],
		"answer": 1
	},
	{
		"stage": 2, "category": "History",
		"question": "Which legendary Malacca warrior wielded the mythical Keris Taming Sari alongside Hang Jebat, Kasturi, Lekir, and Lekiu?",
		"choices": ["Si Tanggang", "Hang Tuah", "Raja Bersiong", "Pak Pandir"],
		"answer": 1
	},
	{
		"stage": 3, "category": "Knowledge",
		"question": "In Malaysian folklore, which mythical dragon guards the sacred pink lotus waters of Tasik Chini in Pahang?",
		"choices": ["Naga Tasik Chini", "Garuda Sakti", "Bujang Senang", "Sang Kelembai"],
		"answer": 0
	},
]

static func get_weapon_spec(role: String, lv: int) -> Dictionary:
	var table: Dictionary = WEAPONS.get(role, WEAPONS["swordsman"])
	var clamped := clampi(lv, 1, 5)
	return table.get(clamped, table[1])

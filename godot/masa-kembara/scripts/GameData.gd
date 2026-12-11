class_name GameData
extends RefCounted

const HEROES: Dictionary = {
	"hang_tuah": {
		"id": "hang_tuah", "name": "Hang Tuah", "role": "swordsman",
		"title": "Legendary Hero", "weapon": "Divine Keris",
		"hp": 140, "mp": 60, "atk": 24, "speed": 235.0,
		"skill2": "Silat Whirlwind", "skill3": "Taming Sari Finisher",
		"color": Color(0.95, 0.35, 0.32)
	},
	"merong": {
		"id": "merong", "name": "Merong Mahawangsa", "role": "swordsman",
		"title": "Divine King", "weapon": "Divine Keris",
		"hp": 150, "mp": 60, "atk": 26, "speed": 225.0,
		"skill2": "Royal Cleave", "skill3": "Garuda Slash",
		"color": Color(0.98, 0.78, 0.24)
	},
	"ledang": {
		"id": "ledang", "name": "Puteri Gunung Ledang", "role": "mage",
		"title": "Mountain Sorceress", "weapon": "Grimoire",
		"hp": 105, "mp": 110, "atk": 22, "speed": 230.0,
		"skill2": "Golden Bolt", "skill3": "Ledang Meteor",
		"color": Color(1.0, 0.82, 0.28)
	},
	"ulek_mayang": {
		"id": "ulek_mayang", "name": "Ulek Mayang", "role": "mage",
		"title": "Sea Priestess", "weapon": "Grimoire",
		"hp": 110, "mp": 110, "atk": 21, "speed": 235.0,
		"skill2": "Tidal Surge", "skill3": "Seven Sisters Wave",
		"color": Color(0.15, 0.85, 0.78)
	},
	"mayang_selida": {
		"id": "mayang_selida", "name": "Mayang Selida", "role": "mage",
		"title": "Flower Mystic", "weapon": "Grimoire",
		"hp": 110, "mp": 100, "atk": 20, "speed": 230.0,
		"skill2": "Petal Blast", "skill3": "Spirit Nova",
		"color": Color(0.75, 0.45, 0.98)
	},
	"hang_lekir": {
		"id": "hang_lekir", "name": "Hang Lekir", "role": "tank",
		"title": "Stalwart Guardian", "weapon": "Bless Shield",
		"hp": 185, "mp": 70, "atk": 18, "speed": 212.0,
		"skill2": "Shield Bash", "skill3": "Bless Aegis Aura",
		"color": Color(0.28, 0.78, 0.38)
	},
	"hang_lekiu": {
		"id": "hang_lekiu", "name": "Hang Lekiu", "role": "tank",
		"title": "Heavy Vanguard", "weapon": "Bless Shield",
		"hp": 195, "mp": 70, "atk": 19, "speed": 208.0,
		"skill2": "Iron Ram", "skill3": "Fortress Wall",
		"color": Color(0.32, 0.56, 0.96)
	},
	"hang_jebat": {
		"id": "hang_jebat", "name": "Hang Jebat", "role": "tank",
		"title": "Fierce Defender", "weapon": "Bless Shield",
		"hp": 180, "mp": 70, "atk": 22, "speed": 220.0,
		"skill2": "Fury Guard", "skill3": "Rebel Shockwave",
		"color": Color(0.90, 0.28, 0.28)
	},
	"mahsuri": {
		"id": "mahsuri", "name": "Mahsuri", "role": "support",
		"title": "Healing Maiden", "weapon": "Holy Staff",
		"hp": 125, "mp": 120, "atk": 16, "speed": 230.0,
		"skill2": "Rapid Heal", "skill3": "Langkawi Blessing",
		"color": Color(0.95, 0.96, 1.0)
	},
	"hang_kasturi": {
		"id": "hang_kasturi", "name": "Hang Kasturi", "role": "support",
		"title": "Herbalist Protector", "weapon": "Holy Staff",
		"hp": 130, "mp": 110, "atk": 17, "speed": 230.0,
		"skill2": "Herbal Mend", "skill3": "Sanctuary Ward",
		"color": Color(0.22, 0.80, 0.52)
	},
	"hang_nadim": {
		"id": "hang_nadim", "name": "Hang Nadim", "role": "support",
		"title": "Clever Prodigy", "weapon": "Holy Staff",
		"hp": 125, "mp": 110, "atk": 17, "speed": 238.0,
		"skill2": "Swift Remedy", "skill3": "Banana-Stem Ward",
		"color": Color(0.86, 0.65, 0.36)
	}
}

const ITEMS: Dictionary = {
	"enchanted_fruit": {"name": "Enchanted Fruit", "cost": 80, "desc": "Recover +65 HP in battle"},
	"geliga": {"name": "Geliga Stone", "cost": 100, "desc": "Reset Skill cooldowns & +50 MP"},
	"elves_mushroom": {"name": "Elves Mushroom", "cost": 100, "desc": "Team Heal/Dodge Shield (6s)"},
	"dragon_heart": {"name": "Dragon Heart", "cost": 250, "desc": "+1 Extra Life for your hero!"}
}

const CHAPTER_TITLES: Dictionary = {
	1: "Chapter 1: Tutorial & Hero Selection",
	2: "Chapter 2: Kampung Town Hub",
	3: "Chapter 3: Batu Belah Training Dungeon",
	4: "Chapter 4: Defeat Si Tanggang",
	5: "Chapter 5: Defeat Nenek Kebayan",
	6: "Chapter 6: Defeat Raja Bersiong",
	7: "Chapter 7: Find Pak Pandir",
	8: "Chapter 8: Defeat Naga Tasik Chini",
	9: "Chapter 9: Ragnarok Jungle",
	10: "Chapter 10: Infinite Dungeon"
}

const PAK_PANDIR_QUIZZES: Array = [
	{
		"stage": 1, "category": "Math",
		"question": "Pak Pandir bought 7 durians at RM 12 each and sold them for RM 100. How much profit did he make?",
		"choices": ["RM 16", "RM 12", "RM 24", "RM 8"],
		"correct": 0
	},
	{
		"stage": 2, "category": "History",
		"question": "Which legendary Malacca warrior wielded the Keris Taming Sari?",
		"choices": ["Si Tanggang", "Hang Tuah", "Raja Bersiong", "Pak Pandir"],
		"correct": 1
	},
	{
		"stage": 3, "category": "Knowledge",
		"question": "Which mystical lake in Pahang is famous for its lotus flowers and guardian dragon?",
		"choices": ["Tasik Kenyir", "Tasik Dayang Bunting", "Tasik Chini", "Tasik Titiwangsa"],
		"correct": 2
	}
]

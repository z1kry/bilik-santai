class_name WorldColliders
extends RefCounted

# Adds an axis-aligned solid StaticBody2D blocker on Collision Layer 1
static func add_box(parent: Node2D, rect: Rect2) -> void:
	var body := StaticBody2D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	body.position = rect.position + rect.size * 0.5
	var cs := CollisionShape2D.new()
	var shape := RectangleShape2D.new()
	shape.size = rect.size
	cs.shape = shape
	body.add_child(cs)
	parent.add_child(body)

static func add_circle(parent: Node2D, center: Vector2, radius: float) -> void:
	var body := StaticBody2D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	body.position = center
	var cs := CollisionShape2D.new()
	var shape := CircleShape2D.new()
	shape.radius = radius
	cs.shape = shape
	body.add_child(cs)
	parent.add_child(body)

# Exact 3840x2160 Overworld Obstacle Colliders (aligned 1:1 with overworld.jpg!)
# Blocks: trees, buildings, river (bridges open!), fences, crates/carts, lakes, hills, jungle, ocean
static func build_overworld_colliders(parent: Node2D) -> void:
	# 1. Outer Forest & Perimeter Borders
	add_box(parent, Rect2(0, 0, 1280, 120))      # North village tree canopy
	add_box(parent, Rect2(0, 0, 88, 760))        # West village trees
	add_box(parent, Rect2(0, 2085, 3840, 75))    # South map jungle border
	add_box(parent, Rect2(3765, 680, 75, 1480))  # Far-east border

	# 2. Kampung Town Hub Buildings, Stalls, Carts, Barrels & Fences
	add_box(parent, Rect2(88, 295, 295, 265))    # Far-left village house + crates
	add_box(parent, Rect2(385, 425, 125, 95))    # Wooden cart + barrels
	add_box(parent, Rect2(265, 100, 275, 255))   # Upper-left stilt house
	add_box(parent, Rect2(545, 165, 115, 85))    # Barrels cluster
	add_box(parent, Rect2(685, 55, 365, 225))    # Guild Hall building
	add_box(parent, Rect2(565, 275, 135, 120))   # Blue awning market stall
	add_box(parent, Rect2(870, 305, 135, 100))   # Red awning merchant stall
	add_box(parent, Rect2(1035, 315, 275, 190))  # Blacksmith Forge + chimney
	add_box(parent, Rect2(455, 540, 285, 235))   # Lower-left village house
	add_box(parent, Rect2(1090, 605, 275, 120))  # Village wooden fence + crates
	add_box(parent, Rect2(1240, 625, 330, 110))  # Southern village cliff ledge

	# 3. Sawah Padi Flooded Terraces (West)
	add_box(parent, Rect2(0, 755, 905, 600))     # Rice paddies + terraced streams

	# 4. Batu Belah Mountain Cliffs & Hills (North-Center)
	add_box(parent, Rect2(1280, 0, 800, 355))    # Rocky mountain cliff (cave mouth at 1820,415 stays open!)

	# 5. RIVER & WATERFALL — ONLY the 2 Wooden Bridges are open walkable gaps!
	# North Waterfall & Upper River (above North Bridge at y: 455..575)
	add_box(parent, Rect2(2075, 0, 385, 445))
	# North Bridge railings (thin rails so players stay on wooden bridge planks)
	add_box(parent, Rect2(2110, 432, 310, 20))
	add_box(parent, Rect2(2110, 582, 310, 20))
	# Mid River Basin below North Bridge flowing SE toward volcano
	add_box(parent, Rect2(2075, 602, 430, 265))
	add_box(parent, Rect2(2360, 740, 365, 210))
	# West Misty River Stream (above South Bridge at x:1125..1345, y:1030..1185)
	add_box(parent, Rect2(1300, 690, 270, 325))
	# Lower SW River Stream (below South Bridge down to Sawah Padi / Jungle edge)
	add_box(parent, Rect2(920, 1185, 265, 240))
	add_box(parent, Rect2(810, 1345, 210, 135))

	# 6. Ocean Coastline (North-East Cursed Harbour — pier & sandy beach remain walkable!)
	add_box(parent, Rect2(3165, 0, 675, 650))    # Open ocean + ship water
	add_box(parent, Rect2(2965, 0, 210, 215))    # Northern surf cove
	add_box(parent, Rect2(3340, 645, 500, 145))  # Rocky coast by castle

	# 7. Misty Bamboo Woods — Nenek Kebayan Hut & Dense Bamboo Groves
	add_box(parent, Rect2(1480, 835, 305, 250))  # Nenek Kebayan stilt hut
	add_box(parent, Rect2(1805, 690, 285, 215))  # Dense northern bamboo wall
	add_box(parent, Rect2(2285, 815, 240, 250))  # Eastern bamboo grove

	# 8. Volcanic Hills, Lava & Istana Bersiong Castle Walls (East)
	add_box(parent, Rect2(2615, 760, 560, 270))  # Volcano cone & lava slope
	add_box(parent, Rect2(3335, 625, 485, 375))  # Castle stone fortress keep
	add_box(parent, Rect2(3420, 1205, 420, 195)) # SE lava fissure

	# 9. Tasik Chini Sacred Lotus Lake (South-Center — dirt shoreline & pier approaches stay walkable!)
	add_box(parent, Rect2(1485, 1545, 940, 440))

	# 10. Pak Pandir Overworld Stone Maze Perimeter (SW — East Dirt-Road Entrance at y: 1685..1840 WIDE OPEN!)
	add_box(parent, Rect2(95, 1445, 980, 115))   # Full North stone maze wall
	add_box(parent, Rect2(95, 1445, 115, 645))   # West stone maze wall
	add_box(parent, Rect2(960, 1445, 115, 240))  # East stone maze wall (upper segment above East gate)
	add_box(parent, Rect2(960, 1840, 115, 255))  # East stone maze wall (lower segment below East gate)
	add_box(parent, Rect2(95, 1985, 980, 110))   # South stone maze wall
	add_box(parent, Rect2(1035, 1365, 145, 255)) # Palm grove north-east of maze (guides player along sandy road!)

	# 11. Berserk Ragnarok Jungle Trees & Sacred Banyan Trunk (SE)
	add_box(parent, Rect2(3605, 1400, 235, 760)) # Far-east jungle trees
	add_box(parent, Rect2(2620, 1985, 1220, 175))# South jungle edge
	add_box(parent, Rect2(3155, 1525, 200, 195)) # Giant sacred Banyan trunk
	add_box(parent, Rect2(2585, 1400, 195, 220)) # NW jungle grove border

# Exact 1920x1080 Batu Belah 4-Chamber Dungeon Wall Colliders (aligned 1:1 with batu_belah_dungeon.jpg!)
static func build_dungeon_colliders(parent: Node2D) -> void:
	# Outer perimeter walls
	add_box(parent, Rect2(0, 0, 1920, 192))      # North brick/cave walls
	add_box(parent, Rect2(0, 980, 1920, 100))    # South walls
	add_box(parent, Rect2(0, 0, 96, 1080))       # West wall
	add_box(parent, Rect2(1820, 0, 100, 1080))   # East wall

	# Central black void separating the 4 chambers (keeps top & bottom corridors open!)
	add_box(parent, Rect2(755, 420, 415, 360))
	# Upper & lower corridor brick tops
	add_box(parent, Rect2(760, 192, 405, 88))
	add_box(parent, Rect2(760, 700, 405, 102))

	# Left chamber divider (NW <-> SW) — leaves Stone Archway (x: 345..515) wide open!
	add_box(parent, Rect2(0, 485, 340, 145))
	add_box(parent, Rect2(520, 485, 240, 145))

	# Right chamber divider (NE <-> SE) — leaves Stone Staircase (x: 1280..1465) wide open!
	add_box(parent, Rect2(1160, 485, 118, 145))
	add_box(parent, Rect2(1470, 485, 450, 145))

	# Underground glowing pool in NE Pontianak chamber
	add_box(parent, Rect2(1560, 192, 260, 175))

# Walkable Overworld Road Graph (BFS shortest path for the Blinking Checkpoint Trail!)
const ROAD_NODES := {
	"hub": Vector2(815, 505),
	"village_east": Vector2(1290, 520),
	"training": Vector2(1540, 505),
	"batu_belah": Vector2(1820, 455),
	"n_bridge_w": Vector2(2040, 515),
	"n_bridge_e": Vector2(2485, 515),
	"harbour": Vector2(2940, 480),
	"istana_top": Vector2(2880, 680),
	"istana": Vector2(3120, 1120),
	"stairs_s": Vector2(1015, 765),
	"s_bridge_n": Vector2(1095, 1000),
	"s_bridge_s": Vector2(1375, 1205),
	"misty_cross": Vector2(1510, 1270),
	"misty_woods": Vector2(1980, 1140),
	"puzzle_road_n": Vector2(1340, 1480),
	"puzzle_road_e": Vector2(1245, 1765),
	"puzzle_gate": Vector2(1070, 1765),
	"tasik_n": Vector2(1960, 1455),
	"tasik_e": Vector2(2565, 1680),
	"ragnarok": Vector2(3040, 1740),
}

const ROAD_EDGES := {
	"hub": ["village_east", "stairs_s"],
	"village_east": ["hub", "training"],
	"training": ["village_east", "batu_belah"],
	"batu_belah": ["training", "n_bridge_w"],
	"n_bridge_w": ["batu_belah", "n_bridge_e"],
	"n_bridge_e": ["n_bridge_w", "harbour", "istana_top"],
	"harbour": ["n_bridge_e", "istana_top"],
	"istana_top": ["n_bridge_e", "harbour", "misty_woods"],
	"stairs_s": ["hub", "s_bridge_n"],
	"s_bridge_n": ["stairs_s", "s_bridge_s"],
	"s_bridge_s": ["s_bridge_n", "misty_cross"],
	"misty_cross": ["s_bridge_s", "misty_woods", "puzzle_road_n"],
	"misty_woods": ["misty_cross", "tasik_n", "istana"],
	"istana": ["misty_woods", "tasik_e", "ragnarok"],
	"puzzle_road_n": ["misty_cross", "puzzle_road_e", "tasik_n"],
	"puzzle_road_e": ["puzzle_road_n", "puzzle_gate"],
	"puzzle_gate": ["puzzle_road_e"],
	"tasik_n": ["misty_woods", "puzzle_road_n", "tasik_e"],
	"tasik_e": ["tasik_n", "istana", "ragnarok"],
	"ragnarok": ["tasik_e", "istana"],
}

static func compute_overworld_road_path(from_pos: Vector2, to_pos: Vector2) -> PackedVector2Array:
	var start_key := _nearest_road_node(from_pos)
	var end_key := _nearest_road_node(to_pos)
	var out := PackedVector2Array()
	out.append(from_pos)

	if start_key != end_key:
		var queue: Array[String] = [start_key]
		var prev: Dictionary = {start_key: ""}
		while queue.size() > 0:
			var curr: String = queue.pop_front()
			if curr == end_key:
				break
			var nbrs: Array = ROAD_EDGES.get(curr, [])
			for nb in nbrs:
				var nb_s := str(nb)
				if not prev.has(nb_s):
					prev[nb_s] = curr
					queue.append(nb_s)

		if prev.has(end_key):
			var chain: Array[String] = []
			var walk := end_key
			while walk != "":
				chain.push_front(walk)
				walk = str(prev.get(walk, ""))
			for k in chain:
				var pt: Vector2 = ROAD_NODES[k]
				if pt.distance_to(from_pos) > 55.0 and pt.distance_to(to_pos) > 55.0:
					out.append(pt)

	out.append(to_pos)
	return out

static func _nearest_road_node(pos: Vector2) -> String:
	var best_k := "hub"
	var best_d := 999999.0
	for k in ROAD_NODES.keys():
		var d := pos.distance_to(ROAD_NODES[k])
		if d < best_d:
			best_d = d
			best_k = str(k)
	return best_k

# Chapter 7 Procedural Generic Stone-Hedge Maze Builder (11x7 grid for crisp Eagle-Eye View!)
static func build_pak_pandir_maze(collider_parent: Node2D, visual_parent: Node2D) -> Dictionary:
	const COLS := 11
	const ROWS := 7
	const CELL := 104.0
	const ORIGIN := Vector2(68.0, 22.0) # 1144x728 centered nicely inside 1280x720 Eagle-Eye frame!

	# 1 = solid hedge wall, 0 = open walkable stone corridor
	var grid: Array = []
	for r in range(ROWS):
		var row: Array[int] = []
		for c in range(COLS):
			row.append(1)
		grid.append(row)

	# Recursive backtracker DFS from start (1, 5) so maze is 100% solvable & fresh every run!
	var start_cell := Vector2i(1, 5)
	var exit_cell := Vector2i(9, 1)
	grid[start_cell.y][start_cell.x] = 0
	var stack: Array[Vector2i] = [start_cell]
	var dirs: Array[Vector2i] = [Vector2i(2, 0), Vector2i(-2, 0), Vector2i(0, 2), Vector2i(0, -2)]

	while stack.size() > 0:
		var curr: Vector2i = stack[stack.size() - 1]
		var shuffled: Array[Vector2i] = dirs.duplicate()
		shuffled.shuffle()
		var carved := false
		for d: Vector2i in shuffled:
			var nx: int = curr.x + d.x
			var ny: int = curr.y + d.y
			if nx > 0 and nx < COLS - 1 and ny > 0 and ny < ROWS - 1 and int(grid[ny][nx]) == 1:
				grid[curr.y + int(d.y / 2)][curr.x + int(d.x / 2)] = 0
				grid[ny][nx] = 0
				stack.append(Vector2i(nx, ny))
				carved = true
				break
		if not carved:
			stack.pop_back()

	# Add 2 extra shortcut loops so multi-player parties never feel cramped
	var extra_loops := [Vector2i(4, 3), Vector2i(6, 5)]
	for lp in extra_loops:
		grid[lp.y][lp.x] = 0

	# Draw warm Stardew forest backdrop & cobblestone maze floor
	var bg := ColorRect.new()
	bg.color = Color(0.11, 0.22, 0.13)
	bg.position = Vector2(-120, -120)
	bg.size = Vector2(1520, 960)
	visual_parent.add_child(bg)

	var floor_rect := ColorRect.new()
	floor_rect.color = Color(0.76, 0.67, 0.48)
	floor_rect.position = ORIGIN
	floor_rect.size = Vector2(COLS * CELL, ROWS * CELL)
	visual_parent.add_child(floor_rect)

	for r in range(ROWS):
		for c in range(COLS):
			var cell_pos := ORIGIN + Vector2(c * CELL, r * CELL)
			if int(grid[r][c]) == 1:
				# Solid hedge wall collider
				add_box(collider_parent, Rect2(cell_pos + Vector2(4, 4), Vector2(CELL - 8, CELL - 8)))
				# Stardew 2.5D Stone-Base + Lush Green Hedge visual
				var base := ColorRect.new()
				base.color = Color(0.32, 0.34, 0.30)
				base.position = cell_pos + Vector2(2, 16)
				base.size = Vector2(CELL - 4, CELL - 18)
				visual_parent.add_child(base)

				var hedge := ColorRect.new()
				hedge.color = Color(0.16, 0.44, 0.20)
				hedge.position = cell_pos + Vector2(4, 2)
				hedge.size = Vector2(CELL - 8, CELL - 20)
				visual_parent.add_child(hedge)

				var highlight := ColorRect.new()
				highlight.color = Color(0.26, 0.58, 0.28)
				highlight.position = cell_pos + Vector2(10, 6)
				highlight.size = Vector2(CELL - 20, CELL - 42)
				visual_parent.add_child(highlight)
			else:
				# Subtle warm cobblestone path tile detail
				var tile := ColorRect.new()
				tile.color = Color(0.82, 0.73, 0.54) if ((r + c) % 2 == 0) else Color(0.78, 0.69, 0.50)
				tile.position = cell_pos + Vector2(3, 3)
				tile.size = Vector2(CELL - 6, CELL - 6)
				visual_parent.add_child(tile)

	var spawn_world := ORIGIN + Vector2((start_cell.x + 0.5) * CELL, (start_cell.y + 0.5) * CELL)
	var exit_world := ORIGIN + Vector2((exit_cell.x + 0.5) * CELL, (exit_cell.y + 0.5) * CELL)

	return {
		"spawn": spawn_world,
		"exit": exit_world,
		"center": ORIGIN + Vector2(COLS * CELL * 0.5, ROWS * CELL * 0.5),
		"bounds": Rect2(ORIGIN + Vector2(CELL, CELL), Vector2((COLS - 2) * CELL, (ROWS - 2) * CELL)),
	}

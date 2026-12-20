class_name Matcher
extends RefCounted
## Finds groups of 3 or more equal kinds. Void and cloud cells break runs.


static func find(board: Board) -> Array:
	return find_cells(board.cols, board.rows, board.cells)


## Run of the tile at i along both axes, counting only matchable equal-kind tiles. Returns the longer run length.
static func run_length_at(cols: int, rows: int, cells: PackedInt32Array, i: int) -> int:
	var v: int = cells[i]
	if not Board.is_matchable(v):
		return 0
	var kind: int = Board.kind_of(v)
	var c: int = i % cols
	var r: int = i / cols
	var h: int = 1
	var x: int = c - 1
	while x >= 0 and _same(cells[r * cols + x], kind):
		h += 1
		x -= 1
	x = c + 1
	while x < cols and _same(cells[r * cols + x], kind):
		h += 1
		x += 1
	var vv: int = 1
	var y: int = r - 1
	while y >= 0 and _same(cells[y * cols + c], kind):
		vv += 1
		y -= 1
	y = r + 1
	while y < rows and _same(cells[y * cols + c], kind):
		vv += 1
		y += 1
	return maxi(h, vv)


static func _same(v: int, kind: int) -> bool:
	return v >= 0 and (v & Board.LOCKED_BIT) == 0 and (v & 15) == kind


static func find_cells(cols: int, rows: int, cells: PackedInt32Array) -> Array:
	# runs: each {kind, cells, dir}. Horizontal runs row by row, then vertical runs column by column.
	var runs: Array = []
	for r in rows:
		var c: int = 0
		while c < cols:
			var v: int = cells[r * cols + c]
			if not Board.is_matchable(v):
				c += 1
				continue
			var kind: int = Board.kind_of(v)
			var e: int = c + 1
			while e < cols and _same(cells[r * cols + e], kind):
				e += 1
			if e - c >= 3:
				var rc: Array = []
				for x in range(c, e):
					rc.append(r * cols + x)
				runs.append({"kind": kind, "cells": rc, "dir": "h"})
			c = e
	for c in cols:
		var r: int = 0
		while r < rows:
			var v: int = cells[r * cols + c]
			if not Board.is_matchable(v):
				r += 1
				continue
			var kind: int = Board.kind_of(v)
			var e: int = r + 1
			while e < rows and _same(cells[e * cols + c], kind):
				e += 1
			if e - r >= 3:
				var rc: Array = []
				for y in range(r, e):
					rc.append(y * cols + c)
				runs.append({"kind": kind, "cells": rc, "dir": "v"})
			r = e
	if runs.is_empty():
		return []
	# Union-find: runs that share a cell (and therefore a kind) belong to one group.
	var parent: Array = []
	for i in runs.size():
		parent.append(i)
	var owner: Dictionary = {}
	for i in runs.size():
		for cell in runs[i]["cells"]:
			if owner.has(cell):
				var ra: int = _root(parent, owner[cell])
				var rb: int = _root(parent, i)
				if ra != rb:
					parent[maxi(ra, rb)] = mini(ra, rb)
			else:
				owner[cell] = i
	var by_root: Dictionary = {}
	var root_order: Array = []
	for i in runs.size():
		var rt: int = _root(parent, i)
		if not by_root.has(rt):
			by_root[rt] = []
			root_order.append(rt)
		by_root[rt].append(i)
	var groups: Array = []
	for rt in root_order:
		groups.append(_build_group(runs, by_root[rt]))
	return _order(groups)


static func _root(parent: Array, i: int) -> int:
	while parent[i] != i:
		parent[i] = parent[parent[i]]
		i = parent[i]
	return i


static func _build_group(runs: Array, run_ids: Array) -> MatchGroup:
	var g := MatchGroup.new()
	g.kind = runs[run_ids[0]]["kind"]
	var seen: Dictionary = {}
	var h_cells: Dictionary = {}
	var v_cells: Dictionary = {}
	var has_h: bool = false
	var has_v: bool = false
	for id in run_ids:
		var run: Dictionary = runs[id]
		for cell in run["cells"]:
			seen[cell] = true
			if run["dir"] == "h":
				h_cells[cell] = true
			else:
				v_cells[cell] = true
		if run["dir"] == "h":
			has_h = true
		else:
			has_v = true
	g.cells = seen.keys()
	g.cells.sort()
	g.orientation = "both" if has_h and has_v else ("h" if has_h else "v")
	for cell in g.cells:
		if h_cells.has(cell) and v_cells.has(cell):
			g.shared = cell
			break
	if run_ids.size() == 1:
		var n: int = g.cells.size()
		g.shape = "line3" if n == 3 else ("line4" if n == 4 else "line5")
	elif run_ids.size() == 2:
		var a: Array = runs[run_ids[0]]["cells"]
		var b: Array = runs[run_ids[1]]["cells"]
		var end_a: bool = g.shared == a[0] or g.shared == a[a.size() - 1]
		var end_b: bool = g.shared == b[0] or g.shared == b[b.size() - 1]
		g.shape = "l" if end_a and end_b else "t"
	else:
		g.shape = "t"
	return g


## Group order: lowest cell index, then kind ascending, then cell count descending.
static func _order(groups: Array) -> Array:
	groups.sort_custom(func(a: MatchGroup, b: MatchGroup) -> bool:
		if a.cells[0] != b.cells[0]:
			return a.cells[0] < b.cells[0]
		if a.kind != b.kind:
			return a.kind < b.kind
		return a.cells.size() > b.cells.size())
	return groups

class_name MatchGroup
extends RefCounted
## One connected set of equal-kind tiles found in a wave.

var kind: int = 0
## Row-major ascending.
var cells: Array = []
## line3, line4, line5, l, t
var shape: String = "line3"
## h, v or both
var orientation: String = "h"
## Lowest-index cell that belongs to both a horizontal and a vertical run, or -1.
var shared: int = -1
## Swap cell that belongs to this group (wave 1 only), or -1.
var origin: int = -1


func size() -> int:
	return cells.size()


func to_dict() -> Dictionary:
	return {"kind": kind, "cells": cells, "shape": shape, "orientation": orientation}

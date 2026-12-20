class_name StableSort
extends RefCounted
## Sort that keeps the original order of equal keys (Array.sort_custom is not stable).


## Returns a new array ordered by key_fn(item) ascending; ties keep input order.
static func sort_by(items: Array, key_fn: Callable) -> Array:
	var decorated: Array = []
	for i in items.size():
		decorated.append([key_fn.call(items[i]), i, items[i]])
	decorated.sort_custom(func(a: Array, b: Array) -> bool:
		if a[0] == b[0]:
			return a[1] < b[1]
		return a[0] < b[0])
	var out: Array = []
	for d in decorated:
		out.append(d[2])
	return out

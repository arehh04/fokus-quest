class_name Score
extends RefCounted
## Decoration only. Never reaches stars, XP or Focus (mechanics 7.3.5).


static func wave_points(tiles_cleared: int, wave_number: int, specials_fired: int) -> int:
	return 10 * tiles_cleared * wave_number + 20 * specials_fired

class_name Iso8601
extends RefCounted
## UTC timestamps as the server expects them: YYYY-MM-DDTHH:MM:SS.mmmZ (same shape as Date.toISOString()).


## unix_ms is milliseconds since 1970-01-01 UTC. Time is passed in, never read here.
static func from_unix_ms(unix_ms: int) -> String:
	var secs: int = floori(float(unix_ms) / 1000.0)
	var ms: int = unix_ms - secs * 1000
	var d: Dictionary = Time.get_datetime_dict_from_unix_time(secs)
	return "%04d-%02d-%02dT%02d:%02d:%02d.%03dZ" % [d["year"], d["month"], d["day"], d["hour"], d["minute"], d["second"], ms]


## Parses the output of from_unix_ms (and plain Z timestamps without milliseconds). Returns -1 when malformed.
static func to_unix_ms(text: String) -> int:
	var re := RegEx.new()
	re.compile("^(\\d{4})-(\\d{2})-(\\d{2})T(\\d{2}):(\\d{2}):(\\d{2})(?:\\.(\\d{1,3}))?Z\\z")
	var m := re.search(text)
	if m == null:
		return -1
	var secs: int = Time.get_unix_time_from_datetime_dict({
		"year": int(m.get_string(1)), "month": int(m.get_string(2)), "day": int(m.get_string(3)),
		"hour": int(m.get_string(4)), "minute": int(m.get_string(5)), "second": int(m.get_string(6)),
	})
	var frac: String = m.get_string(7)
	var ms: int = int((frac + "00").substr(0, 3)) if frac != "" else 0
	return secs * 1000 + ms

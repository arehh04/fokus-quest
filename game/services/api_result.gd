class_name ApiResult
extends RefCounted
## Result of one API call. ApiClient never throws; a failure is ok == false with a short error text.

var ok: bool = false
## HTTP status, or 0 when no answer arrived.
var status: int = 0
## Parsed JSON body (normalized), or null.
var body: Variant = null
var error: String = ""


static func make(ok_value: bool, status_code: int, body_value: Variant, error_text: String = "") -> ApiResult:
	var r := ApiResult.new()
	r.ok = ok_value
	r.status = status_code
	r.body = body_value
	r.error = error_text
	return r


static func failure(error_text: String, status_code: int = 0, body_value: Variant = null) -> ApiResult:
	return make(false, status_code, body_value, error_text)


## Error code from the server's error body ({error: {code}}), or HTTP_<status>.
func error_code() -> String:
	if typeof(body) == TYPE_DICTIONARY and typeof(body.get("error")) == TYPE_DICTIONARY and typeof(body["error"].get("code")) == TYPE_STRING:
		return body["error"]["code"]
	return "HTTP_%d" % status

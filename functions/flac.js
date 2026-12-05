// Ferry for flac.music.hi.cn ajax.php (search / getUrl / getLyric).
// The upstream API sends no CORS headers, so the car hub page cannot call it
// directly; this function forwards server-side and adds CORS on the way back.
// Audio files themselves are served CORS-open by the Kuwo CDN and are played
// directly by the page (no ferrying of media).
const ACTS = ["search", "getUrl", "getLyric", "song", "album", "playlist"];
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

function cors(extra) {
  return Object.assign(
    {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
    extra || {}
  );
}

export async function onRequest(context) {
  const req = context.request;
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors() });
  }
  const url = new URL(req.url);
  const act = url.searchParams.get("act") || "";
  if (!ACTS.includes(act)) {
    return new Response(JSON.stringify({ code: -1, msg: "bad act" }), {
      status: 400,
      headers: cors({ "Content-Type": "application/json" }),
    });
  }

  // Collect params from query string and/or form body.
  const params = new URLSearchParams();
  url.searchParams.forEach((v, k) => {
    if (k !== "act") params.append(k, v);
  });
  if (req.method === "POST") {
    try {
      const ct = req.headers.get("content-type") || "";
      if (ct.includes("application/x-www-form-urlencoded")) {
        const body = new URLSearchParams(await req.text());
        body.forEach((v, k) => params.set(k, v));
      } else if (ct.includes("application/json")) {
        const j = await req.json();
        Object.keys(j).forEach((k) => params.set(k, String(j[k])));
      }
    } catch (e) {
      /* ignore malformed body */
    }
  }

  let resp;
  try {
    resp = await fetch("https://flac.music.hi.cn/ajax.php?act=" + act, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "User-Agent": UA,
        Referer: "https://flac.music.hi.cn/",
      },
      body: params.toString(),
    });
  } catch (e) {
    return new Response(JSON.stringify({ code: -2, msg: "upstream fetch failed" }), {
      status: 502,
      headers: cors({ "Content-Type": "application/json" }),
    });
  }

  const text = await resp.text();
  return new Response(text, {
    status: resp.status,
    headers: cors({ "Content-Type": "application/json; charset=utf-8" }),
  });
}

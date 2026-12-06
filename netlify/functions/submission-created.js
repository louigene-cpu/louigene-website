// Welcome email for the "fanlist" signup form.
// Netlify runs this automatically after every verified form submission
// (event-triggered function: the file name "submission-created" is what wires it up).
//
// Environment variables (set in Netlify > Site configuration > Environment variables, never in code):
//   RESEND_API_KEY   - from resend.com (domain bylouigene.com must be verified there)
//   REPLY_TO_EMAIL   - inbox that receives fan replies (optional; kept out of the repo on purpose)
//
// New release? Update LATEST below (same step as the hero "New:" line).

const LATEST = {
  title: "Tennessee Whiskey (Cover)",
  apple: "https://music.apple.com/us/album/tennessee-whiskey-cover/6815294623?i=6815294628",
  spotify: "https://open.spotify.com/track/0B4vV4inLMfKKDueTuGIcU",
};

const FROM = "louigene. <hello@bylouigene.com>";
const SUBJECT = "you're in.";
const SITE = "https://bylouigene.com";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text() {
  return [
    "hey,",
    "",
    "thanks for joining the list. you're one of the first to hear anything I make.",
    "",
    "no spam. just new songs before anyone else, the stories behind them, and the occasional late-night voice memo.",
    "",
    `if you haven't heard it yet, start here: ${LATEST.title}`,
    `Apple Music: ${LATEST.apple}`,
    `Spotify: ${LATEST.spotify}`,
    "",
    "hit reply and tell me which song brought you here. I read every one.",
    "",
    "talk soon,",
    "louigene.",
    "",
    `Lexington, KY · ${SITE} · unsubscribe: reply "stop"`,
  ].join("\n");
}

function html() {
  const p = "margin:0 0 18px;font:16px/1.6 Georgia,'Times New Roman',serif;color:#F2ECE2;";
  const a = "color:#C9A24B;text-decoration:underline;";
  return `<!doctype html><html><body style="margin:0;padding:0;background:#0A0A0B;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0B;"><tr><td align="center" style="padding:40px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td style="padding:0 0 32px;font:300 34px/1 Georgia,'Times New Roman',serif;color:#F2ECE2;letter-spacing:-0.5px;">louigene<span style="color:#C9A24B;">.</span></td></tr>
<tr><td>
<p style="${p}">hey,</p>
<p style="${p}">thanks for joining the list. you're one of the first to hear anything I make.</p>
<p style="${p}">no spam. just new songs before anyone else, the stories behind them, and the occasional late-night voice memo.</p>
<p style="${p}">if you haven't heard it yet, start here: <strong>${LATEST.title}</strong><br>
<a href="${LATEST.apple}" style="${a}">Apple Music</a> &middot; <a href="${LATEST.spotify}" style="${a}">Spotify</a></p>
<p style="${p}">hit reply and tell me which song brought you here. I read every one.</p>
<p style="${p}">talk soon,<br>louigene<span style="color:#C9A24B;">.</span></p>
</td></tr>
<tr><td style="padding:28px 0 0;border-top:1px solid #2A2826;font:12px/1.6 Arial,sans-serif;color:#9A948A;">
Lexington, KY &middot; <a href="${SITE}" style="color:#9A948A;">bylouigene.com</a> &middot; unsubscribe: reply &ldquo;stop&rdquo;
</td></tr>
</table></td></tr></table></body></html>`;
}

// Every outcome is logged, so Netlify > Logs > Functions > submission-created shows exactly what happened.
function done(msg) {
  console.log(`[welcome] ${msg}`);
  return { statusCode: 200, body: msg };
}

exports.handler = async (event) => {
  let payload;
  try {
    payload = JSON.parse(event.body).payload || {};
  } catch {
    return done("ignored: unreadable payload");
  }

  const data = payload.data || {};
  // Only the fan list form (skip only when a different form is clearly named), and skip honeypot hits.
  const form = payload.form_name || data["form-name"] || "";
  if (form && form !== "fanlist") return done(`ignored: form "${form}"`);
  if (data["bot-field"]) return done("ignored: honeypot filled");

  const to = String(data.email || payload.email || "").trim();
  if (!EMAIL_RE.test(to)) return done(`ignored: no valid email (fields: ${Object.keys(data).join(", ") || "none"})`);

  const key = process.env.RESEND_API_KEY;
  if (!key) return done("skipped: RESEND_API_KEY not visible to functions (check its Scopes include Functions)");

  // Tolerate stray spaces, quotes or "mailto:"; if it's still not a valid address, send without it.
  let replyTo = String(process.env.REPLY_TO_EMAIL || "").trim().replace(/^["']+|["']+$/g, "").replace(/^mailto:/i, "").trim();
  const bare = (replyTo.match(/<([^>]+)>$/) || [, replyTo])[1].trim();
  if (replyTo && !EMAIL_RE.test(bare)) {
    console.log("[welcome] REPLY_TO_EMAIL is not a valid address; sending without reply-to");
    replyTo = "";
  }
  const body = {
    from: FROM,
    to: [to],
    subject: SUBJECT,
    html: html(),
    text: text(),
    ...(replyTo ? { reply_to: replyTo, headers: { "List-Unsubscribe": `<mailto:${replyTo}?subject=stop>` } } : {}),
  };

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const detail = await res.text();
    // Never fail the signup itself, whatever Resend says.
    return done(res.ok ? `sent ${detail}` : `resend error ${res.status}: ${detail}`);
  } catch (err) {
    return done(`network error: ${err.message}`);
  }
};

// Exposed for local preview/testing only.
exports._render = { html, text };

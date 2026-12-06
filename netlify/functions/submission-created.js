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

exports.handler = async (event) => {
  let payload;
  try {
    payload = JSON.parse(event.body).payload;
  } catch {
    return { statusCode: 400, body: "bad payload" };
  }

  // Only the fan list form, and skip anything that filled the honeypot.
  if (payload.form_name !== "fanlist") return { statusCode: 200, body: "ignored: other form" };
  const data = payload.data || {};
  if (data["bot-field"]) return { statusCode: 200, body: "ignored: bot" };

  const to = String(data.email || payload.email || "").trim();
  if (!EMAIL_RE.test(to)) return { statusCode: 200, body: "ignored: no valid email" };

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("RESEND_API_KEY is not set; welcome email skipped");
    return { statusCode: 200, body: "skipped: no api key" };
  }

  const replyTo = process.env.REPLY_TO_EMAIL;
  const body = {
    from: FROM,
    to: [to],
    subject: SUBJECT,
    html: html(),
    text: text(),
    ...(replyTo ? { reply_to: replyTo, headers: { "List-Unsubscribe": `<mailto:${replyTo}?subject=stop>` } } : {}),
  };

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    console.error("Resend error", res.status, await res.text());
    return { statusCode: 200, body: "send failed" }; // never fail the signup itself
  }
  return { statusCode: 200, body: "sent" };
};

// Exposed for local preview/testing only.
exports._render = { html, text };

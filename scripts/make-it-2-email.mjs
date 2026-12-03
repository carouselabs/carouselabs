// Anant Goyal's "Make it 2" email (Admin → Broadcasts → Ready-made emails): a
// furry poster and four plush pom-poms. Where an inbox allows it (Apple Mail),
// tapping a pom-pom changes the colour of the whole email; Gmail and Outlook
// get a poster that changes by itself (older Outlook shows its first colour).
//
//   node scripts/make-it-2-email.mjs     writes lib/readyEmailsMakeIt2.ts
//
// The only merge field is {{firstName}}, so it fits any list of leads. Its
// pictures are in public/images/email/make-it-2. buildMakeIt2() takes other
// words too, for a version made for one company (kept outside this repo).
import { writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const IMAGES = "https://carouselabs.com/images/email/make-it-2"
const AVATAR = "https://anantgoyal.in/email-assets/outreach/avatar.png"
// Filled in when sent: opens a reply, already written (lib/readyEmails.ts).
export const REPLY_LINK = "__REPLY_LINK__"
const F = "'Inter Tight','Helvetica Neue',Helvetica,Arial,sans-serif"
const ME = { name: "Anant Goyal", role: "Email design and development", web: "https://anantgoyal.in", email: "hello@anantgoyal.in", linkedin: "https://www.linkedin.com/in/anantgoyal45/" }
const BODY = "#1B1D20"
const SOFT = "#55595F"
// wall: the colour as a flat field; ink: type on it; dark: the strip under the
// poster; mist: the page; button, buttonText: the strip's button.
const THEMES = [
  { id: "sky", wall: "#A7C4E0", ink: "#12202E", dark: "#12202E", mist: "#E6EFF8" },
  { id: "caramel", wall: "#CB9E7A", ink: "#2B160A", dark: "#2B160A", mist: "#F5EAE0" },
  { id: "smoke", wall: "#4A484D", ink: "#F3F0EC", dark: "#232126", mist: "#E7E5E7", light: "#F3F0EC" },
  { id: "cream", wall: "#E4D6C0", ink: "#2A241C", dark: "#2A241C", mist: "#F6F0E6" },
]
const D = THEMES[0]

export const GENERAL = {
  subject: "A fluffy idea for your second order",
  preheader: "The first order is hard. The second is an email.",
  corner: `<a href="${ME.web}" style="color:${SOFT};text-decoration:none;">anantgoyal.in</a>`,
  // One for each colour: its name, and what the strip says when it's picked.
  shades: [
    ["Sky", "Tap a pom-pom.", "The whole email changes shade, without leaving the inbox."],
    ["Caramel", "Start with what they own.", "Open on the shade or product from their first order."],
    ["Smoke", "Let them pick what's next.", "Right here, before they even reach the site."],
    ["Cream", "Make it easy.", "One tap to choose, one tap to buy."],
  ],
  action: { label: "Make one for us", href: REPLY_LINK },
  still: { title: "Made to win the second order.", text: "In Apple Mail, tapping a pom-pom changes the whole email.", action: "Make one for us" },
  greeting: "Hi {{firstName}},",
  headline: "The first order is hard. The second is an email.",
  paragraphs: [
    "I'm Anant. I design and code retention emails, for brands and for agencies that need an extra pair of hands.",
    "This one is plush. Yours would be made of whatever the brand sells.",
  ],
  steps: [
    ["Day 3", "Say thank you", "A useful first email about the exact thing they bought."],
    ["Day 21", "Make it 2", "The email above, filled in from their first order."],
    ["Day 45", "Give a reason", "A refill, a match or a gift, picked from what they own."],
  ],
  proof: ["Three emails, one second order.", "Coded for Klaviyo. Tappable in Apple Mail, a moving poster in Gmail."],
  ask: "Shall I make yours?",
  options: ["The second-order flow", "One email to try", "Extra hands for our team"],
  signOff: "",
  footer: ["You're getting this because I thought it was relevant to your work."],
  replyBody: "Hi Anant,\n\nLet's talk about a second-order email.\n\nOur brand or agency: \nA good time to talk: \n\n",
}

const q = (s) => encodeURIComponent(s.replace(/\r?\n/g, "\r\n"))
const p = (s, css, cls = "") => `<p${cls ? ` class="${cls}"` : ""} style="margin:0;font-family:${F};mso-line-height-rule:exactly;${css}">${s}</p>`
const table = (inner) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-spacing:0;">${inner}</table>`
const section = (inner, { bg, cls = "", pad = "0" }) => `<tr><td${cls ? ` class="${cls}"` : ""} bgcolor="${bg}" style="background-color:${bg};padding:${pad};">${inner}</td></tr>`
const button = (label, { bg, color, href, cls = "", tcls = "" }) => {
  const css = `font-family:${F};font-size:16px;line-height:20px;font-weight:700;color:${color};text-decoration:none;display:inline-block;padding:17px 30px;`
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr><td${cls ? ` class="${cls}"` : ""} align="center" bgcolor="${bg}" style="background-color:${bg};">${href ? `<a href="${href}"${tcls ? ` class="${tcls}"` : ""} style="${css}">${label}</a>` : `<span${tcls ? ` class="${tcls}"` : ""} style="${css}">${label}</span>`}</td></tr></table>`
}

/** The whole email. c: the words, as GENERAL's; images: where its pictures are. */
export function buildMakeIt2(c, { images = IMAGES } = {}) {
  const mailto = (body) => `mailto:${ME.email}?subject=${q(`Re: ${c.subject}`)}&amp;body=${q(body)}`
  const signed = c.signOff ? `\n\n${c.signOff}` : "\n\n"
  const poster = (src, alt) => `<img src="${images}/${src}" width="600" alt="${alt}" style="display:block;width:100%;max-width:600px;height:auto;border:0;font-family:${F};font-size:56px;line-height:60px;font-weight:700;color:${D.ink};">`
  const title = (s) => p(s, "font-size:34px;line-height:38px;font-weight:700;letter-spacing:-1px;color:#FFFFFF;", "bal")
  const small = (s) => p(s, "margin-top:6px;font-size:17px;line-height:25px;color:#E4E6E9;")
  const pom = (i, live) => {
    const inner = `<img src="${images}/pom-${THEMES[i].id}.png" width="96" alt="" class="pom" style="display:block;width:100%;max-width:96px;height:auto;margin:0 auto;border:0;"><span style="display:block;padding-top:8px;font-family:${F};font-size:13px;line-height:17px;font-weight:600;color:#FFFFFF;">${c.shades[i][0]}</span><span class="bar" style="display:block;width:22px;height:3px;margin:8px auto 0 auto;font-size:0;line-height:0;">&nbsp;</span>`
    return `<td width="25%" align="center" valign="top" style="width:25%;padding:0 4px;">${live ? `<label for="t${i + 1}" class="lb l${i + 1}" style="display:block;cursor:pointer;">${inner}</label>` : inner}</td>`
  }
  const poms = (live) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed;"><tr>${THEMES.map((_, i) => pom(i, live)).join("")}</tr></table>`
  const liveButton = c.action.done
    ? `<label for="ad" style="display:inline-block;cursor:pointer;">${button(`<span class="b0">${c.action.label}</span><span class="b1" style="display:none;">&#10003;&nbsp; ${c.action.done}</span>`, { bg: D.wall, color: D.ink, cls: "btn-w", tcls: "btn-t" })}</label>`
    : button(c.action.label, { bg: D.wall, color: D.ink, href: c.action.href, cls: "btn-w", tcls: "btn-t" })

  const inputs = `<!--[if !mso]><!--><input type="checkbox" id="ix" class="ix" checked style="display:none !important;max-height:0;visibility:hidden;">${THEMES.map((_, i) => `<input type="radio" name="shade" id="t${i + 1}" class="s${i + 1}" ${i ? "" : "checked "}style="display:none !important;max-height:0;visibility:hidden;">`).join("")}${c.action.done ? `<input type="checkbox" id="ad" class="ad" style="display:none !important;max-height:0;visibility:hidden;">` : ""}<!--<![endif]-->`
  const live = `<!--[if !mso]><!-->
<div class="live" style="display:none;max-height:0;overflow:hidden;mso-hide:all;">
${THEMES.map((t, i) => `<div class="v v${i + 1}">${poster(`two-${t.id}.jpg`, `Make it 2, in ${c.shades[i][0]} plush`)}</div>`).join("\n")}
<div class="strip" style="background-color:${D.dark};padding:26px 24px 40px 24px;">
${poms(true)}
<div style="padding:22px 8px 0 8px;">${c.shades.map(([, head, line], i) => `<div class="v v${i + 1}">${title(head)}${small(line)}</div>`).join("\n")}
<div style="padding-top:22px;">${liveButton}</div></div>
</div></div>
<!--<![endif]-->`
  const still = `<div class="still">${poster("make-it-2.gif", "Make it 2")}
<div style="background-color:${D.dark};padding:26px 24px 40px 24px;">${poms(false)}<div style="padding:22px 8px 0 8px;">${title(c.still.title)}${small(c.still.text)}<div style="padding-top:22px;">${button(c.still.action, { bg: D.wall, color: D.ink, href: c.action.href })}</div></div></div></div>`

  const step = ([day, head, line], i) => `${table(`<tr><td width="14" bgcolor="#FBFAF8" style="width:14px;background-color:#FBFAF8;border-right:2px dashed #C9C5BE;font-size:0;line-height:0;">&nbsp;</td>
<td bgcolor="#FBFAF8" class="lab" style="background-color:#FBFAF8;padding:22px 24px 24px 24px;">${p(day, `font-size:15px;line-height:20px;font-weight:600;color:${SOFT};`)}${p(head, `margin-top:2px;font-size:26px;line-height:31px;font-weight:700;letter-spacing:-.6px;color:${BODY};`)}${p(line, `margin-top:6px;font-size:16px;line-height:24px;color:${SOFT};`)}</td>
<td width="14" bgcolor="#FBFAF8" style="width:14px;background-color:#FBFAF8;border-left:2px dashed #C9C5BE;font-size:0;line-height:0;">&nbsp;</td></tr>`)}${i === c.steps.length - 1 ? "" : `<div style="height:28px;line-height:28px;font-size:0;">&nbsp;</div>`}`
  const option = (s) => `<tr><td class="rule" style="border-top:2px solid ${D.ink};"><a href="${mailto(`Hi Anant,\n\nLet's start with: ${s}\n\nA good time to talk: ${signed}`)}" class="ink opt" style="display:block;padding:18px 0;font-family:${F};font-size:21px;line-height:27px;font-weight:700;letter-spacing:-.3px;color:${D.ink};text-decoration:none;"><span style="float:right;">&rarr;</span>${s}</a></td></tr>`

  const rows = [
    section(table(`<tr><td valign="middle" width="36" style="width:36px;"><img src="${AVATAR}" width="36" height="36" alt="" style="display:block;width:36px;height:36px;border-radius:36px;border:0;"></td><td valign="middle" style="padding-left:10px;">${p(ME.name, `font-size:16px;line-height:20px;font-weight:700;color:${BODY};`)}</td><td valign="middle" align="right">${p(c.corner, `font-size:14px;line-height:20px;color:${SOFT};text-align:right;`)}</td></tr>`), { bg: D.mist, cls: "mist", pad: "14px 8px 14px 8px" }),
    section(live + still, { bg: D.dark, cls: "strip" }),
    section(`${p(c.greeting, `font-size:18px;line-height:28px;font-weight:700;color:${BODY};`)}
${p(c.headline, `margin-top:8px;font-size:40px;line-height:43px;font-weight:700;letter-spacing:-1.3px;color:${BODY};`, "bal t40")}
${c.paragraphs.map((s, i) => p(s, `margin-top:${i ? 14 : 20}px;font-size:17px;line-height:27px;color:${SOFT};`)).join("\n")}`, { bg: "#FFFFFF", pad: "48px 40px 52px 40px", cls: "pad" }),
    `<tr><td class="plush padl" background="${images}/plush-${D.id}.jpg" bgcolor="${D.wall}" style="background-color:${D.wall};background-image:url('${images}/plush-${D.id}.jpg');background-size:cover;background-position:center;padding:52px 44px;">${c.steps.map(step).join("")}</td></tr>`,
    section(`${p(c.proof[0], `font-size:26px;line-height:31px;font-weight:700;letter-spacing:-.6px;color:${BODY};`, "bal")}
${p(c.proof[1], `margin-top:8px;font-size:17px;line-height:27px;color:${SOFT};`)}
${p(`<a href="${ME.web}" style="color:${BODY};font-weight:700;text-decoration:underline;text-underline-offset:4px;">See more of my work</a>`, "margin-top:16px;font-size:17px;line-height:27px;")}`, { bg: "#FFFFFF", pad: "44px 40px 48px 40px", cls: "pad" }),
    section(`${p(c.ask, `font-size:48px;line-height:50px;font-weight:700;letter-spacing:-1.8px;color:${D.ink};`, "ink bal t48")}
${p("Tap where you'd start. Your reply opens already written.", `margin-top:12px;font-size:17px;line-height:26px;color:${D.ink};`, "ink")}
<div style="padding-top:26px;">${table(`${c.options.map(option).join("")}<tr><td class="rule" style="border-top:2px solid ${D.ink};font-size:0;line-height:0;height:1px;">&nbsp;</td></tr>`)}</div>
<div style="padding-top:24px;">${button("Connect with Anant", { bg: D.ink, color: D.wall, href: REPLY_LINK, cls: "btn-i", tcls: "btn-it" })}</div>
${p(`<a href="${mailto(`Hi Anant,\n\nNot right now. Please check in again around: ${signed}`)}" class="ink" style="color:${D.ink};text-decoration:underline;text-underline-offset:3px;">Not right now</a>`, "margin-top:20px;font-size:16px;line-height:24px;")}`, { bg: D.wall, cls: "wall pad", pad: "52px 40px 48px 40px" }),
    section(table(`<tr><td valign="top" width="56" style="width:56px;"><img src="${AVATAR}" width="56" height="56" alt="Anant Goyal" style="display:block;width:56px;height:56px;border-radius:56px;border:0;"></td><td valign="middle" style="padding-left:16px;">${p(ME.name, `font-size:18px;line-height:23px;font-weight:700;color:${BODY};`)}${p(ME.role, `font-size:15px;line-height:21px;color:${SOFT};`)}${p([["anantgoyal.in", ME.web], [ME.email, `mailto:${ME.email}`], ["LinkedIn", ME.linkedin]].map(([t, h]) => `<a href="${h}" style="color:${BODY};font-weight:600;text-decoration:none;white-space:nowrap;">${t}</a>`).join("&nbsp;&nbsp;&nbsp; "), "margin-top:6px;font-size:15px;line-height:23px;")}</td></tr>`), { bg: "#FFFFFF", pad: "34px 40px 38px 40px", cls: "pad" }),
    section(c.footer.map((s, i) => p(s, `${i ? "margin-top:6px;" : ""}font-size:13px;line-height:20px;color:${SOFT};text-align:center;`)).join(""), { bg: D.mist, cls: "mist", pad: "22px 8px 10px 8px" }),
  ].join("\n")

  const theme = THEMES.slice(1).map((t, k) => {
    const s = `.s${k + 2}:checked ~ .wrap`
    return `    ${s},${s} .mist{background-color:${t.mist} !important;}
    ${s} .wall{background-color:${t.wall} !important;}
    ${s} .strip{background-color:${t.dark} !important;}
    ${s} .ink{color:${t.ink} !important;}
    ${s} .rule{border-color:${t.ink} !important;}
    ${s} .btn-w{background-color:${t.light ?? t.wall} !important;}
    ${s} .btn-t{color:${t.dark} !important;}
    ${s} .btn-i{background-color:${t.ink} !important;}
    ${s} .btn-it{color:${t.light ? t.dark : t.wall} !important;}
    ${s} .plush{background-image:url('${images}/plush-${t.id}.jpg') !important;background-color:${t.wall} !important;}`
  }).join("\n")
  const each = (f) => [1, 2, 3, 4].map(f).join(",")
  // The tapping is in its own <style>: an inbox that can't use it drops only
  // that one, and shows the poster that changes by itself.
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${c.subject}</title>
<!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;600;700&display=swap" rel="stylesheet"><!--<![endif]-->
<!--[if mso]><style>*{font-family:Arial,sans-serif !important;}</style><![endif]-->
<style>
  :root{color-scheme:light only;}
  body{margin:0;padding:0;-webkit-text-size-adjust:100%;}
  img{-ms-interpolation-mode:bicubic;}
  .bal{text-wrap:balance;}
  .opt:hover{text-decoration:underline !important;text-underline-offset:5px;}
  @media screen and (max-width:620px){
    .pad{padding-left:22px !important;padding-right:22px !important;}
    .padl{padding:34px 22px !important;}
    .lab{padding:18px 16px 20px 16px !important;}
    .t40{font-size:34px !important;line-height:37px !important;}
    .t48{font-size:42px !important;line-height:44px !important;}
    .out{padding:0 !important;}
    .mist{padding-left:22px !important;padding-right:22px !important;}
  }
</style>
<style>
  @media screen and (-webkit-min-device-pixel-ratio:0){
    .ix:checked ~ .wrap .live{display:block !important;max-height:none !important;overflow:visible !important;}
    .ix:checked ~ .wrap .still{display:none !important;}
    .live .v{display:none;}
    ${each((i) => `.s${i}:checked ~ .wrap .v${i}`)}{display:block !important;animation:in .5s cubic-bezier(.2,.7,.2,1);}
    .lb .pom{transition:transform .35s cubic-bezier(.3,1.5,.5,1);transform:scale(.92);}
    ${each((i) => `.s${i}:checked ~ .wrap .l${i} .pom`)}{transform:scale(1.1) !important;}
    ${each((i) => `.s${i}:checked ~ .wrap .l${i} .bar`)}{background-color:#FFFFFF !important;}
    .wrap,.mist,.wall,.strip,.btn-w,.btn-i{transition:background-color .4s ease;}
${c.action.done ? `    .ad:checked ~ .wrap .b0{display:none !important;}
    .ad:checked ~ .wrap .b1{display:inline !important;}
` : ""}${theme}
    @keyframes in{from{opacity:.35;transform:scale(1.015);}to{opacity:1;transform:none;} }
  }
  @media (prefers-reduced-motion:reduce){
    .live .v{animation:none !important;}
    .pom,.wrap,.mist,.wall,.strip{transition:none !important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:#FFFFFF;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${c.preheader}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
${inputs}
<div class="wrap" style="background-color:${D.mist};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="out" align="center" style="padding:8px 8px 0 8px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto;">
${rows}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</div>
</body>
</html>`
}

/** The same email in plain words. */
export function makeIt2Text(c) {
  return [
    "Make it 2",
    c.greeting,
    c.headline,
    ...c.paragraphs,
    c.steps.map(([day, head, line]) => `- ${day}: ${head}. ${line}`).join("\n"),
    c.proof.join(" "),
    `See more of my work: ${ME.web}`,
    c.ask,
    c.options.map((s) => `- ${s}`).join("\n"),
    `Reply to this email, or write to ${ME.email}.`,
    `${ME.name}\n${ME.role}\n${ME.web}\n${ME.linkedin}`,
    ...c.footer,
  ].join("\n\n")
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = buildMakeIt2(GENERAL)
  const kb = Buffer.byteLength(html) / 1024
  if (/<script/i.test(html)) throw new Error("The email has a <script>: emails can't")
  if (kb > 95) throw new Error(`The email is ${kb.toFixed(1)} KB: Gmail would clip it`)
  const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "../lib/readyEmailsMakeIt2.ts")
  const line = (name, value) => `export const MAKE_IT_2_${name} = ${JSON.stringify(value)}\n`
  writeFileSync(
    out,
    `// lib/readyEmailsMakeIt2.ts — generated by scripts/make-it-2-email.mjs (don't edit by hand: change the
// words or the look there and run it again). {{firstName}} is filled in for each person; lib/readyEmails.ts lists it.
${line("SUBJECT", GENERAL.subject)}${line("PREVIEW", GENERAL.preheader)}
${line("HTML", html)}
${line("TEXT", makeIt2Text(GENERAL))}
// What the reply buttons' reply starts with.
${line("REPLY", GENERAL.replyBody)}`,
  )
  console.log(`wrote lib/readyEmailsMakeIt2.ts (${kb.toFixed(1)} KB of HTML)`)
}

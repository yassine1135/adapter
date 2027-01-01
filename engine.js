import PostalMime from "postal-mime";
const topics = [
  [
    "Support",
    /\b(outage|error|broken|down|not working|offline|bug|panne|erreur|indisponible)\b/i,
    "Thanks for reporting this. Could you share the affected page, the time you first noticed the issue and the steps to reproduce it? Please leave out passwords and personal data.",
    "Merci pour ce signalement. Pourriez-vous préciser la page concernée, l’heure du problème et les étapes pour le reproduire ? Merci de retirer toute donnée personnelle ou confidentielle.",
  ],
  [
    "Billing",
    /\b(invoice|billing|payment|overdue|refund|facture|paiement|remboursement)\b/i,
    "Thanks for reaching out. Could you confirm the invoice reference and the date of issue so I can check the record?",
    "Merci pour votre message. Pourriez-vous confirmer la référence et la date de la facture afin que je puisse vérifier le dossier ?",
  ],
  [
    "Meeting",
    /\b(meeting|schedule|reschedule|appointment|call|rendez-vous|réunion|disponibilités)\b/i,
    "Could you share two time slots and your time zone? I can then check my availability.",
    "Pourriez-vous proposer deux créneaux et préciser votre fuseau horaire ? Je pourrai ensuite vérifier mes disponibilités.",
  ],
  [
    "Sales",
    /\b(quote|proposal|budget|pricing|estimate|devis|tarif|offre)\b/i,
    "Thanks for your interest. Could you share your project scope, target launch date and budget range? That will help me prepare an estimate.",
    "Merci pour votre intérêt. Pourriez-vous préciser le périmètre du projet, la date de lancement souhaitée et le budget prévu ?",
  ],
  ["Newsletter", /\b(unsubscribe|newsletter|désabonner|digest)\b/i],
];
export function classify(subject, body) {
  const text =
    subject +
    "\n" +
    body.split(
      /^(?:>|On .+ wrote:|Le .+ a écrit :|-----Original Message-----)/im,
    )[0];
  const bulk = topics.at(-1);
  const topic = bulk[1].test(text) ? bulk : topics.find((t) => t[1].test(text));
  const urgent = text
    .replace(/\b(not urgent|no rush|pas urgent|non urgent)\b/gi, "")
    .match(
      /\b(urgent|asap|outage|overdue|blocked|today|aujourd’hui|aujourd'hui|panne|offline|bloqué|immédiatement)\b/iu,
    );
  const level = topic === bulk ? "Low" : urgent ? "High" : "Normal";
  const reason =
    topic === bulk
      ? "Bulk mail signal"
      : urgent
        ? "Priority phrase “" + urgent[0] + "”"
        : "No priority phrase";
  const category = topic?.[0] || "Other";
  const signal = topic
    ? category + " · “" + text.match(topic[1])[0] + "”"
    : "No topic match";
  const lang =
    /\b(bonjour|merci|facture|réunion|devis|paiement|panne|vous|notre|erreur)\b/i.test(
      text,
    )
      ? "fr"
      : "en";
  const drafts = topic?.[2]
    ? {
        en: "Hello,\n\n" + topic[2] + "\n\nBest regards,",
        fr: "Bonjour,\n\n" + topic[3] + "\n\nCordialement,",
      }
    : { en: "", fr: "" };
  return { category, level, reason, signal, lang, drafts, done: false };
}
export async function parse(raw) {
  const m = await PostalMime.parse(raw);
  if (!m.from?.address || !m.subject) throw Error("Missing From or Subject");
  const body = m.text?.trim();
  if (!body) throw Error("A plain-text body is required");
  const address = m.from.address;
  return {
    id: m.messageId || JSON.stringify([address, m.subject, body]),
    sender: m.from.name || address,
    address,
    subject: m.subject,
    body,
    ...classify(m.subject, body),
  };
}
export function order(messages) {
  const rank = { High: 0, Normal: 1, Low: 2 };
  return [...messages].sort(
    (a, b) => Number(a.done) - Number(b.done) || rank[a.level] - rank[b.level],
  );
}

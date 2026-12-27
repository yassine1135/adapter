const Desk = (() => {
  const topics = ["Delivery", "Returns", "Payment", "Hours", "Human review"];
  const languages = ["English", "Français", "الدارجة"];
  const samples = [
    [
      "how long does delivery take|when will my order arrive|shipping time|how many days to deliver|delivery times|do you ship nationwide",
      "quel est le délai de livraison|quand arrive ma commande|combien de jours pour livrer|livraison au maroc",
      "شحال كتاخد التوصيل|فوقاش يوصلني الطلب|وقت التوصيل|شحال ديال الوقت باش توصل|ch7al kayakhod livraison|imta twsel commande",
    ],
    [
      "can I return a product|return policy|exchange an item|how do returns work|can i send it back",
      "politique de retour|comment retourner un article|je peux échanger un produit|faire un retour",
      "واش نقدر نرجع السلعة|بغيت نبدل المنتوج|شروط الارجاع|wach n9der nrje3 produit",
    ],
    [
      "can i pay on delivery|payment methods|do you take cards|cash on delivery|how can i pay",
      "comment payer|moyens de paiement|paiement à la livraison|acceptez vous les cartes",
      "واش نقدر نخلص عند التوصيل|طرق الدفع|كيفاش نخلص|wach kayn paiement a la livraison",
    ],
    [
      "opening hours|when are you open|do you open on sunday|what time do you close|store hours",
      "horaires ouverture|vous êtes ouverts dimanche|à quelle heure fermez vous|heures de travail",
      "وقت الخدمة|فوقاش كتحلو|واش خدامين نهار الحد|شحال كتسدو|fo9ach kat7lo",
    ],
    [
      "my package is missing|damaged item|wrong order|complaint|refund|charged twice|order tracking|cancel my order|late delivery|speak to a person",
      "colis perdu|produit cassé|réclamation|remboursement|suivi de commande|annuler ma commande|livraison en retard|parler au responsable",
      "الطلب ضاع|السلعة مهرسة|بغيت فلوسي|شكاية|تأخر التوصيل|بغيت نهضر مع المسؤول",
    ],
  ];
  const answers = [
    [
      "Standard delivery within Morocco takes 2–4 business days after dispatch.",
      "La livraison standard au Maroc prend 2 à 4 jours ouvrés après expédition.",
      "التوصيل العادي فالمغرب كياخد من يومين حتى لـ 4 أيام ديال الخدمة من بعد الإرسال.",
    ],
    [
      "Unused items in their original packaging can be returned within 14 days of receipt.",
      "Les articles non utilisés dans leur emballage d’origine peuvent être retournés sous 14 jours après réception.",
      "يمكن ليك ترجع المنتوج فـ 14 يوم من بعد الاستلام إلا ما تستعملش وباقي فالتغليف ديالو.",
    ],
    [
      "We accept cards and cash on delivery.",
      "Nous acceptons les cartes bancaires et le paiement en espèces à la livraison.",
      "كتقدر تخلص بالبطاقة البنكية أو كاش عند التوصيل.",
    ],
    [
      "Our shop opens Monday through Saturday, 9 am to 6 pm, Casablanca time.",
      "Notre boutique est ouverte du lundi au samedi de 9 h à 18 h, heure de Casablanca.",
      "المحل محلول من الاثنين للسبت من 9 دالصباح حتى لـ6 دالعشية بتوقيت كازا.",
    ],
  ];
  function tokens(text) {
    return (
      text
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .match(/[\p{L}\p{N}]+/gu)
        ?.filter(
          (w) =>
            ![
              "i",
              "do",
              "a",
              "are",
              "you",
              "my",
              "the",
              "is",
              "de",
              "le",
              "la",
              "vous",
              "un",
              "je",
              "واش",
              "بغيت",
              "نقدر",
            ].includes(w),
        ) || []
    );
  }
  function train(examples) {
    const docs = [];
    examples.forEach((row, topic) =>
      row.forEach((group, lang) =>
        group
          .split("|")
          .forEach((q) =>
            docs.push({ topic, lang, q, words: new Set(tokens(q)) }),
          ),
      ),
    );
    const counts = new Map();
    for (const doc of docs)
      for (const w of doc.words) counts.set(w, (counts.get(w) || 0) + 1);
    const weight = (w) =>
      (1 + Math.log((docs.length + 1) / (1 + (counts.get(w) || 0)))) ** 2;
    const norm = (words) =>
      Math.sqrt([...words].reduce((s, w) => s + weight(w), 0));
    for (const doc of docs) doc.norm = norm(doc.words);
    return (text) => {
      const words = new Set(tokens(text));
      const length = norm(words);
      const ranked = docs
        .map((doc) => {
          let dot = 0;
          for (const w of doc.words) if (words.has(w)) dot += weight(w);
          return { ...doc, score: dot / (length * doc.norm || 1) };
        })
        .sort((a, b) => b.score - a.score);
      const first = ranked[0];
      const second = ranked.find((x) => x.topic !== first.topic);
      const risk = ranked.find(
        (x) => x.topic === 4 && [...x.words].every((w) => words.has(w)),
      );
      const review =
        Boolean(risk) ||
        first.topic === 4 ||
        first.score < 0.38 ||
        first.score - second.score < 0.09;
      return {
        topic: review ? 4 : first.topic,
        lang: /\p{Script=Arabic}/u.test(text) ? 2 : first.lang,
        match: first.q,
        score: Math.round(first.score * 100),
        reason:
          risk || first.topic === 4
            ? "Service issue"
            : first.score < 0.38
              ? "Weak match"
              : review
                ? "Multiple possible topics"
                : "FAQ match",
      };
    };
  }
  return { train, samples, topics, languages, answers };
})();
if (typeof module !== "undefined") module.exports = Desk;

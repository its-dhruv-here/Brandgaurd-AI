import data from "../../backend/ml/caption_scenes.json";

const scenes = data.scenes.map(([pattern, angles]) => [new RegExp(`\\b(?:${pattern})\\b`, "i"), angles]);
const commonWords = new Set(("and are can does for from has have her his its looks next one out photo picture " +
  "some that the their there these they this those through was were what when where which who will with would you your").split(" "));

function findScene(description) {
  return scenes.find(([pattern]) => pattern.test(description))?.[1] ?? data.fallback;
}

function asSentence(text) {
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

export function writeCaptionOptions(description, tone) {
  const subject = description.trim().replace(/\s+/g, " ").replace(/[.!? ]+$/, "")
    .replace(/^(?:there (?:is|are)\s+|(?:(?:a|an|the)\s+)?(?:photo(?:graph)?|picture|image) of\s+)/i, "");
  const scene = findScene(subject);
  const cleaned = subject.replace(/^a bunch of\s+/i, "").replace(/\b(?:sitting |resting )?on top of\b/gi, "on")
    .replace(/\blaying on\b/gi, "lying on");
  const detail = asSentence(cleaned || description);
  const options = {
    playful: [scene.playful, `${scene.story}\n${detail}`, `${scene.playful}\n${detail}`],
    luxury: [scene.polished, `${detail}\n${scene.polished}`, `${scene.polished}\n${detail}`],
    corporate: [scene.professional, `${detail}\n${scene.story}`, `${scene.professional}\n${detail}`],
  };
  if (tone === "minimal") {
    const concise = asSentence(cleaned.replace(/^(?:a|an|the)\s+/i, "").replace(/\bon the shore of\b/gi, "by") || cleaned);
    return { hook: `${scene.hook}\n${concise}`, story: concise, conversation: `${concise}\n${scene.question}` };
  }
  const [hook, story, questionLead] = Object.hasOwn(options, tone)
    ? options[tone]
    : [scene.hook, `${scene.story}\n${detail}`, detail];
  return { hook: `${hook}\n${detail}`, story, conversation: `${questionLead}\n${scene.question}` };
}

export function draftFeedback(caption, hashtagCount, hasCta, description) {
  const feedback = [];
  if (description) {
    const words = new Set(caption.toLowerCase().match(/\p{L}+/gu) ?? []);
    const details = new Set(description.toLowerCase().match(/\p{L}+/gu) ?? []);
    const shared = [...details].filter((word) => word.length > 2 && words.has(word) && !commonWords.has(word)).slice(0, 3);
    const tip = shared.length ? `Your draft mentions ${shared.map((word) => `“${word}”`).join(", ")}.`
      : "Try mentioning a visible detail in your opening line.";
    feedback.push({ label: "Photo detail", detail: `The caption model sees “${description.replace(/[. ]+$/, "")}”. ${tip}` });
  }

  let action = "Give readers one easy question to answer or a clear next step.";
  if (hasCta) action = "Your draft gives readers a question or a clear next step.";
  else if (description) action = `Try ending with “${findScene(description).question}”`;
  feedback.push({ label: "Call to action", detail: action });
  if (caption.length < 40) feedback.push({ label: "Caption length", detail: "Add a concrete detail to give readers more context." });
  if (caption.length > 250) feedback.push({ label: "Caption length", detail: "Put your main point in the first sentence so readers see it early." });
  if (hashtagCount > 5) feedback.push({ label: "Hashtags", detail: `You used ${hashtagCount} hashtags. Keep the ones most relevant to this post.` });
  if ((caption.match(/!/g) ?? []).length > 2) feedback.push({ label: "Punctuation", detail: "Save the exclamation marks for the line you want to emphasize." });
  return feedback;
}

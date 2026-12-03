import { AutoProcessor, env, Florence2ForConditionalGeneration, pipeline, RawImage } from "@huggingface/transformers";

env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;

const loaders = new Map();
const descriptions = new Map();
const moderationLabels = ["toxic", "severe_toxic", "obscene", "threat", "insult", "identity_hate"];

function loadModel(name, load) {
  if (!loaders.has(name)) {
    loaders.set(name, load().catch((error) => {
      loaders.delete(name);
      throw error;
    }));
  }
  return loaders.get(name);
}

function loadCaptionModel() {
  const repository = "onnx-community/Florence-2-base-ft";
  const revision = "e88a44eaf3791a35eae0c5a47b3dbcd36e67eb6f";
  return Promise.all([
    AutoProcessor.from_pretrained(repository, { revision }),
    Florence2ForConditionalGeneration.from_pretrained(repository, {
      revision,
      device: "wasm",
      dtype: { embed_tokens: "q8", vision_encoder: "q4", encoder_model: "q4", decoder_model_merged: "q4" },
    }),
  ]);
}

export async function describeImage(file) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const key = new Uint8Array(digest).join(",");
  if (descriptions.has(key)) return descriptions.get(key);

  let image;
  try {
    image = await RawImage.fromBlob(file);
  } catch {
    throw new Error("Choose a photo your browser can open, such as a JPG, PNG, or WebP.");
  }
  const [processor, model] = await loadModel("caption", loadCaptionModel);
  const task = "<CAPTION>";
  const inputs = await processor(image, processor.construct_prompts(task));
  const tokens = await model.generate({ ...inputs, max_new_tokens: 32 });
  const [text] = processor.batch_decode(tokens, { skip_special_tokens: false });
  const description = processor.post_process_generation(text, task, image.size)[task].trim();
  if (!description) throw new Error("The model returned an empty caption. Try another photo.");
  descriptions.set(key, description);
  if (descriptions.size > 8) descriptions.delete(descriptions.keys().next().value);
  return description;
}

export async function classifyComment(text) {
  const classifier = await loadModel("moderation", () => pipeline("text-classification", "Xenova/toxic-bert", {
    revision: "65cbc2607cb7fad64f98d1e8a5a3d1f8577895fd", device: "wasm", dtype: "q8",
  }));
  const result = await classifier(text, { top_k: null });
  const scores = Object.fromEntries(moderationLabels.map((label) => [label, 0]));
  for (const { label, score } of result) {
    const key = label.toLowerCase();
    if (Object.hasOwn(scores, key)) scores[key] = Number(score.toFixed(4));
  }
  const flagged = Object.values(scores).some((score) => score >= 0.5);
  return { text, scores, flagged, status: flagged ? "pending_review" : "approved" };
}

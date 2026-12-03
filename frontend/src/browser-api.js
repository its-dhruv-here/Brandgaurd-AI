import { openDB } from "idb";
import { draftFeedback, writeCaptionOptions } from "./browser-copy";

let database;
let worker;
let nextRequestId = 0;
const pending = new Map();

function storage() {
  database ??= openDB("brandguard-ai-studio", 1, {
    upgrade(db) {
      db.createObjectStore("posts", { keyPath: "id", autoIncrement: true });
    },
    terminated() {
      database = undefined;
    },
  }).catch((error) => {
    database = undefined;
    throw new Error("Your browser couldn't open saved posts. Check its site storage settings.", { cause: error });
  });
  return database;
}

function runModel(operation, input) {
  if (!worker) {
    worker = new Worker(new URL("./browser-worker.js", import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data: { id, result, error } }) => {
      const request = pending.get(id);
      pending.delete(id);
      if (error) request.reject(new Error(error));
      else request.resolve(result);
    });
    worker.addEventListener("error", () => {
      worker.terminate();
      worker = undefined;
      for (const request of pending.values()) {
        request.reject(new Error("Couldn't start the AI models in this browser. Reload and try again."));
      }
      pending.clear();
    });
  }
  return new Promise((resolve, reject) => {
    const id = ++nextRequestId;
    worker.postMessage({ id, operation, input });
    pending.set(id, { resolve, reject });
  });
}

export async function generateCaption(image, tone) {
  const description = await runModel("describeImage", image);
  const options = writeCaptionOptions(description, tone);
  return { caption: options.hook, options, tone_applied: tone !== "default", image_description: description };
}

export async function predictEngagement(caption, hashtagCount, hasCta, imageDescription, image) {
  let description = imageDescription;
  let photoUnavailable = false;
  if (image && !description) {
    try {
      description = await runModel("describeImage", image);
    } catch {
      photoUnavailable = true;
    }
  }
  const feedback = draftFeedback(caption, hashtagCount, hasCta, description);
  if (photoUnavailable) feedback.unshift({ label: "Photo detail", detail: "Photo analysis is unavailable. Try again to check the photo." });
  return { caption_feedback: feedback, predicted_engagement_score: null, image_description: description };
}

export async function createPost(caption) {
  const post = { caption, comments: [] };
  const db = await storage();
  const id = await db.add("posts", post);
  return { ...post, id };
}

export async function listPosts() {
  return (await storage()).getAll("posts");
}

export async function addComment(postId, text) {
  const moderation = await runModel("classifyComment", text);
  const db = await storage();
  const transaction = db.transaction("posts", "readwrite");
  const post = await transaction.store.get(postId);
  if (!post) throw new Error("This post could not be found.");
  const comment = { id: crypto.randomUUID(), post_id: postId, text, moderation, created_at: Date.now() };
  post.comments.push(comment);
  await transaction.store.put(post);
  await transaction.done;
  return comment;
}

export async function getReviewQueue() {
  return (await listPosts()).flatMap(({ comments }) => comments)
    .filter(({ moderation }) => moderation.status === "pending_review")
    .sort((first, second) => first.created_at - second.created_at);
}

async function setCommentStatus(commentId, status) {
  const db = await storage();
  const transaction = db.transaction("posts", "readwrite");
  const posts = await transaction.store.getAll();
  const post = posts.find(({ comments }) => comments.some(({ id }) => id === commentId));
  if (!post) throw new Error("This comment could not be found.");
  const comment = post.comments.find(({ id }) => id === commentId);
  comment.moderation.status = status;
  await transaction.store.put(post);
  await transaction.done;
  return comment;
}

export const approveComment = (id) => setCommentStatus(id, "approved");
export const rejectComment = (id) => setCommentStatus(id, "rejected");

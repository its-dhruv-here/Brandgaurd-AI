import { classifyComment, describeImage } from "./browser-models";

const operations = { classifyComment, describeImage };
let queue = Promise.resolve();

self.addEventListener("message", ({ data: { id, operation, input } }) => {
  // Keep the two models from initializing or running inference at the same time.
  queue = queue.then(async () => {
    try {
      const result = await operations[operation](input);
      self.postMessage({ id, result });
    } catch (error) {
      console.error("BrandGuard model request failed", error);
      const subject = operation === "describeImage" ? "photo captioning" : "comment moderation";
      self.postMessage({ id, error: `Couldn't run ${subject}. Check your connection and try again.` });
    }
  });
});

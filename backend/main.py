"""BrandGuard AI API. Run with `uvicorn main:app --reload --port 8000`."""

import asyncio
import io
import logging
from contextlib import asynccontextmanager, suppress
from hashlib import sha256

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

from ml.caption import describe_image, preload_caption_model, write_caption_options
from ml.engagement import predict_engagement
from ml.toxicity import classify_comment


@asynccontextmanager
async def lifespan(_app: FastAPI):
    warmup = asyncio.create_task(run_in_threadpool(preload_caption_model))
    try:
        yield
    finally:
        warmup.cancel()
        with suppress(asyncio.CancelledError):
            await warmup


app = FastAPI(title="BrandGuard AI", lifespan=lifespan)
logger = logging.getLogger(__name__)

MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_IMAGE_PIXELS = 64_000_000
IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}

# Allows your React frontend (running on a different port) to call this API.
# Tighten allow_origins to your real frontend URL before deploying.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory demo data is updated on the event loop. Model inference runs in a worker.
POSTS = []
COMMENTS = []


@app.get("/api/health")
def health():
    return {"status": "ok"}


def read_image(image: UploadFile) -> tuple[Image.Image, bytes]:
    image_bytes = image.file.read(MAX_IMAGE_BYTES + 1)
    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "Choose an image that is 10 MB or smaller.")

    try:
        with Image.open(io.BytesIO(image_bytes)) as source:
            if source.format not in IMAGE_FORMATS:
                raise HTTPException(415, "Choose a JPEG, PNG, or WebP image.")
            if source.width * source.height > MAX_IMAGE_PIXELS:
                raise HTTPException(413, "Choose an image with 64 megapixels or fewer.")
            pil_image = ImageOps.exif_transpose(source).convert("RGB")
    except Image.DecompressionBombError as error:
        raise HTTPException(413, "Choose an image with 64 megapixels or fewer.") from error
    except (UnidentifiedImageError, OSError, ValueError) as error:
        raise HTTPException(422, "This image could not be read. Choose a valid JPEG, PNG, or WebP.") from error
    return pil_image, sha256(image_bytes).digest()


@app.post("/api/caption")
def caption_endpoint(image: UploadFile = File(...), tone: str = Form("default")):
    pil_image, image_key = read_image(image)
    try:
        with pil_image:
            description = describe_image(pil_image, image_key=image_key)
        options, tone_applied = write_caption_options(description, tone)
    except Exception as error:
        logger.exception("Caption generation failed")
        raise HTTPException(503, "Caption generation is unavailable. Check the backend and try again.") from error
    return {
        "caption": options.get("hook", ""),
        "tone": tone,
        "tone_applied": tone_applied,
        "options": options,
        "image_description": description,
    }


@app.post("/api/posts")
async def create_post(caption: str = Form(...)):
    caption = caption.strip()
    if not caption:
        raise HTTPException(422, "Write a caption before saving the post.")
    post = {"id": len(POSTS) + 1, "caption": caption, "comments": []}
    POSTS.append(post)
    return post


@app.get("/api/posts")
async def list_posts():
    return POSTS


@app.post("/api/posts/{post_id}/comments")
async def add_comment(post_id: int, text: str = Form(...)):
    post = next((post for post in POSTS if post["id"] == post_id), None)
    if post is None:
        raise HTTPException(404, "This post could not be found.")
    text = text.strip()
    if not text:
        raise HTTPException(422, "Write a comment before submitting it.")
    try:
        result = await run_in_threadpool(classify_comment, text)
    except Exception as error:
        logger.exception("Comment moderation failed")
        raise HTTPException(503, "Comment moderation is unavailable. Check the backend and try again.") from error

    comment = {
        "id": len(COMMENTS) + 1,
        "post_id": post_id,
        "text": text,
        "moderation": result,
    }
    COMMENTS.append(comment)
    post["comments"].append(comment)
    return comment


@app.get("/api/review-queue")
async def review_queue():
    """Comments flagged by the classifier, waiting for a human moderator."""
    return [c for c in COMMENTS if c["moderation"]["flagged"] and c["moderation"]["status"] == "pending_review"]


@app.post("/api/review-queue/{comment_id}/approve")
async def approve_comment(comment_id: int):
    return set_comment_status(comment_id, "approved")


@app.post("/api/review-queue/{comment_id}/reject")
async def reject_comment(comment_id: int):
    return set_comment_status(comment_id, "rejected")


def set_comment_status(comment_id: int, status: str):
    comment = next((comment for comment in COMMENTS if comment["id"] == comment_id), None)
    if comment is None:
        raise HTTPException(404, "This comment could not be found.")
    comment["moderation"]["status"] = status
    return comment


@app.post("/api/predict-engagement")
def engagement_endpoint(
    caption: str = Form(...),
    hashtag_count: int = Form(0, ge=0),
    has_cta: bool = Form(False),
    image_description: str = Form("", max_length=500),
    image: UploadFile | None = File(None),
):
    caption = caption.strip()
    if not caption:
        raise HTTPException(422, "Write a caption before reviewing the draft.")

    description = image_description.strip()
    if image is not None and not description:
        pil_image, image_key = read_image(image)
        try:
            with pil_image:
                description = describe_image(pil_image, image_key=image_key)
        except Exception:
            logger.exception("Photo analysis for draft feedback failed")

    try:
        result = predict_engagement(caption, hashtag_count, has_cta, image_description=description)
    except Exception as error:
        logger.exception("Engagement prediction failed")
        raise HTTPException(503, "Draft feedback is unavailable. Check the backend and try again.") from error
    if image is not None and not description:
        result["caption_feedback"].insert(0, {
            "label": "Photo detail",
            "detail": "Photo analysis is unavailable. Try again to check the photo.",
        })
    return {**result, "image_description": description}

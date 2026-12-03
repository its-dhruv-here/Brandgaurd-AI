"""Describe an image with BLIP and turn the description into social captions."""

import json
import logging
import os
from collections import OrderedDict
from threading import Lock

from PIL import Image

from ml.caption_copy import OPTION_STYLES, local_options

logger = logging.getLogger(__name__)

_MODEL_NAME = "Salesforce/blip-image-captioning-base"
_TONE_INSTRUCTIONS = {
    "default": "Conversational, specific, and easy to read.",
    "playful": "Light and witty. Keep the joke relevant to the subject.",
    "luxury": "Restrained, polished, and precise. Avoid stock luxury phrases.",
    "minimal": "Use the fewest words that carry the idea. Keep each option under 100 characters.",
    "corporate": "Professional and human. Avoid buzzwords and sales claims.",
}

_model_lock = Lock()
_processor = None
_model = None
_description_lock = Lock()
_descriptions: OrderedDict[bytes, str] = OrderedDict()
_DESCRIPTION_CACHE_SIZE = 32


def _load(*, cache_only: bool = False):
    global _processor, _model
    with _model_lock:
        if _model is None:
            from huggingface_hub import snapshot_download
            from transformers import BlipForConditionalGeneration, BlipProcessor

            logger.info("Loading the BLIP image caption model")
            try:
                cached_path = snapshot_download(_MODEL_NAME, local_files_only=True)
                processor = BlipProcessor.from_pretrained(cached_path, local_files_only=True)
                model = BlipForConditionalGeneration.from_pretrained(cached_path, local_files_only=True)
            except OSError:
                if cache_only:
                    raise
                processor = BlipProcessor.from_pretrained(_MODEL_NAME)
                model = BlipForConditionalGeneration.from_pretrained(_MODEL_NAME)
            model.eval()
            _processor, _model = processor, model
    return _processor, _model


def preload_caption_model():
    try:
        _load(cache_only=True)
    except OSError:
        logger.info("BLIP is not cached. It will load on the first caption request.")
    except Exception:
        logger.exception("Caption model warmup failed")


def describe_image(image: Image.Image, *, image_key: bytes | None = None) -> str:
    # Check the cache and run inference together so duplicate requests share one description.
    with _description_lock:
        if image_key is not None and image_key in _descriptions:
            _descriptions.move_to_end(image_key)
            return _descriptions[image_key]

        import torch

        processor, model = _load()
        inputs = processor(image, return_tensors="pt")
        with torch.inference_mode():
            output = model.generate(**inputs, max_new_tokens=24, repetition_penalty=1.5)

        description = processor.decode(output[0], skip_special_tokens=True).strip()
        if image_key is not None and description:
            _descriptions[image_key] = description
            if len(_descriptions) > _DESCRIPTION_CACHE_SIZE:
                _descriptions.popitem(last=False)
        return description


def write_caption_options(description: str, tone: str) -> tuple[dict[str, str], bool]:
    if not description:
        return {}, False

    requested_tone = tone.strip().lower()
    tone_key = requested_tone if requested_tone in _TONE_INSTRUCTIONS else "default"
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if api_key:
        options = _rewrite_with_groq(description, tone_key, api_key)
        if options:
            return options, requested_tone in _TONE_INSTRUCTIONS

    return local_options(description, tone_key), tone_key != "default"


def _rewrite_with_groq(description: str, tone_key: str, api_key: str) -> dict[str, str]:
    try:
        from openai import OpenAI

        with OpenAI(
            base_url="https://api.groq.com/openai/v1",
            api_key=api_key,
            timeout=20.0,
            max_retries=0,
        ) as client:
            response = client.chat.completions.create(
                model="openai/gpt-oss-20b",
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "Write three distinct, post-ready social captions from an image description. "
                            "Return only a JSON object with keys hook, story, and conversation. "
                            "Start hook with a specific opening line that earns attention. "
                            "Give story a point of view or a brief observation. "
                            "End conversation with one genuine, easy-to-answer question about the subject. "
                            "Use one or two short sentences per option. Avoid generic hype, hashtags, "
                            "engagement bait, and promises of reach. Keep visible details grounded in "
                            "the description. Leave out invented people, locations, events, and claims."
                        ),
                    },
                    {
                        "role": "user",
                        "content": json.dumps({
                            "tone": _TONE_INSTRUCTIONS[tone_key],
                            "image_description": description,
                        }),
                    },
                ],
                temperature=0.7,
            )

            raw = (response.choices[0].message.content or "").strip()
            captions = json.loads(raw.removeprefix("```json").removeprefix("```").removesuffix("```").strip())
            limit = 100 if tone_key == "minimal" else 350
            options = {style: captions[style].strip() for style in OPTION_STYLES}
            if any(not caption or len(caption) > limit for caption in options.values()):
                return {}
            if len({caption.casefold() for caption in options.values()}) != len(OPTION_STYLES):
                return {}
            return options
    except Exception as error:
        logger.warning("Caption rewrite failed (%s)", type(error).__name__)
        return {}

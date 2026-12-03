"""Compose post-ready caption options from the image model's description."""

import json
import re
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Angles:
    hook: str
    story: str
    question: str
    playful: str
    polished: str
    professional: str


# Keep the caption prompts available to both the Python and browser builds.
_SCENE_DATA = json.loads(Path(__file__).with_name("caption_scenes.json").read_text(encoding="utf-8"))
_SCENES = tuple(
    (re.compile(rf"\b(?:{pattern})\b", re.IGNORECASE), Angles(**angles))
    for pattern, angles in _SCENE_DATA["scenes"]
)
_FALLBACK = Angles(**_SCENE_DATA["fallback"])

OPTION_STYLES = ("hook", "story", "conversation")


def _scene_for(description: str) -> Angles:
    return next(
        (angles for pattern, angles in _SCENES if pattern.search(description)),
        _FALLBACK,
    )


def suggest_question(description: str) -> str:
    return _scene_for(description).question


def local_options(description: str, tone: str) -> dict[str, str]:
    cleaned = " ".join(description.split()).rstrip(".!? ")
    cleaned = re.sub(
        r"^(?:there (?:is|are)\s+|(?:(?:a|an|the)\s+)?(?:photo(?:graph)?|picture|image) of\s+)",
        "", cleaned, flags=re.IGNORECASE,
    )
    scene = _scene_for(cleaned)
    cleaned = re.sub(r"^a bunch of\s+", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\b(?:sitting |resting )?on top of\b", "on", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\blaying on\b", "lying on", cleaned, flags=re.IGNORECASE)
    detail = f"{cleaned[:1].upper()}{cleaned[1:]}." if cleaned else description

    hook = scene.hook
    story = scene.story
    question_lead = detail
    if tone == "playful":
        hook = scene.playful
        question_lead = f"{scene.playful}\n{detail}"
    elif tone == "luxury":
        hook = scene.polished
        story = f"{detail}\n{scene.polished}"
        question_lead = f"{scene.polished}\n{detail}"
    elif tone == "corporate":
        hook = scene.professional
        story = f"{detail}\n{scene.story}"
        question_lead = f"{scene.professional}\n{detail}"
    elif tone == "minimal":
        concise = re.sub(r"^(?:a|an|the)\s+", "", cleaned, flags=re.IGNORECASE)
        concise = re.sub(r"\bon the shore of\b", "by", concise, flags=re.IGNORECASE)
        if concise:
            detail = f"{concise[0].upper()}{concise[1:]}."
        return {
            "hook": f"{hook}\n{detail}",
            "story": detail,
            "conversation": f"{detail}\n{scene.question}",
        }

    if tone not in {"luxury", "corporate"}:
        story = f"{story}\n{detail}"
    return {
        "hook": f"{hook}\n{detail}",
        "story": story,
        "conversation": f"{question_lead}\n{scene.question}",
    }

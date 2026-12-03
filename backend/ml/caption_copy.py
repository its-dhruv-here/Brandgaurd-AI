"""Compose post-ready caption options from the image model's description."""

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class Angles:
    hook: str
    story: str
    question: str
    playful: str
    polished: str
    professional: str


# Each angle is an editorial prompt about the detected subject. Image details
# come from BLIP, so the extra copy avoids claiming a location, result, or offer.
_SCENES = (
    (r"pizza|flatbread", Angles(
        "Pick a side before the first slice.",
        "This is where 'just one slice' gets tricky.",
        "Are you going for the crust first or saving it for last?",
        "The last slice has entered negotiations.",
        "A slice worth sitting down for.",
        "The ingredients are on full display.",
    )),
    (r"dog|puppy|retriever|cat|kitten", Angles(
        "Some faces deserve the whole frame.",
        "One look and suddenly this is their account.",
        "What would you caption that expression?",
        "The star of the feed has arrived.",
        "A small moment that deserves a second look.",
        "A portrait with a clear subject and plenty of personality.",
    )),
    (r"runn(?:ing|er)|athlet\w*|gym|treadmill|workout", Angles(
        "The finish gets the cheers. The stride earns them.",
        "One movement is easy to miss. The work adds up.",
        "What are you working toward in your next session?",
        "Someone forgot to tell the legs it was a photo.",
        "Focus, captured in motion.",
        "This frame puts the stride in focus.",
    )),
    (r"car|automobile|sedan|convertible|vehicle|motorcycle", Angles(
        "Some cars make you take the long way home.",
        "The details are the reason to give this car a second look.",
        "What caught your eye first, the shape or the color?",
        "This is my excuse for taking the scenic route.",
        "A closer look at the lines that give this car its character.",
        "A closer look at the shape and finish of the car.",
    )),
    (r"clothes|clothing|garment\w*|wardrobe|shirt\w*|dress\w*|outfit\w*", Angles(
        "Start with the piece you would wear again tomorrow.",
        "One piece can set the direction for an entire outfit.",
        "Which piece would you build an outfit around?",
        "The 'nothing to wear' argument is losing ground.",
        "A closer look at what makes a wardrobe come together.",
        "Start with the pieces that set the direction for the outfit.",
    )),
    (r"skin ?care|serum|cleanser|cosmetic\w*|lotions?|beauty", Angles(
        "Give the little details a full frame.",
        "Sometimes the simplest way to show a product is to give it room.",
        "Which detail did you notice first?",
        "The products called. They wanted their own photo.",
        "A study in form and finish.",
        "A simple way to show a product lineup.",
    )),
    (r"mugs?|coffees?|tea cups?", Angles(
        "A good mug earns a permanent spot on the desk.",
        "The first sip gets all the credit. The mug does some of the work.",
        "What would you pour first?",
        "This is my formal excuse to make another cup.",
        "A small ritual, given its own frame.",
        "A closer look at an everyday piece of drinkware.",
    )),
    (r"laptop|computer|keyboard|headphones|monitor|desk setup", Angles(
        "The best part of a setup is the thing you actually use.",
        "The useful parts of a desk setup often go unnoticed.",
        "What would you keep if you had to simplify this setup?",
        "One quick desk photo before any cables move.",
        "A closer look at the tools behind the work.",
        "A workspace with the essentials within reach.",
    )),
    (r"notebooks?|books?|pencils?|pens?|reading|studying", Angles(
        "Every good idea needs a place to land.",
        "Before the work gets complicated, it can start with a single page.",
        "What are you learning or working on this week?",
        "The page is open. That counts as a start.",
        "Room for a new idea.",
        "A look at the materials for a study session.",
    )),
    (r"living room|armchairs?|sofas?|couch(?:es)?|interior|dining room", Angles(
        "Every room has a spot you would claim first.",
        "The arrangement gives your eye a path through the room.",
        "Where would you sit first?",
        "I call dibs on the best seat.",
        "A closer look at the room and the details that shape it.",
        "The layout is the focus of this room photo.",
    )),
    (r"lakes?|seashore|shore|beach|ocean|boathouse|river", Angles(
        "Would you swap your desk for a seat by this water?",
        "I would give this view five minutes with no plan.",
        "Who would you bring along for a day by the water?",
        "Adding 'stare at the water' to the agenda.",
        "A view worth taking in slowly.",
        "The waterside setting gives this photo its focus.",
    )),
    (r"forest|hiking|trail|mountain\w*|woodland|waterfall", Angles(
        "The route is worth its own photo.",
        "Getting there is a part of the day worth keeping.",
        "Would you take this route or keep looking for another?",
        "I can think of worse reasons to take the long way.",
        "Time to take in the landscape.",
        "A closer look at the landscape along the route.",
    )),
)

_FALLBACK = Angles(
    "Take a second look at this frame.",
    "One frame. A few details worth noticing.",
    "What caught your eye first?",
    "I want to hear the caption you would give this.",
    "A closer look at the details in frame.",
    "One image with a clear focal point.",
)

OPTION_STYLES = ("hook", "story", "conversation")


def _scene_for(description: str) -> Angles:
    return next(
        (angles for pattern, angles in _SCENES if re.search(rf"\b(?:{pattern})\b", description, re.IGNORECASE)),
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

import React, { useState } from "react";
import { IS_FRONTEND_PREVIEW } from "./api";
import { Icon } from "./ui";

export const DEMO_COMMENTS = [
  { label: "Friendly", text: "Thanks for sharing. I’d love to visit this lake!" },
  { label: "Insult", text: "You are an idiot." },
];

const steps = [
  { title: "Draft a post", summary: "Turn a photo into a caption.",
    detail: "On Draft, select Browse sample photos and pick an image. Select Generate caption, then choose Hook-first, Story, or Question before saving." },
  { title: "Check the comments", summary: "See what the model flags.",
    detail: "On Posts, use the Friendly and Insult examples. Select Check comment after each one to see how the classifier handles both." },
  { title: "Make the final call", summary: "Approve or reject flagged comments.",
    detail: "On Review, see why a comment was flagged, then approve or reject it. Show that a person makes the final decision." },
];

export function DraftIntro({ onSample, disabled }) {
  const [playing, setPlaying] = useState(true);

  return (
    <section className="draft-intro" aria-labelledby="studio-heading">
      <div className="intro-copy">
        <h1 id="studio-heading" aria-label="Create with confidence.">
          <span className="headline-lead" aria-hidden="true"><span>Create with</span></span>
          <em aria-hidden="true" className="rotating-word" data-playing={playing}>
            <span>confidence.</span>
            <span>clarity.</span>
            <span>care.</span>
            <span>purpose.</span>
          </em>
        </h1>
        <button type="button" className="motion-toggle icon-button"
          aria-label={playing ? "Pause headline animation" : "Play headline animation"}
          onClick={() => setPlaying((current) => !current)}>
          <Icon name={playing ? "pause" : "play"} size={14} />
        </button>
        <p>Write a caption from a photo. Check the conversation.<br className="intro-break" /> Decide what stays.</p>
      </div>
      <section className="flow" aria-labelledby="flow-title">
        <header className="flow-heading">
          <h2 id="flow-title">One post, three steps</h2>
          <Icon name="layers" size={19} />
        </header>
        <ol>
          {steps.map(({ title, summary }, index) => (
            <li key={title}>
              <span className="step-number" aria-hidden="true">0{index + 1}</span>
              <span><strong>{title}</strong><small>{summary}</small></span>
            </li>
          ))}
        </ol>
        <button className="text-link flow-sample" type="button" aria-haspopup="dialog" disabled={disabled} onClick={onSample}>
          <Icon name="image" size={15} /> Browse sample photos <Icon name="arrowRight" size={16} />
        </button>
      </section>
    </section>
  );
}

export function DemoGuide({ dialogRef }) {
  return (
    <dialog className="help-dialog" ref={dialogRef} aria-labelledby="help-title">
      <form method="dialog">
        <button type="submit" className="icon-button dialog-close" aria-label="Close demo guide" autoFocus>
          <Icon name="close" />
        </button>
      </form>
      <h2 id="help-title">Class demo</h2>
      {IS_FRONTEND_PREVIEW ? (
        <p className="guide-note">Choose a sample photo, select Use sample caption, and edit the text to see your post preview.</p>
      ) : (
        <>
          <ol className="guide-steps">
            {steps.map(({ title, detail }) => <li key={title}><strong>{title}</strong><p>{detail}</p></li>)}
          </ol>
          <p className="guide-note">BLIP writes the caption from the photo. The comment classifier flags text for human review. Both use the API.</p>
        </>
      )}
      <a href="#create" className="button button--primary" onClick={() => dialogRef.current.close()}>
        Go to Draft <Icon name="arrowRight" size={16} />
      </a>
    </dialog>
  );
}

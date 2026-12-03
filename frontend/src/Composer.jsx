import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPost, generateCaption, IS_FRONTEND_PREVIEW, predictEngagement } from "./api";
import { DraftIntro } from "./Demo";
import SampleGallery, { SAMPLE_PHOTOS } from "./SampleGallery";
import { Icon, Notice, Spinner, useLongWait } from "./ui";

const CAPTION_LIMIT = 2200;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const IMAGE_EXTENSIONS = /\.(jpe?g|png|webp)$/i;
const TONES = {
  default: "Natural",
  playful: "Playful",
  luxury: "Luxury",
  minimal: "Minimal",
  corporate: "Professional",
};
const CAPTION_STYLES = { hook: "Hook-first", story: "Story", conversation: "Question" };
const EMPTY_DRAFT = { caption: "", tone: "default", hasCta: false };
const ACTION_PROMPT = /(?:^|[.!?]\s+|\n)\s*(?:please\s+)?(?:tell (?:us|me)|let (?:us|me) know|comment below|leave a comment|share (?:this|your)|save (?:this|the)|tag (?:a|your)|link in bio|shop now|swipe up|tap the link|follow us)\b/i;

function detectsCallToAction(caption) {
  const text = caption.replace(/https?:\/\/\S+/gi, "").trim();
  return /[?？]/u.test(text) || ACTION_PROMPT.test(text);
}

async function getImageUpload(file) {
  if (!file?.url) return file;
  const response = await fetch(file.url);
  if (!response.ok) throw new Error("The sample photo could not load. Try uploading a photo.");
  return new File([await response.blob()], file.name, { type: file.type });
}

function Upload({ input, file, imageUrl, error, onSelect, disabled }) {
  const [dragging, setDragging] = useState(false);

  return (
    <div className="field">
      <div className={`dropzone${dragging ? " dropzone--active" : ""}${file ? " dropzone--filled" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled && event.dataTransfer.files.length) onSelect(event.dataTransfer.files[0]);
        }}>
        <input ref={input} type="file" id="post-image" className="visually-hidden" accept={IMAGE_TYPES.join(",")}
          disabled={disabled} aria-label="Post image" aria-describedby="image-formats"
          aria-invalid={Boolean(error)} onChange={(event) => {
            if (event.target.files.length) onSelect(event.target.files[0]);
            event.target.value = "";
          }} />
        {file ? (
          <>
            <label htmlFor="post-image" className="selected-image">
              {imageUrl && <img key={imageUrl} src={imageUrl} alt="" />}
              <span><strong>{file.name}</strong><small>Change photo</small></span>
            </label>
            <button type="button" className="icon-button" disabled={disabled} aria-label="Remove image"
              onClick={() => { onSelect(null); input.current.focus(); }}><Icon name="close" size={18} /></button>
          </>
        ) : (
          <label htmlFor="post-image" className="upload-label">
            <span className="upload-icon"><Icon name="upload" size={20} /></span>
            <span><strong>{dragging ? "Drop your photo here" : "Add a photo"}</strong><small>Choose a file or drag it here.</small></span>
          </label>
        )}
        <p id="image-formats" className={file ? "visually-hidden" : "image-formats"}>JPG, PNG or WebP · up to 10 MB</p>
      </div>
      <Notice error>{error}</Notice>
    </div>
  );
}

function PreviewPhoto({ src, name, onError }) {
  const [loaded, setLoaded] = useState(false);
  return <img className="preview-photo" src={src} alt={`Post preview of ${name}`}
    data-loaded={loaded} onLoad={() => setLoaded(true)} onError={() => onError(src)} />;
}

function Preview({ caption, imageUrl, fileName, captionRevision, onImageError }) {
  return (
    <section className="panel preview-panel" aria-labelledby="preview-title">
      <header className="panel-heading">
        <h2 id="preview-title">Post preview</h2>
        <span className="preview-label"><span /> Live</span>
      </header>
      <article className="preview-card" aria-label="Draft post">
        <header className="preview-author">
          <span className="preview-avatar"><Icon name="shield" size={17} /></span>
          <strong>Your brand</strong>
          <span className="preview-label preview-label--draft">Draft</span>
        </header>
        <div className="preview-media">
          {imageUrl ? <PreviewPhoto key={imageUrl} src={imageUrl} name={fileName} onError={onImageError} /> : (
            <div className="preview-placeholder">
              <span className="preview-frame"><Icon name="image" size={22} /></span>
              <span>Your photo goes here</span>
            </div>
          )}
        </div>
        <div className="preview-reactions" aria-hidden="true">
          <Icon name="heart" size={17} /><Icon name="message" size={17} /><Icon name="bookmark" size={16} />
        </div>
        <div className="preview-copy" key={captionRevision} data-generated={captionRevision > 0}>
          {caption.trim()
            ? <p className="preserve-text">{caption}</p>
            : <p className="empty-caption">Your caption will appear here.</p>}
        </div>
      </article>
      <p className="panel-note"><Icon name="info" size={14} /> Saved posts keep the caption for comment testing.</p>
    </section>
  );
}

function DraftFeedback({ disabled, readOnly, pending, hashtagCount, hasCta, onCtaChange, review, error, onReview }) {
  return (
    <details className="draft-feedback disclosure">
      <summary><Icon name="edit" size={17} /> Draft feedback <Icon name="chevronDown" size={15} /></summary>
      <div className="disclosure-body">
        <div className="feedback-inputs">
          <span>{hashtagCount} {hashtagCount === 1 ? "hashtag" : "hashtags"}</span>
          <label><input type="checkbox" autoComplete="off" checked={hasCta} disabled={readOnly} onChange={(event) => onCtaChange(event.target.checked)} /> Includes a call to action</label>
        </div>
        <button className="button button--outline" type="button" disabled={disabled || pending} onClick={onReview}>
          {pending && <Spinner />}{pending ? "Reviewing…" : "Review draft"}
        </button>
        <Notice error>{error}</Notice>
        {review && <FeedbackResult review={review} />}
      </div>
    </details>
  );
}

function FeedbackResult({ review }) {
  const { predicted_engagement_score: likes, caption_feedback: feedback } = review;
  return (
    <div role="status">
      {feedback ? (
        <dl className="feedback-result">
          {feedback.map(({ label, detail }) => (
            <div key={label}><dt>{label}</dt><dd>{detail}</dd></div>
          ))}
        </dl>
      ) : <Notice>Restart the backend to load draft feedback.</Notice>}
      {likes !== null && <div className="estimate-result"><span>Estimated likes</span><strong>{likes}</strong></div>}
    </div>
  );
}

export default function Composer({ active, onPublish }) {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [file, setFile] = useState(null);
  const [imageUrl, setImageUrl] = useState("");
  const [imageDescription, setImageDescription] = useState("");
  const [imageError, setImageError] = useState("");
  const [captionMessage, setCaptionMessage] = useState(null);
  const [captionOptions, setCaptionOptions] = useState([]);
  const [captionRevision, setCaptionRevision] = useState(0);
  const [publishError, setPublishError] = useState("");
  const [review, setReview] = useState(null);
  const [reviewError, setReviewError] = useState("");
  const [busy, setBusy] = useState({ caption: false, review: false, publish: false });
  const captionVersion = useRef(0);
  const reviewVersion = useRef(0);
  const captionInput = useRef(null);
  const imageInput = useRef(null);
  const composerTitle = useRef(null);
  const sampleDialog = useRef(null);
  const hashtagCount = (draft.caption.match(/#[\p{L}\p{M}\p{N}_]+/gu) || []).length;
  const captionWaiting = useLongWait(busy.caption);

  useLayoutEffect(() => {
    if (!active && sampleDialog.current.open) sampleDialog.current.close();
  }, [active]);

  useEffect(() => {
    if (!file || file.url) {
      setImageUrl(file?.url ?? "");
      return;
    }
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function setPending(action, value) {
    setBusy((current) => ({ ...current, [action]: value }));
  }

  function invalidateReview() {
    reviewVersion.current += 1;
    setReview(null);
    setReviewError("");
  }

  function updateDraft(changes) {
    captionVersion.current += 1;
    setCaptionMessage(null);
    setPublishError("");
    if ("tone" in changes) setCaptionOptions([]);
    if ("caption" in changes || "hasCta" in changes) invalidateReview();
    if ("caption" in changes) changes = { hasCta: detectsCallToAction(changes.caption), ...changes };
    setDraft((current) => ({ ...current, ...changes }));
  }

  function selectFile(nextFile) {
    if (nextFile && !IMAGE_TYPES.includes(nextFile.type) && (nextFile.type || !IMAGE_EXTENSIONS.test(nextFile.name))) {
      setImageError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (nextFile && nextFile.size > MAX_IMAGE_SIZE) {
      setImageError("Choose an image up to 10 MB.");
      return;
    }
    captionVersion.current += 1;
    invalidateReview();
    setImageDescription("");
    setImageError("");
    setCaptionMessage(null);
    setCaptionOptions([]);
    setFile(nextFile);
  }

  function useExample() {
    setCaptionOptions([]);
    updateDraft({ caption: file?.caption ?? SAMPLE_PHOTOS[0].caption });
    setCaptionRevision((revision) => revision + 1);
    captionInput.current.focus();
  }

  function loadSample(photo) {
    selectFile(photo);
    composerTitle.current.focus({ preventScroll: true });
    composerTitle.current.scrollIntoView({ block: "nearest" });
  }

  function handlePreviewError(url) {
    if (imageUrl !== url) return;
    selectFile(null);
    setImageError("This photo couldn’t be opened. Choose a valid JPG, PNG, or WebP image.");
  }

  function pickCaption(caption) {
    updateDraft({ caption });
    setCaptionRevision((revision) => revision + 1);
  }

  async function handleGenerate() {
    const version = captionVersion.current;
    setCaptionMessage(null);
    setPending("caption", true);
    try {
      const image = await getImageUpload(file);
      if (captionVersion.current !== version) return;
      const result = await generateCaption(image, draft.tone);
      if (captionVersion.current !== version) return;
      if (typeof result.image_description === "string") setImageDescription(result.image_description);
      if (typeof result.caption !== "string" || !result.caption.trim()) {
        throw new Error("The caption model returned an empty caption. Try a different photo.");
      }
      const options = Object.entries(CAPTION_STYLES).flatMap(([id, label]) => {
        const caption = result.options?.[id];
        return typeof caption === "string" && caption.trim() ? [{ id, label, caption: caption.slice(0, CAPTION_LIMIT) }] : [];
      });
      pickCaption(result.caption.slice(0, CAPTION_LIMIT));
      setCaptionOptions(options);
      if (options.length > 1) {
        setCaptionMessage({ text: "Choose a caption style or edit the draft.", success: true });
      } else if (draft.tone !== "default" && result.tone_applied === false) {
        setCaptionMessage({ text: "This photo produced a natural caption. You can edit it before saving." });
      } else {
        const label = draft.tone === "default" ? "Caption" : `${TONES[draft.tone]} caption`;
        setCaptionMessage({ text: `${label} generated. You can edit it before saving.`, success: true });
      }
    } catch (error) {
      if (captionVersion.current === version) setCaptionMessage({ text: error.message, error: true });
    } finally {
      setPending("caption", false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(draft.caption.trim());
      setCaptionMessage({ text: "Caption copied.", success: true });
    } catch {
      setCaptionMessage({ text: "Couldn’t copy the caption. You can select it and copy it manually.", error: true });
    }
  }

  async function handleReview() {
    const version = reviewVersion.current;
    setReviewError("");
    setPending("review", true);
    try {
      const image = imageDescription ? null : await getImageUpload(file);
      if (reviewVersion.current !== version) return;
      const result = await predictEngagement(draft.caption.trim(), hashtagCount, draft.hasCta, imageDescription, image);
      const { predicted_engagement_score: likes, caption_feedback: feedback } = result;
      if ((likes !== null && !Number.isFinite(likes)) || (feedback !== undefined && !Array.isArray(feedback))) {
        throw new Error("The API returned invalid draft feedback. Try again.");
      }
      if (reviewVersion.current === version) {
        if (typeof result.image_description === "string") setImageDescription(result.image_description);
        setReview(result);
      }
    } catch (error) {
      if (reviewVersion.current === version) setReviewError(error.message);
    } finally {
      setPending("review", false);
    }
  }

  async function handlePublish(event) {
    event.preventDefault();
    if (IS_FRONTEND_PREVIEW || !draft.caption.trim() || busy.publish || busy.caption) return;
    setPublishError("");
    setPending("publish", true);
    try {
      await createPost(draft.caption.trim());
      updateDraft(EMPTY_DRAFT);
      setCaptionRevision(0);
      selectFile(null);
      onPublish();
    } catch (error) {
      setPublishError(error.message);
    } finally {
      setPending("publish", false);
    }
  }

  return (
    <>
      <DraftIntro disabled={busy.publish} onSample={() => sampleDialog.current.showModal()} />

      <div className="studio-grid">
        <section className="panel composer" aria-labelledby="composer-title">
          <header className="panel-heading">
            <h2 id="composer-title" ref={composerTitle} tabIndex={-1}>Draft your post</h2>
            <button className="text-link sample-caption" type="button" disabled={busy.publish || Boolean(draft.caption)}
              title={draft.caption ? "Clear the caption to use the example." : undefined} onClick={useExample}>Use sample caption</button>
          </header>
          <form className="composer-form" autoComplete="off" onSubmit={handlePublish}>
            <div className="field caption-field">
              <div className="field-heading">
                <label htmlFor="caption" className="field-label">Caption</label>
                <button className="button button--quiet copy-button" type="button" disabled={!draft.caption.trim()} onClick={handleCopy}><Icon name="copy" size={15} /> Copy</button>
              </div>
              {captionOptions.length > 1 && (
                <div className="caption-options" role="group" aria-label="Caption style">
                  {captionOptions.map(({ id, label, caption }) => (
                    <button className="example-chip" key={id} type="button" disabled={busy.publish}
                      aria-pressed={draft.caption === caption} onClick={() => pickCaption(caption)}>{label}</button>
                  ))}
                </div>
              )}
              <textarea id="caption" ref={captionInput} placeholder="Write your caption here…" rows={3}
                maxLength={CAPTION_LIMIT} value={draft.caption} aria-describedby="caption-count"
                disabled={busy.publish} onChange={(event) => updateDraft({ caption: event.target.value })} />
              <div id="caption-count" className="character-count">{draft.caption.length.toLocaleString()} / {CAPTION_LIMIT.toLocaleString()}</div>
            </div>
            <Upload input={imageInput} file={file} imageUrl={imageUrl} error={imageError} onSelect={selectFile} disabled={busy.publish} />
            {file && !IS_FRONTEND_PREVIEW && (
              <div className="tone-row">
                <label htmlFor="tone">Caption tone</label>
                <div className="select-wrap">
                  <select id="tone" value={draft.tone} disabled={busy.publish} onChange={(event) => updateDraft({ tone: event.target.value })}>
                    {Object.entries(TONES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <Icon name="chevronDown" size={15} />
                </div>
                <button className="button button--accent generate-button" type="button" disabled={busy.caption || busy.publish} onClick={handleGenerate}>
                  {busy.caption ? <Spinner /> : <Icon name="edit" size={16} />}
                  {busy.caption ? "Generating…" : "Generate caption"}
                </button>
              </div>
            )}
            {busy.caption && (
              <div className="caption-progress" role="status">
                <span className="progress-track" aria-hidden="true" />
                {captionWaiting ? "Still working on your caption. The first model download can take a few minutes." : "Writing a caption from your photo…"}
              </div>
            )}
            <Notice error={captionMessage?.error} success={captionMessage?.success}>{captionMessage?.text}</Notice>
            <Notice error>{publishError}</Notice>

            <footer className="composer-footer">
              <span className="save-label">Reloading clears the draft.</span>
              <button type="submit" className="button button--primary" disabled={IS_FRONTEND_PREVIEW || !draft.caption.trim() || busy.publish || busy.caption}>
                {busy.publish ? "Saving…" : "Save post"} {busy.publish ? <Spinner /> : <Icon name="arrowRight" size={18} />}
              </button>
            </footer>
          </form>
        </section>

        <div className="preview-column">
          <Preview caption={draft.caption} imageUrl={imageUrl} fileName={file?.name}
            captionRevision={captionRevision} onImageError={handlePreviewError} />
          <DraftFeedback hashtagCount={hashtagCount} hasCta={draft.hasCta} readOnly={busy.publish}
            onCtaChange={(hasCta) => updateDraft({ hasCta })} disabled={IS_FRONTEND_PREVIEW || !draft.caption.trim() || busy.publish || busy.caption}
            pending={busy.review} review={review} error={reviewError} onReview={handleReview} />
        </div>
      </div>
      <SampleGallery dialogRef={sampleDialog} selectedUrl={file?.url} onSelect={loadSample} />
    </>
  );
}

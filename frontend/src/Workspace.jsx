import React, { useEffect, useRef, useState } from "react";
import { addComment, approveComment, getReviewQueue, IS_FRONTEND_PREVIEW, listPosts, rejectComment } from "./api";
import { DEMO_COMMENTS } from "./Demo";
import { Icon, Notice, Spinner, useLongWait } from "./ui";

const statuses = {
  approved: "Approved",
  pending_review: "Pending review",
  rejected: "Rejected",
};
const statusIcons = { approved: "check", pending_review: "flag", rejected: "close" };
const percent = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });

function useCollection(load) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(!IS_FRONTEND_PREVIEW);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(0);

  async function refresh() {
    const current = ++request.current;
    setLoading(true);
    setError("");
    try {
      const result = await load();
      if (current === request.current) {
        setItems([...result].reverse());
        setLoaded(true);
      }
    } catch (error) {
      if (current === request.current) setError(error.message);
    } finally {
      if (current === request.current) setLoading(false);
    }
  }

  useEffect(() => {
    if (IS_FRONTEND_PREVIEW) return;
    refresh();
    return () => { request.current += 1; };
  }, [load]);

  return { items, setItems, loading, loaded, error, refresh };
}

function WorkspaceHeading({ title, description, loading, busy, refresh, headingRef, children }) {
  return (
    <header className="workspace-heading">
      <div>
        <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="workspace-actions">
        <button type="button" className="button button--outline" disabled={IS_FRONTEND_PREVIEW || loading || busy} onClick={refresh}>
          {loading ? <Spinner /> : <Icon name="refresh" size={17} />} Refresh
        </button>
        {children}
      </div>
    </header>
  );
}

function WorkspaceSummary({ title, facts, description, action, href }) {
  return (
    <aside className="workspace-summary">
      <h2>{title}</h2>
      <dl>
        {facts.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value ?? "—"}</dd></div>
        ))}
      </dl>
      <p>{description}</p>
      <a className="text-link" href={href}>{action} <Icon name="arrowRight" size={16} /></a>
    </aside>
  );
}

function CollectionLoading({ label }) {
  return (
    <div className="collection-loading" role="status">
      <span className="visually-hidden">{label}</span>
      <div className="panel skeleton-card" aria-hidden="true">
        <span className="skeleton-line" /><span className="skeleton-line" /><span className="skeleton-line" />
        <span className="skeleton-block" />
      </div>
    </div>
  );
}

function EmptyState({ icon, title, children, action, href }) {
  return (
    <div className="panel empty-state">
      <span className="empty-icon"><Icon name={icon} size={26} /></span>
      <h2>{title}</h2>
      <p>{children}</p>
      <a href={href} className="button button--outline">{action}<Icon name="arrowRight" size={17} /></a>
    </div>
  );
}

function CommentStatus({ status }) {
  return <span className={`comment-status comment-status--${status}`}>
    <Icon name={statusIcons[status] ?? "info"} size={12} />{statuses[status] ?? "Unknown status"}
  </span>;
}

function PostCard({ post, locked, onAddComment }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  const commentInput = useRef(null);
  const waiting = useLongWait(pending);

  async function submitComment(event) {
    event.preventDefault();
    if (!text.trim() || locked || pending) return;
    setError("");
    setResult(null);
    setPending(true);
    try {
      const comment = await onAddComment(post.id, text.trim());
      setText("");
      setResult(comment.moderation.status);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <article className="panel post-card">
      <header className="panel-heading">
        <div className="panel-title"><span className="section-icon"><Icon name="file" size={19} /></span><h2>Post #{post.id}</h2></div>
        <span className="count-label"><Icon name="message" size={16} /> {post.comments.length} {post.comments.length === 1 ? "comment" : "comments"}</span>
      </header>
      <p className="preserve-text post-text">{post.caption}</p>
      <div className="post-discussion">
        <h3>Comments</h3>
        {post.comments.length === 0 ? <p className="empty-comments">No comments yet.</p> : (
          <ul className="comment-list">
            {post.comments.map((comment) => (
              <li className="comment" key={comment.id}>
                <p className="preserve-text">{comment.text}</p>
                <CommentStatus status={comment.moderation.status} />
              </li>
            ))}
          </ul>
        )}
        <form className="comment-form" onSubmit={submitComment}>
          <label className="visually-hidden" htmlFor={`comment-${post.id}`}>Comment for post #{post.id}</label>
          <input ref={commentInput} id={`comment-${post.id}`} value={text} placeholder="Write a comment to test…" maxLength={2000}
            disabled={pending || locked} onChange={(event) => setText(event.target.value)} />
          <button className="button button--primary" type="submit" disabled={pending || locked || !text.trim()}>
            {pending ? <Spinner /> : <Icon name="arrowRight" size={17} />} {pending ? "Checking…" : "Check comment"}
          </button>
        </form>
        <div className="comment-examples" role="group" aria-label="Sample comments">
          <span>Try a sample</span>
          {DEMO_COMMENTS.map(({ label, text }) => (
            <button className="example-chip" key={label} type="button" disabled={pending || locked} onClick={() => {
              setText(text);
              commentInput.current.focus();
            }}>{label}</button>
          ))}
        </div>
        <Notice error>{error}</Notice>
        {result === "pending_review" && <Notice>Flagged for review. <a className="inline-link" href="#moderation">Open Review</a></Notice>}
        {result === "approved" && <Notice success>Comment approved by the classifier.</Notice>}
        {waiting && <Notice>The first comment check can take a few minutes while the model downloads.</Notice>}
      </div>
    </article>
  );
}

export function Posts() {
  const { items: posts, setItems, loading, loaded, error, refresh } = useCollection(listPosts);
  const [pending, setPending] = useState(0);
  const comments = posts.flatMap((post) => post.comments);

  async function submitComment(postId, text) {
    setPending((count) => count + 1);
    try {
      const comment = await addComment(postId, text);
      setItems((posts) => posts.map((post) =>
        post.id === postId ? { ...post, comments: [...post.comments, comment] } : post
      ));
      return comment;
    } finally {
      setPending((count) => count - 1);
    }
  }

  return (
    <>
      <WorkspaceHeading title="Posts" description="Choose a saved post and check a comment on it."
        loading={loading} busy={pending > 0} refresh={refresh}>
        <a href="#create" className="button button--primary"><Icon name="edit" size={17} /> New draft</a>
      </WorkspaceHeading>
      <div className="workspace-grid">
        <div className="workspace-results">
          <Notice error>{error}</Notice>
          {loading && !loaded && <CollectionLoading label="Loading posts…" />}
          {posts.length > 0 && (
            <div className="workspace-list" aria-busy={loading}>
              {posts.map((post) => <PostCard locked={loading} key={post.id} post={post} onAddComment={submitComment} />)}
            </div>
          )}
          {!loading && !error && posts.length === 0 && (
            <EmptyState icon="layers" title={IS_FRONTEND_PREVIEW ? "Posts require the API" : "No posts yet"} action="Go to Draft" href="#create">
              {IS_FRONTEND_PREVIEW ? "You can compose and preview a post in Draft." : "Save your first draft to start checking comments on it."}
            </EmptyState>
          )}
        </div>
        <WorkspaceSummary title="In this workspace" facts={[
          ["Saved posts", loaded ? posts.length : null],
          ["Comments checked", loaded ? comments.length : null],
          ["Awaiting review", loaded ? comments.filter((comment) => comment.moderation.status === "pending_review").length : null],
        ]} description="Flagged comments move to Review for a human decision." action="Open review queue" href="#moderation" />
      </div>
    </>
  );
}

function ScoreBar({ name, value, strongest = false }) {
  const label = name.replaceAll("_", " ");
  return (
    <div className={`score-row${strongest ? " score-row--strongest" : ""}`}>
      <span className="score-name">{label}</span><strong>{percent.format(value)}</strong>
      <div className="score-track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={value * 100} aria-valuetext={percent.format(value)}>
        <span style={{ "--score": value }} />
      </div>
    </div>
  );
}

function ReviewCard({ comment, pending, disabled, onDecision }) {
  const scores = Object.entries(comment.moderation.scores)
    .filter(([, value]) => Number.isFinite(value) && value >= 0 && value <= 1)
    .sort(([, a], [, b]) => b - a);
  const strongest = scores[0];
  return (
    <article className="panel review-card">
      <header className="panel-heading">
        <div className="panel-title"><span className="section-icon"><Icon name="message" size={19} /></span><h2>Comment on post #{comment.post_id}</h2></div>
        <CommentStatus status={comment.moderation.status} />
      </header>
      <blockquote className="preserve-text review-quote">{comment.text}</blockquote>
      {strongest && (
        <div className="review-scores">
          <h3>Highest classifier score</h3>
          <ScoreBar name={strongest[0]} value={strongest[1]} strongest />
          <details className="disclosure score-details">
            <summary>All classifier scores <Icon name="chevronDown" size={15} /></summary>
            <ul className="score-list">
              {scores.map(([label, value]) => <li key={label}><ScoreBar name={label} value={value} /></li>)}
            </ul>
          </details>
        </div>
      )}
      <footer className="review-actions">
        <button className="button button--danger" type="button" disabled={disabled} onClick={() => onDecision(comment.id, "reject")}>
          {pending === "reject" ? <Spinner /> : <Icon name="close" size={17} />} Reject
        </button>
        <button className="button button--primary" type="button" disabled={disabled} onClick={() => onDecision(comment.id, "approve")}>
          {pending === "approve" ? <Spinner /> : <Icon name="check" size={17} />} Approve
        </button>
      </footer>
    </article>
  );
}

export function Moderation() {
  const { items: queue, setItems, loading, loaded, error, refresh } = useCollection(getReviewQueue);
  const [pending, setPending] = useState(null);
  const [decisionError, setDecisionError] = useState("");
  const [notice, setNotice] = useState("");
  const heading = useRef(null);

  async function decide(commentId, action) {
    setDecisionError("");
    setNotice("");
    setPending({ commentId, action });
    try {
      const update = action === "approve" ? approveComment : rejectComment;
      await update(commentId);
      setItems((queue) => queue.filter((comment) => comment.id !== commentId));
      setNotice(action === "approve" ? "Comment approved." : "Comment rejected.");
      heading.current?.focus({ preventScroll: true });
    } catch (error) {
      setDecisionError(error.message);
    } finally {
      setPending(null);
    }
  }

  return (
    <>
      <WorkspaceHeading title="Review" description="The model flags comments. You decide which ones to keep."
        loading={loading} busy={Boolean(pending)} refresh={refresh} headingRef={heading} />
      <div className="workspace-grid">
        <div className="workspace-results">
          <Notice error>{error || decisionError}</Notice>
          <Notice success>{notice}</Notice>
          {loading && !loaded && <CollectionLoading label="Loading moderation queue…" />}
          {queue.length > 0 && (
            <div className="workspace-list" aria-busy={loading}>
              {queue.map((comment) => <ReviewCard key={comment.id} comment={comment}
                disabled={loading || Boolean(pending)} pending={pending?.commentId === comment.id ? pending.action : null} onDecision={decide} />)}
            </div>
          )}
          {!loading && !error && queue.length === 0 && (
            <EmptyState icon="shield" title={IS_FRONTEND_PREVIEW ? "Moderation requires the API" : "You’re all caught up"} action="View posts" href="#posts">
              {IS_FRONTEND_PREVIEW ? "A connected API is needed to check comments and review flagged results." : "Check a comment in Posts to see if it needs review."}
            </EmptyState>
          )}
        </div>
        <WorkspaceSummary title="Review queue" facts={[["Awaiting a decision", loaded ? queue.length : null]]}
          description="Scores are model estimates for each category. Read the comment in context before deciding."
          action="Back to posts" href="#posts" />
      </div>
    </>
  );
}

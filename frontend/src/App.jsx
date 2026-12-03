import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getHealth, IS_FRONTEND_PREVIEW } from "./api";
import Composer from "./Composer";
import { DemoGuide } from "./Demo";
import { Moderation, Posts } from "./Workspace";
import { Icon } from "./ui";

const views = [
  { id: "create", label: "Draft" },
  { id: "posts", label: "Posts" },
  { id: "moderation", label: "Review" },
];
const TOAST_DURATION = 5400;

function getView() {
  return views.find(({ id }) => location.hash === `#${id}`) ?? views[0];
}

export default function App() {
  const [view, setView] = useState(getView);
  const [connection, setConnection] = useState(IS_FRONTEND_PREVIEW ? "preview" : "checking");
  const [connectionAttempt, setConnectionAttempt] = useState(0);
  const [announcement, setAnnouncement] = useState(null);
  const announcementId = useRef(0);
  const dialogRef = useRef(null);
  const mainRef = useRef(null);
  const previousView = useRef(view.id);

  useEffect(() => {
    const updateView = () => setView(getView());
    window.addEventListener("hashchange", updateView);
    return () => window.removeEventListener("hashchange", updateView);
  }, []);

  useLayoutEffect(() => {
    if (previousView.current === view.id) return;
    previousView.current = view.id;
    mainRef.current.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [view.id]);

  useEffect(() => {
    if (IS_FRONTEND_PREVIEW) return;
    let active = true;
    const update = (status) => {
      if (active) setConnection(status);
    };
    getHealth().then((data) => update(data.status === "ok" ? "connected" : "offline"))
      .catch(() => update("offline"));
    return () => { active = false; };
  }, [connectionAttempt]);

  useEffect(() => {
    if (!announcement) return;
    const timeout = window.setTimeout(() => setAnnouncement(null), TOAST_DURATION);
    return () => window.clearTimeout(timeout);
  }, [announcement]);

  const connectionLabel = {
    checking: "Checking API", connected: "API connected", offline: "API offline", preview: "Frontend preview",
  }[connection];

  function openPosts() {
    setAnnouncement({ id: ++announcementId.current, text: "Post saved. You can now check a comment." });
    location.hash = "posts";
  }

  function checkConnection() {
    if (connection === "checking" || IS_FRONTEND_PREVIEW) return;
    setConnection("checking");
    setConnectionAttempt((attempt) => attempt + 1);
  }

  return (
    <div className="workspace">
      <a href="#main-content" className="skip-link" onClick={(event) => {
        event.preventDefault();
        mainRef.current.focus();
      }}>Skip to content</a>

      <header className="topbar">
        <div className="topbar-inner">
          <a href="#create" className="brand" aria-label="BrandGuard home">
            <img className="brand-mark" src={`${import.meta.env.BASE_URL}brandguard.svg`} alt="" width="34" height="34" />
            <span>BrandGuard</span>
          </a>
          <nav className="navigation" aria-label="Workspace" style={{ "--active-tab": views.indexOf(view) }}>
            <span className="nav-indicator" aria-hidden="true" />
            {views.map(({ id, label }) => (
              <a href={`#${id}`} key={id} className="nav-link" aria-current={view.id === id ? "page" : undefined}>{label}</a>
            ))}
          </nav>
          <button type="button" className="button button--outline guide-button" onClick={() => dialogRef.current.showModal()}>
            <Icon name="play" size={15} /> Demo guide
          </button>
        </div>
      </header>

      <main className="content" id="main-content" ref={mainRef} tabIndex={-1}>
        {IS_FRONTEND_PREVIEW && (
          <p className="offline-notice">Try the sample photos and draft a caption. AI features and saving posts require the Python API.</p>
        )}
        {connection === "offline" && (
          <div className="offline-notice" role="status">
            <span>The API is offline. Start FastAPI on port 8000 to generate captions or check comments.</span>
            <button type="button" className="text-link" onClick={checkConnection}>Check again</button>
          </div>
        )}
        <div className="route-page" hidden={view.id !== "create"}>
          <Composer active={view.id === "create"} onPublish={openPosts} />
        </div>
        {view.id === "posts" && <div className="route-page" key="posts"><Posts /></div>}
        {view.id === "moderation" && <div className="route-page" key="moderation"><Moderation /></div>}
      </main>

      <footer className="page-footer">
        <button type="button" className={`connection connection--${connection}`}
          title={IS_FRONTEND_PREVIEW ? undefined : "Check API connection"}
          aria-disabled={connection === "checking" || IS_FRONTEND_PREVIEW} onClick={checkConnection}>
          <span className="connection-dot" /><span role="status">{connectionLabel}</span>
        </button>
      </footer>

      <DemoGuide dialogRef={dialogRef} />
      <div className="toast-region" role="status">
        {announcement && (
          <div className="toast" key={announcement.id} style={{ "--toast-duration": `${TOAST_DURATION}ms` }}>
            <span><Icon name="check" size={16} /></span>{announcement.text}
          </div>
        )}
      </div>
    </div>
  );
}

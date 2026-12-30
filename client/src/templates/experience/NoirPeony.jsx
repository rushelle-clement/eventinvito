// Noir Peony: a black card with a fine double gold frame and lush blush, cream and burgundy peonies
// in two corners, gold lettering (pictures in /public/noir-peony). One design, two template keys:
//  • noir-peony            a wedding (the couple's names)
//  • noir-peony-birthday   a birthday (one name and the age), the same look
//
// Opening ("The peonies bloom"): on black, the gold double frame draws itself line by line; then the
// two bouquets drift in from the top-right and bottom-left corners and open out, and the words fade
// up in the middle: the guest's name, the names, the date as "MONTH | DAY | YEAR", the time, the venue
// and "Open Invitation". Tapping starts the music (if chosen); the bouquets part outwards and the
// screen fades into the invitation.
//
// The invitation: black cards framed in gold. The first is the printed card itself (the bouquets in
// its corners), then the dress code and programme, the photos, and the reply, signed off with a garland inside its frame.

import { useEffect, useRef, useState } from "react";
import { OpenReply } from "./DetailLayouts";
import Reveal from "./Reveal";
import MusicButton from "./MusicButton";
import {
  names,
  prefersReducedMotion,
  galleryClass,
  ceremonyList,
} from "./shared";
import { formatDate, formatTime } from "../strings";
import { Blessing, InviteLine, NameWithParents } from "./Wording";
import { guestNamedInLine, hasParentsLines } from "../wording";
import "./noirPeony.css";

const asset = (file) => `${import.meta.env.BASE_URL}noir-peony/${file}`;

// After the tap (ms): the bouquets part, then the screen fades into the invitation
const REVEAL_AT = 900;
const DONE_AT = 1800;
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500;

// The double gold frame: eight fine lines that cross at the corners, as on the printed card.
// In the opening they draw themselves one after another.
function Frame({ className = "" }) {
  return (
    <div className={`npy-frame ${className}`} aria-hidden="true">
      {["o-t", "o-r", "o-b", "o-l", "i-t", "i-r", "i-b", "i-l"].map((k) => (
        <span key={k} className={`npy-line ${k}`} />
      ))}
    </div>
  );
}

// The two corner bouquets
function Bouquets({ className = "" }) {
  return (
    <>
      <img
        src={asset("bouquet-tr.webp")}
        alt=""
        aria-hidden="true"
        className={`npy-bq tr ${className}`}
        decoding="async"
      />
      <img
        src={asset("bouquet-bl.webp")}
        alt=""
        aria-hidden="true"
        className={`npy-bq bl ${className}`}
        decoding="async"
      />
    </>
  );
}

// The date as on the card: MONTH | DAY | YEAR, then the time in italics
function DateLine({ invitation, lang, className = "" }) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(invitation.eventDate || "");
  if (!iso) return null;
  const start = formatTime(invitation.eventTime, lang);
  const end = formatTime(invitation.endTime, lang);
  return (
    <div className={`npy-date ${className}`}>
      <p className="npy-date-row">
        <span className="npy-date-side">
          {formatDate(invitation.eventDate, lang, { month: "long" })}
        </span>
        <span className="npy-date-day">{Number(iso[3])}</span>
        <span className="npy-date-side">{iso[1]}</span>
      </p>
      <p className="npy-date-wd">
        {formatDate(invitation.eventDate, lang, { weekday: "long" })}
      </p>
      {start && <p className="npy-time">{end ? `${start} – ${end}` : start}</p>}
    </div>
  );
}

// The second card: what the printed card above doesn't show, the dress code and the programme
function Details({ invitation, t, lang, birthday }) {
  const ceremonies = ceremonyList(invitation, lang);
  return (
    <div className="npy-dt">
      {invitation.dressCode && (
        <Reveal>
          <p className="npy-label">{t.dressCode}</p>
          <p className="npy-dt-venue">{invitation.dressCode}</p>
        </Reveal>
      )}
      {ceremonies.length > 0 && (
        <Reveal
          className={invitation.dressCode ? "npy-dt-prog" : ""}
          delay={150}
        >
          <p className="npy-progtitle">
            <span aria-hidden="true" />
            {birthday ? t.bdayParty : t.programme}
            <span aria-hidden="true" />
          </p>
          <ol>
            {ceremonies.map((c, i) => (
              <li key={`${c.name}-${i}`}>
                <span className="npy-ctime">
                  {[c.dateText, c.timeText].filter(Boolean).join(" · ") || "—"}
                </span>
                <span className="npy-cname">{c.name}</span>
                {c.venue && <span className="npy-dt-sub">{c.venue}</span>}
                {c.note && (
                  <span className="npy-dt-sub npy-note">{c.note}</span>
                )}
                {c.mapUrl && (
                  <a
                    href={c.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="npy-map"
                  >
                    {t.viewMap}
                  </a>
                )}
              </li>
            ))}
          </ol>
        </Reveal>
      )}
    </div>
  );
}

export default function NoirPeony({
  invitation,
  guestName,
  rsvp,
  music,
  t,
  lang,
  startOpen = false,
  poster = false,
}) {
  const [phase, setPhase] = useState(startOpen ? "open" : "closed"); // closed → opening → revealing → open
  const [loaded, setLoaded] = useState(0);
  const [waited, setWaited] = useState(false);
  const timers = useRef([]);
  const openBtnRef = useRef(null);
  const headingRef = useRef(null);
  const birthday =
    invitation.templateKey === "noir-peony-birthday" ||
    invitation.eventType === "birthday";
  const { one, two } = names(invitation);
  const celebrant = invitation.celebrant || "…";
  const ready = poster || loaded >= 2 || waited;

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    if (poster || startOpen) return undefined;
    let live = true;
    ["bouquet-tr.webp", "bouquet-bl.webp"].forEach((f) => {
      const img = new Image();
      img.onload = img.onerror = () => live && setLoaded((n) => n + 1);
      img.src = asset(f);
    });
    const id = setTimeout(() => live && setWaited(true), START_ANYWAY);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [poster, startOpen]);

  // Keyboard users land on the button once it appears; after opening, on the invitation
  useEffect(() => {
    if (poster) return undefined;
    if (phase === "open") {
      headingRef.current?.focus({ preventScroll: true });
      return undefined;
    }
    if (phase !== "closed" || !ready) return undefined;
    const id = setTimeout(
      () => openBtnRef.current?.focus({ preventScroll: true }),
      prefersReducedMotion() ? 0 : 4200,
    );
    return () => clearTimeout(id);
  }, [phase, poster, ready]);

  function enter() {
    music.play(); // inside the tap, so browsers allow sound
    timers.current.forEach(clearTimeout);
    if (prefersReducedMotion()) {
      setPhase("open");
      return;
    }
    setPhase("opening");
    timers.current = [
      setTimeout(() => setPhase("revealing"), REVEAL_AT),
      setTimeout(() => setPhase("open"), DONE_AT),
    ];
  }

  const photos = invitation.photos || [];
  const hasDetails =
    Boolean(invitation.dressCode) || ceremonyList(invitation, lang).length > 0;
  const age =
    invitation.age === "" || invitation.age == null
      ? null
      : Number(invitation.age);

  return (
    <div className="npy-root">
      {/* ---------- Opening: the gold frame draws itself, the peonies bloom in ---------- */}
      {phase !== "open" && (
        <div
          className={`npy-opening ${ready ? "is-ready" : ""} ${phase !== "closed" ? "is-opening" : ""} ${phase === "revealing" ? "is-leaving" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="npy-stage">
            <Frame className="is-drawing" />
            <Bouquets className="is-blooming" />
            <div className="npy-words" lang={lang}>
              <p className="npy-eyebrow npy-step s1">
                {guestName ? t.forGuest(guestName) : t.youAreInvited}
              </p>
              {birthday ? (
                <>
                  <p className="npy-open-names">
                    <span className="npy-step s2">{celebrant}</span>
                  </p>
                  <p className="npy-open-age npy-step s3">{t.bdayAge(age)}</p>
                </>
              ) : (
                <p className="npy-open-names">
                  <span className="npy-step s2">{one}</span>
                  <span className="npy-and npy-step s3">{t.and}</span>
                  <span className="npy-step s4">{two}</span>
                </p>
              )}
              <DateLine
                invitation={invitation}
                lang={lang}
                className="npy-step s5"
              />
              {invitation.venueName && (
                <p className="npy-open-venue npy-step s6">
                  {invitation.venueName}
                </p>
              )}
              <button
                ref={openBtnRef}
                type="button"
                className="npy-open-btn npy-step s7"
                onClick={enter}
                disabled={phase !== "closed"}
              >
                {t.openInvitation}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- The invitation: black cards framed in gold ---------- */}
      {(phase === "revealing" || phase === "open") && (
        <main
          className={`npy-invite ${phase === "revealing" ? "is-entering" : ""}`}
          lang={lang}
        >
          <div className="npy-invite-bg" aria-hidden="true" />

          {/* the printed card itself, with the bouquets in its corners */}
          <section className="npy-section">
            <div className="npy-card npy-hero">
              <Frame />
              <Bouquets />
              <div className="npy-hero-body">
                <Reveal variant="fade">
                  {invitation.blessing && (
                    <p className="npy-blessing">
                      <Blessing text={invitation.blessing} />
                    </p>
                  )}
                  {!guestNamedInLine(invitation) && (
                    <p className="npy-greeting">
                      {guestName ? t.dear(guestName) : t.dearGuest}
                    </p>
                  )}
                  {invitation.hostLine && (
                    <p className="npy-hostline">{invitation.hostLine}</p>
                  )}
                  {birthday ? (
                    <p className="npy-eyebrow mt-3">{t.bdayJoin}</p>
                  ) : (
                    !hasParentsLines(invitation) &&
                    !invitation.hostLine && (
                      <p className="npy-eyebrow mt-3">{t.together}</p>
                    )
                  )}
                </Reveal>
                {birthday ? (
                  <h1
                    ref={headingRef}
                    tabIndex={-1}
                    className="npy-names outline-none"
                  >
                    <span className="npy-name">{celebrant}</span>
                    <span className="npy-age">{t.bdayAge(age)}</span>
                  </h1>
                ) : (
                  <h1
                    ref={headingRef}
                    tabIndex={-1}
                    className="npy-names outline-none"
                  >
                    <span className="npy-name">
                      <NameWithParents
                        parents={invitation.partnerOneParents}
                        lang={invitation.language}
                      >
                        {one}
                      </NameWithParents>
                    </span>
                    <span className="npy-and">{t.and}</span>
                    <span className="npy-name">
                      <NameWithParents
                        parents={invitation.partnerTwoParents}
                        lang={invitation.language}
                      >
                        {two}
                      </NameWithParents>
                    </span>
                  </h1>
                )}
                <Reveal delay={400}>
                  <p className="npy-message">
                    {invitation.message || t.defaultInvite}
                  </p>
                  <InviteLine invitation={invitation} guestName={guestName} />
                  <span className="npy-rule" aria-hidden="true" />
                  <DateLine invitation={invitation} lang={lang} />
                  {invitation.venueName && (
                    <p className="npy-hero-venue">{invitation.venueName}</p>
                  )}
                  {invitation.address && (
                    <p className="npy-hero-address">{invitation.address}</p>
                  )}
                  {invitation.mapUrl && (
                    <a
                      href={invitation.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="npy-map"
                    >
                      {t.viewMap}
                    </a>
                  )}
                </Reveal>
              </div>
            </div>
          </section>

          {/* the dress code and the programme (the date and venue are on the card above) */}
          {hasDetails && (
            <section className="npy-section">
              <div className="npy-card npy-details">
                <img
                  src={asset("peony.webp")}
                  alt=""
                  aria-hidden="true"
                  className="npy-accent peony"
                  loading="lazy"
                />
                <Details
                  invitation={invitation}
                  t={t}
                  lang={lang}
                  birthday={birthday}
                />
              </div>
            </section>
          )}

          {photos.length > 0 && (
            <section className="npy-section" aria-label={t.ourMoments}>
              <div className="npy-card">
                <Reveal>
                  <h2 className="npy-eyebrow text-center">{t.ourMoments}</h2>
                  <span className="npy-rule" aria-hidden="true" />
                </Reveal>
                <div className={`npy-photos ${galleryClass(photos.length, 6)}`}>
                  {photos.map((p, i) => (
                    <Reveal
                      key={p.id}
                      variant="fade"
                      delay={i * 110}
                      className="npy-photo"
                    >
                      <img src={p.url} alt="" loading="lazy" />
                    </Reveal>
                  ))}
                </div>
              </div>
            </section>
          )}

          <section className="npy-section npy-last">
            <div className="npy-card npy-reply">
              <OpenReply
                invitation={invitation}
                t={t}
                lang={lang}
                rsvp={rsvp}
                id="npy-rsvp-h"
              />
              <Reveal className="npy-closing">
                <span className="npy-rule" aria-hidden="true" />
                {birthday ? (
                  <p className="npy-sign">{t.bdaySignoff}</p>
                ) : (
                  <p className="npy-sign">
                    {one} <span className="npy-and">{t.and}</span> {two}
                  </p>
                )}
                <img
                  src={asset("garland-center.webp")}
                  alt=""
                  aria-hidden="true"
                  className="npy-garland"
                  loading="lazy"
                />
                {guestName && (
                  <p className="npy-note-personal">
                    {t.personalNote(guestName)}
                  </p>
                )}
              </Reveal>
            </div>
          </section>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  );
}

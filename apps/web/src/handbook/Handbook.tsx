import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { book, figures, groups, searchBook } from "./book";
import "./handbook.css";

type Chapter = (typeof book)[number];
type Go = (chapter: Chapter, section?: number) => void;

function address(chapter: Chapter, section?: number) {
  const heading = section === undefined ? undefined : chapter.sections[section]?.heading;
  return heading
    ? chapter.id +
        "#" +
        heading
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/-$/, "")
    : chapter.id;
}

function Picture({ file, caption }: { file: string; caption: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const src = figures["../../../../docs/handbook/" + file]!;
  return (
    <figure>
      <button
        type="button"
        className="book-picture"
        aria-label={"Enlarge image · " + caption}
        onClick={() => ref.current?.showModal()}
      >
        <img src={src} alt={caption} />
      </button>
      <figcaption>{caption}</figcaption>
      <dialog ref={ref} className="book-zoom" aria-label="Enlarged illustration">
        <div>
          <p>{caption}</p>
          <button type="button" onClick={() => ref.current?.close()}>
            Close image
          </button>
        </div>
        <div className="book-pan">
          <img src={src} alt={caption} />
        </div>
      </dialog>
    </figure>
  );
}

// Only the handbook's small Markdown subset is supported. Render text as
// React nodes, never as HTML. Links can only open another chapter.
function Block({ text, go }: { text: string; go: Go }) {
  const figure = /^!\[(.+)\]\((images\/[\w-]+\.png)\)$/.exec(text);
  if (figure) return <Picture file={figure[2]!} caption={figure[1]!} />;
  function inline(line: string) {
    return line.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([\w-]+\.md\))/g).map((part, i) => {
      if (part.startsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
      const link = /^\[(.+)\]\(([\w-]+)\.md\)$/.exec(part);
      const target = link && book.find((c) => c.id === link[2]);
      if (target)
        return (
          <button type="button" className="book-link" key={i} onClick={() => go(target)}>
            {link[1]}
          </button>
        );
      return part;
    });
  }
  if (text.startsWith("### ")) return <h3>{inline(text.slice(4))}</h3>;
  if (text.startsWith("> ")) return <p className="book-note">{inline(text.slice(2))}</p>;
  const lines = text.split(/\r?\n/);
  if (text.startsWith("|")) {
    const cells = (row: string) =>
      row
        .slice(1, -1)
        .split("|")
        .map((cell) => inline(cell.trim()));
    return (
      <div className="book-scroll">
        <table>
          <thead>
            <tr>
              {cells(lines[0]!).map((cell, i) => (
                <th key={i} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.slice(2).map((row, i) => (
              <tr key={i}>
                {cells(row).map((cell, j) =>
                  j === 0 ? (
                    <th scope="row" key={j}>
                      {cell}
                    </th>
                  ) : (
                    <td key={j}>{cell}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (/^(?:\d+\.|-) /.test(text)) {
    const List = text.startsWith("-") ? "ul" : "ol";
    return (
      <List>
        {lines.map((line, i) => (
          <li key={i}>{inline(line.replace(/^(?:\d+\.|-) /, ""))}</li>
        ))}
      </List>
    );
  }
  return <p>{inline(text)}</p>;
}

export default function Handbook({ start, close }: { start: string; close?: (id: string) => void }) {
  const [chapter, setChapter] = useState(() => book.find((c) => c.id === start.split("#")[0]) ?? book[0]!);
  const [query, setQuery] = useState("");
  const [contents, setContents] = useState(false);
  const article = useRef<HTMLElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [destination, setDestination] = useState<{ section?: number }>(() => {
    const section = chapter.sections.findIndex((_, index) => address(chapter, index) === start);
    return section < 0 ? {} : { section };
  });
  const place = address(chapter, destination.section);
  const standalone = !close;
  const results = searchBook(query);
  const position = book.indexOf(chapter);
  const number = chapter.id.slice(0, 2);
  const go: Go = (next, section) => {
    setContents(false);
    setChapter(next);
    setDestination(section === undefined ? {} : { section });
    if (!close) history.replaceState(null, "", "?handbook=" + address(next, section));
  };
  useLayoutEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useLayoutEffect(() => {
    const panel = article.current!;
    const target =
      destination.section === undefined
        ? panel.querySelector("h1")
        : panel.querySelectorAll("h2")[destination.section];
    target?.focus({ preventScroll: true });
    if (standalone) document.title = chapter.title + " · Senscope handbook";
    if (!target || destination.section === undefined) {
      panel.scrollTop = 0;
      return;
    }
    panel.scrollTop = target.offsetTop - 20;
    // Keep a search hit in view when preceding illustrations finish loading.
    // Do not move the reader back after they start scrolling.
    const top = panel.scrollTop;
    let active = true;
    const images = Array.from(panel.querySelectorAll<HTMLImageElement>("figure button img"));
    void Promise.allSettled(images.map((image) => image.decode?.())).then(() => {
      if (active && panel.scrollTop === top) panel.scrollTop = target.offsetTop - 20;
    });
    return () => {
      active = false;
    };
  }, [chapter, destination, standalone]);
  const reader = (
    <div className="book-reader" data-contents={contents}>
      <header className="book-bar">
        <strong>
          <img alt="" src={import.meta.env.BASE_URL + "senscope-icon.svg"} width="25" height="25" />
          Senscope handbook
        </strong>
        <button
          type="button"
          className="book-menu"
          aria-expanded={contents}
          onClick={() => {
            setContents(!contents);
            if (!contents) requestAnimationFrame(() => search.current?.focus());
          }}
        >
          {contents ? "Read" : "Contents"}
        </button>
        {close && (
          <a target="_blank" rel="noopener" href={"?handbook=" + place}>
            Open in new tab ↗
          </a>
        )}
        {close && (
          <button type="button" aria-label="Close handbook" onClick={() => close(place)}>
            Close ×
          </button>
        )}
      </header>
      <nav aria-label="Handbook contents" className="book-nav">
        <div className="book-search">
          <input
            ref={search}
            type="search"
            placeholder="Search the handbook"
            aria-label="Search the handbook"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && results[0]) go(results[0].chapter, results[0].section);
            }}
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                search.current?.focus();
              }}
            >
              Clear
            </button>
          )}
        </div>
        <div className="book-list">
          {query.trim() ? (
            <>
              <p role="status">
                {results.length
                  ? results.length + (results.length === 1 ? " matching section" : " matching sections")
                  : "No matches. Try “buttons”, “2IP” or “backup”."}
              </p>
              {results.map(({ chapter: c, section, heading }) => (
                <button type="button" key={c.id + section} onClick={() => go(c, section)}>
                  <span>
                    {heading}
                    <small>{c.title}</small>
                  </span>
                </button>
              ))}
            </>
          ) : (
            book.map((c) => (
              <Fragment key={c.id}>
                {groups[c.id.slice(0, 2)] && <p>{groups[c.id.slice(0, 2)]}</p>}
                <button type="button" aria-current={c === chapter ? "page" : undefined} onClick={() => go(c)}>
                  <span className="book-num">{c.id.slice(0, 2)}</span>
                  {c.title}
                </button>
              </Fragment>
            ))
          )}
        </div>
      </nav>
      <article ref={article} aria-label="Handbook chapter">
        <div className="book-paper" key={chapter.id}>
          <div className="book-kicker">
            Chapter {number} / {book.length}
          </div>
          <h1 tabIndex={-1}>{chapter.title}</h1>
          <div className="book-intro">
            <Block text={chapter.intro} go={go} />
          </div>
          <nav className="book-jump" aria-label="In this chapter">
            {chapter.sections.map(({ heading }, i) => (
              <button type="button" key={i} onClick={() => go(chapter, i)}>
                {heading}
              </button>
            ))}
          </nav>
          {chapter.sections.map(({ heading, blocks }, index) => (
            <section key={index}>
              <h2 tabIndex={-1}>{heading}</h2>
              {blocks.map((text, i) => (
                <Block key={i} text={text} go={go} />
              ))}
            </section>
          ))}
          <footer>
            {[book[position - 1], book[position + 1]].map(
              (c, i) =>
                c && (
                  <button type="button" key={c.id} onClick={() => go(c)}>
                    <small>{i === 0 ? "← Previous" : "Next →"}</small>
                    {c.title}
                  </button>
                ),
            )}
          </footer>
        </div>
      </article>
    </div>
  );
  if (!close) return reader;
  return (
    <dialog
      ref={modal}
      className="book-dialog"
      aria-label="Senscope handbook"
      onCancel={(event) => {
        if (event.target !== modal.current) return;
        event.preventDefault();
        close(place);
      }}
    >
      {reader}
    </dialog>
  );
}

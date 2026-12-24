import {RecordView} from "../workspaces/InspectionViews";
import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import { assertCompatibleRevision, revisionUpdateAvailability } from "@senscope/modifier-assets";
import { downloadJsonArtifact } from "../profile/profileReportDownload";
import { browserRevisionRegistry, type RevisionRecord, type RevisionRegistry } from "./registry";
import { constructPublication, preparePublication, type PublicationInput, type ModifierCaptureSource } from "./publication";

const identity = (record: RevisionRecord) => JSON.stringify([record.revision.lineage_id, record.revision.revision_id]);
const detail = (error: unknown) => error instanceof Error ? error.message : String(error);
type PendingPublication = Readonly<{ input: PublicationInput; record?: RevisionRecord }>;

export function ModifierRevisionPanel({ modifier, registry = browserRevisionRegistry }: { modifier: ModifierCaptureSource | undefined; registry?: RevisionRegistry }): ReactElement {
  const [records, setRecords] = useState<readonly RevisionRecord[]>();
  const known = useRef(records);
  known.current = records;
  const [custody, setCustody] = useState("Loading local revision registry");
  const [registryAvailable, setRegistryAvailable] = useState(false);
  const [busy, setBusy] = useState(true);
  const busyRef = useRef(true);
  const generation = useRef(0);
  const [lineage, setLineage] = useState("");
  const [predecessor, setPredecessor] = useState("");
  const [current, setCurrent] = useState<RevisionRecord>();
  const [pending, setPending] = useState<PendingPublication>();
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    const epoch = ++generation.current;
    busyRef.current = true;
    setBusy(true);
    setRegistryAvailable(false);
    setCustody("Loading local revision registry");
    try {
      const loaded = await registry.load();
      for (const record of loaded) {
        const previous = known.current?.find((item) => identity(item) === identity(record));
        if (previous) await assertCompatibleRevision(previous.revision, record.revision);
      }
      if (epoch !== generation.current) return;
      setRecords(loaded);
      setRegistryAvailable(true);
      setCustody("Local revision registry available");
    } catch (reason) {
      if (epoch === generation.current) setCustody(`Local revision registry unavailable: ${detail(reason)}. Prior known records remain in memory.`);
    } finally {
      if (epoch === generation.current) { busyRef.current = false; setBusy(false); }
    }
  }, [registry]);
  useEffect(() => { void refresh(); return () => { generation.current += 1; }; }, [refresh]);

  async function publish(input: PublicationInput, retained?: RevisionRecord): Promise<void> {
    const epoch = ++generation.current;
    busyRef.current = true;
    setBusy(true);
    setError(undefined);
    setRegistryAvailable(false);
    setCustody("Publishing an immutable revision to local custody");
    setMessage("");
    setPending(retained ? { input, record: retained } : { input });
    try {
      const record = retained ?? await constructPublication(input);
      if (epoch !== generation.current) return;
      setPending({ input, record });
      const next = await registry.admit(record);
      if (epoch !== generation.current) return;
      setRecords(next);
      setRegistryAvailable(true);
      setCustody("Local revision registry available");
      setCurrent(next.find((item) => identity(item) === identity(record)) ?? record);
      setPending(undefined);
      setMessage(`Stored immutable revision captured from ${record.revision.content.label}. Later Designer edits are separate.`);
    } catch (reason) {
      if (epoch === generation.current) {
        setRegistryAvailable(false);
        setCustody("Local revision registry correspondence unavailable after failed publication. Prior known records remain in memory.");
        setError(`Revision was not stored: ${detail(reason)}. The prior registry and inspected revision are unchanged. Retry the same capture or export its immutable bytes.`);
      }
    } finally {
      if (epoch === generation.current) { busyRef.current = false; setBusy(false); }
    }
  }
  function capture(existing: boolean): void {
    if (busyRef.current || pending) return;
    try {
      if (existing && !records?.some((record) => record.revision.lineage_id === lineage && record.revision.revision_id === predecessor)) throw new Error("Select a locally known lineage and predecessor explicitly.");
      const input = preparePublication(modifier, existing ? { lineage_id: lineage, predecessor_revision_id: predecessor } : undefined);
      void publish(input);
    } catch (reason) { setError(detail(reason)); }
  }
  function download(record: RevisionRecord): void {
    const result = downloadJsonArtifact({ filename: `senscope-modifier-revision-${record.revision.revision_id}.json`, value: record.revision });
    setMessage(result === "downloaded" ? "Immutable revision download started." : "Download unavailable. The exact revision JSON remains available below for manual copy.");
  }
  const lineages = [...new Set(records?.map((record) => record.revision.lineage_id) ?? [])];
  const disabled = busy || pending !== undefined || modifier === undefined;
  return (
    <section className="panel modifier-revisions" aria-labelledby="modifier-revisions-title" aria-busy={busy}>
      <div className="panel-heading"><div><p className="section-label">Reusable intent</p><h2 id="modifier-revisions-title">Reusable modifier revisions</h2></div></div>
      <p>Capture the saved neutral fields of <strong>{modifier?.label ?? "the unavailable selected modifier"}</strong>. A reusable lineage has its own identity; Profile-local IDs do not select a lineage.</p>
      <p role="status">{custody}</p>
      <div className="revision-actions">
        <button type="button" className="retry-button" disabled={disabled} onClick={() => capture(false)}>Create new reusable lineage</button>
        <button type="button" className="quiet-button" disabled={busy} onClick={() => { void refresh(); }}>Refresh local revisions</button>
      </div>
      <fieldset className="revision-publish-fields" disabled={disabled}>
        <legend>Publish to an existing lineage</legend>
        <label>Existing lineage<select aria-label="Existing reusable lineage" value={lineage} onChange={(event) => { setLineage(event.target.value); setPredecessor(""); }}><option value="">Choose a lineage explicitly</option>{lineages.map((id) => <option key={id} value={id}>{id}</option>)}</select></label>
        <label>Predecessor revision<select aria-label="Predecessor reusable revision" value={predecessor} onChange={(event) => setPredecessor(event.target.value)}><option value="">Choose a predecessor explicitly</option>{records?.filter((record) => record.revision.lineage_id === lineage).map((record) => <option key={record.revision.revision_id} value={record.revision.revision_id}>{record.revision.content.label} / {record.revision.revision_id}</option>)}</select></label>
        <button type="button" className="retry-button" disabled={!lineage || !predecessor} onClick={() => capture(true)}>Publish immutable revision</button>
      </fieldset>
      <p>History and update information cover locally known revisions only. Other history and external usages are unknown.</p>
      {records === undefined ? <p>Known revision history is unavailable.</p> : <label>Inspect locally known revision ({records.length})<select aria-label="Inspect locally known revision" value={current ? identity(current) : ""} disabled={busy} onChange={(event) => setCurrent(records.find((record) => identity(record) === event.target.value))}><option value="">Choose a revision to inspect</option>{records.map((record) => <option key={identity(record)} value={identity(record)}>{record.revision.content.label} / {record.revision.lineage_id} / {record.revision.revision_id}</option>)}</select></label>}
      {current && <section aria-label="Inspected immutable revision"><h3>Inspected immutable revision</h3><RevisionDetails record={current} known={registryAvailable ? records : undefined} /><button type="button" className="quiet-button" onClick={() => download(current)}>Download inspected revision</button></section>}
      {pending && <section className="revision-pending" aria-label="Unstored revision"><h3>Capture held in memory</h3><p>This capture keeps the exact selected source fields and identities. It has not been accepted into local custody.</p>{pending.record ? <><RevisionDetails record={pending.record} known={undefined} /><button type="button" className="quiet-button" onClick={() => download(pending.record!)}>Download unstored revision</button></> : <p>Immutable digest construction is pending or unavailable. The selected input remains in memory for retry.</p>}<button type="button" className="retry-button" disabled={busy} onClick={() => { if (!busyRef.current) void publish(pending.input, pending.record); }}>Retry same revision</button></section>}
      {error && <p className="error-block" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}

function RevisionDetails({ record, known }: { record: RevisionRecord; known: readonly RevisionRecord[] | undefined }): ReactElement {
  const revision = record.revision;
  const missing = Array.from({ length: 9 }, (_, index) => String(index + 1)).filter((key) => !(key in revision.content.outputs_by_direction));
  return <><dl className="revision-identities">
    <div><dt>Lineage</dt><dd><code>{revision.lineage_id}</code></dd></div>
    <div><dt>Revision</dt><dd><code>{revision.revision_id}</code></dd></div>
    <div><dt>Predecessor</dt><dd><code>{revision.predecessor_revision_id ?? "Not declared"}</code></dd></div>
    <div><dt>Full content SHA-256</dt><dd><code>{revision.content_sha256}</code></dd></div>
    <div><dt>Raw projection SHA-256</dt><dd><code>{revision.raw_projection_sha256}</code></dd></div>
    <div><dt>Completeness</dt><dd>{missing.length ? `Incomplete; missing directions ${missing.join(", ")}` : "Complete; all nine directions authored"}</dd></div>
    <div><dt>Symmetry intent</dt><dd>{revision.content.symmetry_mode}</dd></div>
    <div><dt>Notes</dt><dd>{revision.content.notes === undefined ? "Not authored (absent)" : JSON.stringify(revision.content.notes)}</dd></div>
    <div><dt>Origin Profile-local modifier ID</dt><dd>{record.origin?.profile_modifier_id ?? "Unavailable"}</dd></div>
    <div><dt>Locally known update state</dt><dd>{known ? revisionUpdateAvailability(known.map((item) => item.revision), revision) : "UNKNOWN (registry correspondence unavailable)"}</dd></div>
  </dl><details><summary>Exact immutable revision JSON</summary><RecordView text={JSON.stringify(revision, null, 2)} sourceField={{name:`Immutable revision JSON ${revision.revision_id}`,className:"revision-json"}} /></details></>;
}

import {richGlyphWireLimits as limits} from '@senscope/glyph-protocol/complete-package';
import {
    isAbi3NativeBody,hasAbi3PackageCapability,requireAbi3PackageCapability,
    isCompleteConfigContent,type CompleteConfigContent,prepareCompletePackageStatus,
    createCompletePackageExchange,createRichProfileStoreReadExchange,requireRichPackageCapability,
    captureCompleteConfigContent,type RichStoreRead,type CompletePackageReply
} from '@senscope/glyph-protocol/complete-package';
import { createRuntimeIdentityExchange, createProfileStoreStatusExchange, createProfileStoreListExchange, createProfileStoreReadExchange, type Bytes, type ReadExchange, type RuntimeIdentity, type StoreStatus, type StorePage, type DirectoryEntry, type StoreCommon } from '@senscope/glyph-protocol';
import { validateManagedGlyphWrapper } from '@senscope/glyph-native';
import { ByteTransport, browserEnvironment, type PortChoice, type ExchangeTraceEvent, type RawRxEvent } from './transport.js';
import type { ReadResponseOperation } from './response-deadline.js';

const ordinaryReadOperations = {
    IDENTITY: 'identity', STATUS: 'capacity-status', LIST: 'directory', READ: 'record',
} as const;
export type Diagnostic = Readonly<{
    code: string;
    message: string;
}>;
export type SessionPhase = 'disconnected' | 'opening' | 'connected_unverified' | 'identity_verified' | 'ready_read_only' | 'request_in_flight' | 'permission_required' | 'unsupported' | 'error' | 'quarantined' | 'closing';
export type DirectorySnapshot = Readonly<{
    kind: 'directory';
    epoch: number;
    capturedAt: string;
    storeIncarnation: number;
    storeGeneration: bigint;
    configGeneration: bigint;
    entries: readonly DirectoryEntry[];
}>;
export type NativeValidation = Readonly<{
    wrapper: 'valid' | 'failed' | 'unavailable';
    body: 'valid' | 'failed' | 'unavailable';
    message: string;
    encoding: 3 | undefined;
    engineAbi: 3 | undefined;
}>;
export type DeviceProfileSnapshot = Readonly<{
    kind: 'device_profile_snapshot';
    epoch: number;
    capturedAt: string;
    profileId: number;
    revision: bigint;
    schemaVersion: number;
    storeIncarnation: number;
    storeGeneration: bigint;
    configGeneration: bigint;
    wrapper: Bytes;
    body: Bytes | undefined;
    bodyUnavailableReason: string | undefined;
    native: NativeValidation;
    authoring?: Readonly<Pick<RichStoreRead, 'authoringState' | 'authoringMetadata' | 'recordSha256' | 'recordFormat'>>;
}>;
export type SessionSnapshot = Readonly<{
    phase: SessionPhase;
    epoch: number;
    operation: string | undefined;
    identity: RuntimeIdentity | undefined;
    status: StoreStatus | undefined;
    directory: DirectorySnapshot | undefined;
    profile: DeviceProfileSnapshot | undefined;
    diagnostic: Diagnostic | undefined;
    cleanupDiagnostic: Diagnostic | undefined;
    captureDiagnostic: Diagnostic | undefined;
    cleanupPending: boolean;
    progress: Readonly<{
        pages: number;
        entries: number;
    }> | undefined;
}>;
export type CaptureValue = null | string | number | boolean | readonly CaptureValue[] | Readonly<{
    [key: string]: CaptureValue;
}>;
export interface GlyphReadOnlySession {
    connect(choice?: PortChoice): Promise<void>;
    reconnectSelected?(): Promise<void>;
    disconnect(): Promise<void>;
    cancel(): void;
    getRuntimeIdentity(): Promise<RuntimeIdentity>;
    getProfileStoreStatus(): Promise<StoreStatus>;
    listProfiles(cursor?: number): Promise<StorePage>;
    listAllProfiles(): Promise<DirectorySnapshot>;
    readProfile(profileId: number): Promise<DeviceProfileSnapshot>;
    getSnapshot(): SessionSnapshot;
    subscribe(listener: () => void): () => void;
    getCapture(): CaptureValue;
}
export interface GlyphRichReadOnlySession extends GlyphReadOnlySession {
    getCompletePackageStatus(): Promise<CompletePackageReply>;
    readRichProfile(profileId: number, config?: CompleteConfigContent): Promise<DeviceProfileSnapshot>;
    readInstalledConfiguration(): Promise<Readonly<{directory:DirectorySnapshot; config:CompleteConfigContent}>>;
    readInstalledProfile(profileId: number, revision: bigint): Promise<InstalledProfileRead>;
}
export type InstalledProfileRead = Readonly<{
    directory: DirectorySnapshot;
    config: CompleteConfigContent;
    read: RichStoreRead;
}>;
class SessionFailure extends Error {
    constructor(readonly code: string, message: string) { super(message); this.name = 'GlyphReadOnlyError'; }
}
const diagnostic = (code: string, message: string): Diagnostic => Object.freeze({ code, message });
const normalized = (cause: unknown, fallback = 'REQUEST_FAILED'): Diagnostic => { const value = cause as {
    code?: unknown;
    message?: unknown;
} | null; return diagnostic(typeof value?.code === 'string' ? value.code : fallback, typeof value?.message === 'string' ? value.message : 'Read-only device request failed.'); };
function fail(code: string, message: string): never { throw new SessionFailure(code, message); }
const bytes = (value: Uint8Array): Bytes => Object.freeze(Array.from(value));
function plain(value: unknown): CaptureValue { if (value === undefined || value === null)
    return null; if (typeof value === 'bigint')
    return value.toString(); if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
    return value; if (Array.isArray(value))
    return Object.freeze(value.map(plain)); if (typeof value === 'object')
    return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, child]) => [key, plain(child)]))); return null; }
type Operation = 'PACKAGE_STATUS' | 'GET_CONFIG' | 'CONNECT' | 'IDENTITY' | 'STATUS' | 'LIST' | 'READ' | 'IMPORT_PROFILE';
type RecordCapture = {
    id: string;
    epoch: number;
    operation: Operation;
    token: string;
    startedAt: string;
    request: ReadExchange<unknown>['request'];
    txEvents: Readonly<{
        phase: ExchangeTraceEvent['phase'];
        frame: Bytes;
        at: string;
    }>[];
    rxChunks: Bytes[];
    exchange: ReadExchange<unknown>;
    wireOutcome: 'pending' | 'complete' | 'failed';
    methodOutcome: 'pending' | 'returned' | 'rejected';
    diagnostic: Diagnostic | undefined;
    wireResult: unknown;
};
type Context = {
    id: number;
    epoch: number;
    transportEpoch: number | undefined;
    operation: Operation;
    stop: 'cancel' | 'disconnect' | undefined;
    failure: Diagnostic | undefined;
    progress: Readonly<{
        pages: number;
        entries: number;
    }> | undefined;
    records: RecordCapture[];
    checkingFirmware?: boolean;
};
const statusNames: Readonly<Record<number, string>> = { 1: 'OK', 2: 'INVALID', 3: 'UNSUPPORTED', 4: 'NOT_FOUND', 5: 'REFERENCED', 6: 'CONFLICT', 7: 'FULL', 8: 'IO_FAILURE', 9: 'COMMIT_UNKNOWN', 10: 'TRANSACTION_EXPIRED', 11: 'TRANSACTION_ABORTED' };
const unsupportedFirmware = 'Unsupported or unverified Glyph firmware. Use Configurator mode on the first public Glyph Expanded beta or an approved compatible release. Before switching from official or development firmware, back up your data. Expanded Fresh Install erases settings and profiles.';
function requireExpanded(reply: RuntimeIdentity | CompletePackageReply): void {
    // The codec has already verified the full context or the complete set of
    // protocol-specific limits. Check every live episode, including recovery.
    const supported = 'kind' in reply ? reply.payload[18] === 2 :
        hasAbi3PackageCapability(reply) && reply.capabilities?.capabilityVersion === 4 &&
        reply.capabilities.capabilityBits === 0x3bff;
    if (!supported) fail('UNSUPPORTED_FIRMWARE', unsupportedFirmware);
}

export function makeInternalSession(transport: ByteTransport, nextToken: () => bigint,
    now: () => string = () => new Date().toISOString()): Readonly<{
    api: GlyphRichReadOnlySession;
    acceptIdle: (chunk: Uint8Array) => void;
    acceptRaw: (event: RawRxEvent) => void;
}> {
    let epoch = 0, sequence = 0, requestSequence = 0, current: Context | undefined, closing = false, cancelling = false, explicitDisconnected = false, lastFailureTransportEpoch: number | undefined;
    let identity: RuntimeIdentity | undefined, status: StoreStatus | undefined, directory: DirectorySnapshot | undefined, profile: DeviceProfileSnapshot | undefined, currentDiagnostic: Diagnostic | undefined, idleDiagnostic: Diagnostic | undefined;
    let completePackageStatus: CompletePackageReply | undefined;
    const usedTokens = new Set<bigint>(), listeners = new Set<() => void>(), history: RecordCapture[] = [], snapshots: unknown[] = [], idleChunks: unknown[] = [], captureFailures: unknown[] = [], transportRxChunks: unknown[] = [];
    const captureRequests = new Map<object, RecordCapture>();
    const failedCaptureEpochs = new Set<number>();
    const installedProfileConfigCaptures = new WeakSet<object>();
    let phase: SessionPhase = 'disconnected';
    let state: SessionSnapshot;
    function refresh(): void { const ts = transport.getSnapshot(); state = Object.freeze({ phase, epoch, operation: current?.operation, identity, status, directory, profile, diagnostic: currentDiagnostic, cleanupDiagnostic: ts.cleanupError ? normalized(ts.cleanupError) : undefined, captureDiagnostic: ts.captureError ? normalized(ts.captureError) : undefined, cleanupPending: !ts.ownershipReleased && ts.state !== 'connected' && ts.state !== 'opening', progress: current?.progress }); for (const listener of listeners) {
        try {
            listener();
        }
        catch { /* Presentation cannot acquire application ownership or interrupt cleanup. */ }
    } }
    function revoke(all = false): void { status = undefined; directory = undefined; profile = undefined; completePackageStatus = undefined; if (all)
        identity = undefined; }
    function contextual(ctx: Context): void { if (current !== ctx || ctx.stop || ctx.epoch !== epoch || (ctx.transportEpoch !== undefined && transport.getSnapshot().epoch !== ctx.transportEpoch))
        fail('CANCELLED', 'The request belongs to an invalidated session.'); }
    function requireTransport(): void { if (transport.getSnapshot().state !== 'connected')
        fail('DISCONNECTED', 'Connect Glyph explicitly before reading.'); }
    function requireIdentity(): void { requireTransport(); if (identity?.context !== 'configurator')
        fail('IDENTITY_REQUIRED', 'Verify a compatible Configurator identity before continuing.'); }
    function requireReady(): StoreStatus { requireIdentity(); if (!status?.ready)
        fail('STATUS_REQUIRED', 'Run a successful explicit STATUS before listing/reading.'); return status; }
    function allocate(): bigint { const value = nextToken(); if (typeof value !== 'bigint' || value <= 0n || value >= (1n << 64n))
        fail('TOKEN_EXHAUSTED', 'Token generator did not provide a nonzero uint64.'); if (usedTokens.has(value))
        fail('TOKEN_REUSED', 'A read correlation token was reused.'); usedTokens.add(value);return value; }
    function compatible(common: StoreCommon): void { if (common.recoveryFlags !== 0)
        fail('RECOVERY_REPORTED', 'Device reports recovery; read continuation is blocked.'); if (common.status !== 1)
        fail('DEVICE_REPORTED_ERROR', 'ProfileStore reported ' + (statusNames[common.status] ?? 'unknown status') + (common.diagnostic ? ': ' + common.diagnostic : '')); if (common.storeIncarnation === 0)
        fail('INCOMPATIBLE_RESPONSE', 'Store incarnation is unavailable.'); }
    function matchStore(common: StoreCommon, expected: StoreStatus | DirectorySnapshot): void { compatible(common); if (common.storeIncarnation !== expected.storeIncarnation || common.storeGeneration !== expected.storeGeneration || common.configGeneration !== expected.configGeneration)
        fail('STALE_SNAPSHOT', 'Store/Config snapshot changed. Run explicit STATUS and LIST again.'); }
    function settlePhase(): void { if (closing)
        return; const ts = transport.getSnapshot(); if (explicitDisconnected && ts.ownershipReleased) {
        phase = 'disconnected';
        return;
    } if (ts.state === 'quarantined') {
        phase = 'quarantined';
        return;
    } if (ts.state !== 'connected') {
        if (ts.state === 'opening')
            phase = 'opening';
        else if (ts.state === 'error')
            phase = 'error';
        else
            phase = 'disconnected';
        return;
    } phase = currentDiagnostic ? 'error' : status?.ready ? 'ready_read_only' : identity ? 'identity_verified' : 'connected_unverified'; }
    async function run<T>(operation: Operation, prepare: () => void, work: (ctx: Context) => Promise<T>): Promise<T> {
        if (current || closing)
            fail('BUSY', 'Another application operation owns the device session.');
        // A later ordinary wire-read attempt retires package seals even when
        // its own preparation fails before correlation allocation.
        prepare();
        const ctx: Context = { id: ++sequence, epoch, transportEpoch: operation === 'CONNECT' ? undefined : transport.getSnapshot().epoch, operation, stop: undefined, failure: undefined, progress: undefined, records: [] };
        current = ctx;
        phase = operation === 'CONNECT' ? 'opening' : 'request_in_flight';
        currentDiagnostic = undefined;
        refresh();
        try {
            contextual(ctx);
            const result = await work(ctx);
            contextual(ctx);
            for (const record of ctx.records)
                record.methodOutcome = 'returned';
            return result;
        }
        catch (cause) {
            const original = ctx.failure ?? normalized(cause);
            const negotiating = operation === 'IDENTITY' || operation === 'PACKAGE_STATUS' || ctx.checkingFirmware;
            const handshakeFailure = ['WRONG_COMMAND','WRONG_TOKEN','WRONG_IDENTITY','UNSUPPORTED_PROTOCOL',
                'UNCORRELATED_ERROR','MALFORMED_RESPONSE','TIMEOUT','PROTOCOL_FAILED'].includes(original.code) ||
                (original.code === 'REQUEST_FAILED' && original.message.startsWith('Complete package:'));
            const reason = negotiating && handshakeFailure
                ? diagnostic(original.code, unsupportedFirmware + ' ' + original.message) : original;
            for (const record of ctx.records) {
                record.methodOutcome = 'rejected';
                record.diagnostic = reason;
            }
            if (current === ctx && ctx.stop !== 'disconnect') {
                currentDiagnostic = ctx.stop === 'cancel' ? diagnostic('CANCELLED', 'Read-only request was cancelled.') : reason;
                revoke(operation === 'CONNECT' || negotiating || reason.code === 'UNSUPPORTED_FIRMWARE');
                if (reason.code === 'UNSUPPORTED' || reason.code === 'INSECURE' || reason.code === 'POLICY_BLOCKED' || reason.code === 'LOCK_UNAVAILABLE')
                    phase = 'unsupported';
                else if (reason.code === 'CHOOSER_CANCELLED')
                    phase = 'permission_required';
                else
                    phase = 'error';
            }
            throw new SessionFailure(reason.code, reason.message);
        }
        finally {
            if (current === ctx) {
                current = undefined;
                if (phase !== 'unsupported' && phase !== 'permission_required')
                    settlePhase();
                refresh();
            }
        }
    }
    async function perform<T>(ctx: Context, exchange: ReadExchange<T>,
        operation: ReadResponseOperation = ordinaryReadOperations[exchange.request.operation]): Promise<T> {
        contextual(ctx);
        const record: RecordCapture = { id: 'request-' + (++requestSequence), epoch: ctx.epoch, operation: ctx.operation, token: exchange.request.token.toString(), startedAt: now(), request: exchange.request, txEvents: [], rxChunks: [], exchange: exchange as ReadExchange<unknown>, wireOutcome: 'pending', methodOutcome: 'pending', diagnostic: undefined, wireResult: undefined };
        history.push(record);
        const captureId = Object.freeze({});
        captureRequests.set(captureId, record);
        ctx.records.push(record);
        try {
            const result = await transport.exchangeRead(operation, Uint8Array.from(exchange.request.frame), chunk => { try {
                const value = exchange.accept(chunk);
                return value === undefined ? { complete: false } : { complete: true, value };
            }
            catch (cause) {
                ctx.failure = normalized(cause);
                throw cause;
            } }, event => { record.txEvents.push(Object.freeze({ phase: event.phase, frame: bytes(event.bytes), at: now() })); }, captureId);
            record.wireOutcome = 'complete';
            record.wireResult = result;
            contextual(ctx);
            return result;
        }
        catch (cause) {
            record.wireOutcome = 'failed';
            record.diagnostic = ctx.failure ?? normalized(cause);
            throw cause;
        }
    }
    function observeTransport(): void { const ts = transport.getSnapshot(); if (ts.captureError && !failedCaptureEpochs.has(ts.epoch)) {
        failedCaptureEpochs.add(ts.epoch);
        captureFailures.push(Object.freeze({ epoch: ts.epoch, at: now(), diagnostic: normalized(ts.captureError) }));
    } if (ts.state === 'opening')
        phase = 'opening'; if (ts.state === 'error' || ts.state === 'quarantined' || ts.state === 'disconnected') {
        const firstFailure = lastFailureTransportEpoch !== ts.epoch;
        if (firstFailure) {
            lastFailureTransportEpoch = ts.epoch;
            ++epoch;
            revoke(true);
        }
        if (ts.error && !closing && (!explicitDisconnected || !ts.ownershipReleased) && (current?.failure || idleDiagnostic || !currentDiagnostic || firstFailure))
            currentDiagnostic = current?.failure ?? idleDiagnostic ?? normalized(ts.error);
        if (ts.state === 'quarantined')
            phase = 'quarantined';
        else if (ts.state === 'error')
            phase = 'error';
        else if (!closing)
            phase = 'disconnected';
    }
    else if (ts.state === 'connected' && !current)
        settlePhase(); if (closing && ts.state !== 'quarantined')
        phase = 'closing'; refresh(); }
    transport.subscribe(observeTransport);
    refresh();
    async function readSelectedProfile(profileId:number, rich:boolean, config?:CompleteConfigContent):Promise<DeviceProfileSnapshot> {
        let selected:DirectoryEntry,expected:DirectorySnapshot,packageStatus:CompletePackageReply|undefined;
        return run('READ', () => {
            requireReady();
            if (!directory || directory.epoch !== epoch)
                fail('DIRECTORY_REQUIRED', 'Complete a current explicit LIST before READ.');
            const entry = directory.entries.find(item => item.profileId === profileId);
            if (!entry) fail('PROFILE_NOT_LISTED', 'Select an ID from the current complete directory.');
            selected = entry;
            expected = directory;
            profile = undefined;
            if (rich) {
                packageStatus = completePackageStatus;
                if (!packageStatus)
                    fail('RICH_CAPABILITY_REQUIRED', 'Inspect the current Glyph package capability before rich READ.');
                requireRichPackageCapability(packageStatus);
                if (packageStatus.floor !== 2 || packageStatus.incarnation !== expected.storeIncarnation ||
                    BigInt(packageStatus.generation) !== expected.storeGeneration || BigInt(packageStatus.configCrc) !== expected.configGeneration ||
                    selected.payloadVersion !== 5)
                    fail('STALE_SNAPSHOT', 'A supported, current managed profile is required for rich READ.');
            }
        }, async ctx => {
            const token = allocate();
            const richResult = packageStatus ?
                await perform(ctx, createRichProfileStoreReadExchange(token, {
                    incarnation:packageStatus.incarnation,generation:packageStatus.generation,configCrc:packageStatus.configCrc,
                    id:profileId,revision:Number(selected.revision),
                }), 'rich-record') : undefined;
            const result = richResult ?? await perform(ctx, createProfileStoreReadExchange(token, profileId));
            contextual(ctx);
            matchStore(result, expected);
            if (result.revision !== selected.revision || result.profile?.schemaVersion !== selected.payloadVersion)
                fail('STALE_SNAPSHOT', 'READ revision/schema differs from the selected directory. Run STATUS/LIST again.');
            const p = result.profile!;
            let validation:NativeValidation;
            if (p.schemaVersion !== 5 || !p.body || !isAbi3NativeBody(p.body))
                fail('INCOMPATIBLE_RESPONSE', 'Expected a Glyph ABI3 profile.');
            if (rich) {
                const rows = config && isCompleteConfigContent(config) && config.facts.incarnation===result.storeIncarnation &&
                    BigInt(config.facts.crc)===result.configGeneration ? config.facts.rows.filter(row=>row.profileId===profileId) : [];
                const row = rows.length===1 ? rows[0] : undefined;
                if(!row || row.mode!==3 || row.engine!==1 || row.managedFormat!==1 ||
                    row.legacySelector || row.customSelector || row.keyboardSelector)
                    fail('MATCHING_CONFIG_REQUIRED','Routed native guarded READ requires its unique managed Ultimate Config row.');
                const native=await validateManagedGlyphWrapper(Uint8Array.from(p.wrapper),row);
                contextual(ctx);
                validation = Object.freeze({wrapper:'valid',body:'valid',message:'Exact native wrapper/body matched the guarded Config.',encoding:native.engineAbi,engineAbi:native.engineAbi});
            } else {
                validation = Object.freeze({wrapper:'unavailable',body:'unavailable',message:'Routed native inspection requires guarded READ and its matching Config.',encoding:undefined,engineAbi:undefined});
            }
            const authoring = richResult ? Object.freeze({
                authoringState:richResult.authoringState,authoringMetadata:richResult.authoringMetadata,
                recordSha256:richResult.recordSha256,recordFormat:richResult.recordFormat,
            }) : undefined;
            const selectedProfile = Object.freeze({kind:'device_profile_snapshot' as const,epoch:ctx.epoch,capturedAt:now(),profileId:result.profileId,
                revision:result.revision,schemaVersion:p.schemaVersion,storeIncarnation:result.storeIncarnation,
                storeGeneration:result.storeGeneration,configGeneration:result.configGeneration,wrapper:p.wrapper,body:p.body,
                bodyUnavailableReason:p.body===undefined?'No native payload body was reported.':undefined,native:validation,
                ...(authoring ? {authoring} : {}),
            });
            profile = selectedProfile;
            snapshots.push(Object.freeze({at:now(),epoch:ctx.epoch,value:selectedProfile}));
            return selectedProfile;
        });
    }
    async function readPackageStatus(ctx: Context, expected: StoreStatus) {
        const exchange = createCompletePackageExchange(prepareCompletePackageStatus(allocate(), 4));
        const {command} = exchange.request;
        if (command !== 9) throw Error('Package STATUS requires command 9.');
        ctx.checkingFirmware = true;
        const result = await perform(ctx, {
            ...exchange, request: Object.freeze({...exchange.request, command, operation:'STATUS'})
        }, 'package-status');
        requireExpanded(result);
        ctx.checkingFirmware = false;
        if (result.status !== 1 || result.logical !== 0 || result.fenced || ![1,2].includes(result.floor) ||
            result.incarnation !== expected.storeIncarnation || BigInt(result.generation) !== expected.storeGeneration ||
            BigInt(result.configCrc) !== expected.configGeneration)
            fail('STALE_SNAPSHOT', 'Package STATUS differs from the current healthy ProfileStore snapshot.');
        return result;
    }

    async function readInstalledProfileConfig(ctx: Context) {
        const captureId = Object.freeze({});
        installedProfileConfigCaptures.add(captureId);
        const frame: number[] = [];
        let sync = 0;
        let terminated = false;
        await transport.exchangeInstalledProfileConfig(chunk => {
            for (const byte of chunk) {
                if (!frame.length && byte === 0) {
                    if (++sync > 8) fail('INCOMPATIBLE_RESPONSE', 'Config synchronization limit exceeded.');
                    continue;
                }
                if (terminated || frame.length >= limits.configFrameBytes)
                    fail('INCOMPATIBLE_RESPONSE', 'Config response framing or extent differs.');
                frame.push(byte);
                terminated = byte === 0;
            }
            return terminated ? { complete: true, value: true } : { complete: false };
        }, captureId);
        contextual(ctx);
        const config = await captureCompleteConfigContent([Uint8Array.from(frame)]);
        contextual(ctx);
        return config;
    }

    const connectWith = (open: () => Promise<void>) => run('CONNECT', () => {
        if (!transport.getSnapshot().ownershipReleased) fail('BUSY', 'Previous device resources are still owned.');
        ++epoch; revoke(true); explicitDisconnected = false; cancelling = false; currentDiagnostic = undefined; idleDiagnostic = undefined;
    }, async (ctx) => {
        await open(); contextual(ctx); ctx.transportEpoch = transport.getSnapshot().epoch; phase = 'connected_unverified';
    });
    const api: GlyphRichReadOnlySession = Object.freeze({
        async connect(choice: PortChoice = 'choose'): Promise<void> {
            const selectedChoice: PortChoice = choice === 'choose' ? 'choose' : Object.freeze({ grantedIndex: choice.grantedIndex });
            return connectWith(() => transport.connect(selectedChoice));
        },
        async reconnectSelected(): Promise<void> { return connectWith(() => transport.reconnectSelected()); },
        async disconnect(): Promise<void> { if (closing)
            return transport.disconnect(); if (current)
            current.stop = 'disconnect'; ++epoch; revoke(true); closing = true; explicitDisconnected = true; currentDiagnostic = undefined; phase = 'closing'; refresh(); try {
            await transport.disconnect();
        }
        catch (cause) {
            currentDiagnostic = normalized(cause);
            phase = 'quarantined';
            throw new SessionFailure(currentDiagnostic.code, currentDiagnostic.message);
        }
        finally {
            closing = false;
            if (transport.getSnapshot().ownershipReleased)
                currentDiagnostic = undefined;
            settlePhase();
            refresh();
        } },
        cancel(): void { if (closing || (cancelling) || (transport.getSnapshot().ownershipReleased && !current))
            return; cancelling = true; if (current)
            current.stop = 'cancel'; ++epoch; revoke(true); currentDiagnostic = diagnostic('CANCELLED', 'Read-only session was cancelled.'); phase = 'error'; transport.cancel(); refresh(); },
        async getRuntimeIdentity(): Promise<RuntimeIdentity> { return run('IDENTITY', () => { requireTransport(); revoke(true); }, async (ctx) => { const result = await perform(ctx, createRuntimeIdentityExchange(allocate())); contextual(ctx); requireExpanded(result); identity = result; snapshots.push(Object.freeze({ at: now(), epoch: ctx.epoch, value: result })); if (result.context === 'recovery')
            currentDiagnostic = diagnostic('RECOVERY_CONTEXT', 'Recovery context verified; further reads are blocked.'); return result; }); },
        async getProfileStoreStatus(): Promise<StoreStatus> { return run('STATUS', () => { requireIdentity(); revoke(); }, async (ctx) => { const result = await perform(ctx, createProfileStoreStatusExchange(allocate())); contextual(ctx); status = result; snapshots.push(Object.freeze({ at: now(), epoch: ctx.epoch, value: result })); if (!result.ready)
            currentDiagnostic = diagnostic(result.recoveryFlags ? 'RECOVERY_REPORTED' : 'DEVICE_REPORTED_ERROR', 'ProfileStore status blocks read continuation' + (result.diagnostic ? ': ' + result.diagnostic : '.')); return result; }); },
        async listProfiles(cursor = 0): Promise<StorePage> { let expected: StoreStatus; return run('LIST', () => { expected = requireReady(); directory = undefined; profile = undefined; }, async (ctx) => { const page = await perform(ctx, createProfileStoreListExchange(allocate(), cursor)); contextual(ctx); matchStore(page, expected!); snapshots.push(Object.freeze({ at: now(), epoch: ctx.epoch, value: page })); return page; }); },
        async listAllProfiles(): Promise<DirectorySnapshot> { let expected: StoreStatus; return run('LIST', () => { expected = requireReady(); directory = undefined; profile = undefined; }, async (ctx) => { const entries: DirectoryEntry[] = [], ids = new Set<number>(), cursors = new Set<number>(); let cursor = 0; for (let pageNumber = 0; pageNumber < 8; ++pageNumber) {
            contextual(ctx);
            if (cursors.has(cursor))
                fail('MALFORMED_DIRECTORY', 'Directory cursor cycled.');
            cursors.add(cursor);
            const page = await perform(ctx, createProfileStoreListExchange(allocate(), cursor));
            contextual(ctx);
            matchStore(page, expected!);
            for (const entry of page.entries) {
                if (ids.has(entry.profileId))
                    fail('MALFORMED_DIRECTORY', 'Duplicate profile ID across pages.');
                ids.add(entry.profileId);
                entries.push(entry);
            }
            if (entries.length > 64)
                fail('MALFORMED_DIRECTORY', 'Directory exceeds64 entries.');
            snapshots.push(Object.freeze({ at: now(), epoch: ctx.epoch, value: page }));
            ctx.progress = Object.freeze({ pages: pageNumber + 1, entries: entries.length });
            refresh();
            contextual(ctx);
            if (page.nextCursor === 0) {
                directory = Object.freeze({ kind: 'directory', epoch: ctx.epoch, capturedAt: now(), storeIncarnation: expected!.storeIncarnation, storeGeneration: expected!.storeGeneration, configGeneration: expected!.configGeneration, entries: Object.freeze(entries.slice()) });
                snapshots.push(Object.freeze({ at: now(), epoch: ctx.epoch, value: directory }));
                return directory;
            }
            cursor = page.nextCursor;
        } return fail('MALFORMED_DIRECTORY', 'Directory exceeded its bounded page budget.'); }); },
        async getCompletePackageStatus(): Promise<CompletePackageReply> {
            let expected: StoreStatus;
            return run('PACKAGE_STATUS', () => {
                expected = requireReady();
                completePackageStatus = undefined;
                profile = undefined;
            }, async ctx => {
                const result = await readPackageStatus(ctx, expected);
                completePackageStatus = result;
                snapshots.push(Object.freeze({at:now(),epoch:ctx.epoch,value:result}));
                return result;
            });
        },
        readProfile(profileId: number): Promise<DeviceProfileSnapshot> { return readSelectedProfile(profileId, false); },
        readRichProfile(profileId: number, config?: CompleteConfigContent): Promise<DeviceProfileSnapshot> { return readSelectedProfile(profileId, true, config); },
        async readInstalledConfiguration() {
            let listed: DirectorySnapshot;
            return run('GET_CONFIG', () => {
                requireReady();
                if (!directory || directory.epoch !== epoch)
                    fail('DIRECTORY_REQUIRED', 'Refresh the stored profiles before reading startup defaults.');
                listed = directory;
            }, async ctx => {
                const config = await readInstalledProfileConfig(ctx);
                if (config.facts.incarnation !== listed.storeIncarnation || BigInt(config.facts.crc) !== listed.configGeneration)
                    fail('STALE_SNAPSHOT', 'The controller configuration changed. Refresh the stored profiles.');
                return Object.freeze({directory:listed, config});
            });
        },
        async readInstalledProfile(profileId: number, revision: bigint): Promise<InstalledProfileRead> {
            let expected: StoreStatus;
            let listed: DirectorySnapshot;
            return run('IMPORT_PROFILE', () => {
                expected = requireReady();
                if (!directory || directory.epoch !== epoch)
                    fail('DIRECTORY_REQUIRED', 'Refresh the stored profile list before importing.');
                const entry = directory.entries.find(row => row.profileId === profileId);
                if (!entry || entry.revision !== revision)
                    fail('STALE_SNAPSHOT', 'The selected profile changed. Refresh the stored profile list.');
                if (entry.payloadVersion !== 5 || revision < 1n || revision >= 0xffffffffn)
                    fail('PROFILE_NOT_SUPPORTED', 'This saved profile format cannot be opened as an editable project.');
                listed = directory;
            }, async ctx => {
                const before = await readPackageStatus(ctx, expected);
                requireRichPackageCapability(before);
                if (before.floor !== 2)
                    fail('PROFILE_NOT_SUPPORTED', 'Guarded import requires the current managed profile format.');
                const config = await readInstalledProfileConfig(ctx);
                if (config.facts.crc !== before.configCrc || config.facts.incarnation !== before.incarnation ||
                    (config.facts.byteLength>limits.legacyConfigBodyBytes && before.capabilities?.capabilityVersion!==4))
                    fail('STALE_SNAPSHOT', 'Glyph configuration changed. Refresh the stored profile list.');
                const read = await perform(ctx, createRichProfileStoreReadExchange(allocate(), {
                    incarnation: before.incarnation,
                    generation: before.generation,
                    configCrc: before.configCrc,
                    id: profileId,
                    revision: Number(revision),
                }), 'rich-record');
                matchStore(read, listed);
                if (read.profileId !== profileId || read.revision !== revision || read.profile.schemaVersion !== 5)
                    fail('STALE_SNAPSHOT', 'Glyph returned a different saved profile.');
                requireAbi3PackageCapability(before);
                const after = await readPackageStatus(ctx, expected);
                if (after.floor !== before.floor || after.high !== before.high ||
                    after.capabilities?.capabilityVersion !== before.capabilities?.capabilityVersion ||
                    after.capabilities?.capabilityBits !== before.capabilities?.capabilityBits)
                    fail('STALE_SNAPSHOT', 'Glyph changed during import. Refresh the stored profile list.');
                return Object.freeze({directory: listed, config, read});
            });
        },
        getSnapshot: () => state,
        subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
        getCapture: () => plain({ format: 'senscope-glyph-read-only-capture', version: 1, notice: 'Recorded snapshots only; no continuous freshness or installed-build attestation. Hardware acceptance is separate.', statusDisclosure: 'STATUS may internally restore prior compact Config storage before responding; operation selection does not guarantee unchanged persistent storage.', capturedAt: now(), captureComplete: captureFailures.length === 0, captureFailures, current: state, requests: history.map(record => ({ ...record, exchange: undefined, request: { ...record.request, token: record.token }, decodedRecords: record.exchange.records(), pendingEncodedBytes: record.exchange.pendingBytes() })), snapshots, idleChunks, transportRxChunks })
    });
    return Object.freeze({ api, acceptRaw: (event: RawRxEvent) => {
            if (event.captureId && installedProfileConfigCaptures.has(event.captureId)) return;
            const chunk = bytes(event.bytes);
            const record = event.captureId ? captureRequests.get(event.captureId) : undefined;
            transportRxChunks.push(Object.freeze({ transportEpoch: event.epoch, requestId: record?.id, at: now(), pending: event.pending, cancelled: event.cancelled, chunk }));
            if (record) record.rxChunks.push(chunk);
        }, acceptIdle: (chunk: Uint8Array) => { idleChunks.push(Object.freeze({ epoch, at: now(), chunk: bytes(chunk) })); if (chunk.some(byte => byte !== 0)) {
            idleDiagnostic = diagnostic('EXTRA_RESPONSE', 'Unsolicited nonempty serial input invalidated this session.');
            throw new SessionFailure(idleDiagnostic.code, idleDiagnostic.message);
        } } });
}
function cryptoToken(): bigint { const words = new Uint32Array(2); globalThis.crypto.getRandomValues(words); return (BigInt(words[0]!) << 32n) | BigInt(words[1]!); }
export function createGlyphReadOnlySession(): GlyphRichReadOnlySession { let idle: (chunk: Uint8Array) => void = () => { };
    let raw: (event: RawRxEvent) => void = () => { }; const transport = new ByteTransport(browserEnvironment, chunk => idle(chunk), event => raw(event)); const internal = makeInternalSession(transport, cryptoToken); idle = internal.acceptIdle;
    raw = internal.acceptRaw; return internal.api; }

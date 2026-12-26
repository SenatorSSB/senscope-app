import {readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {downloadWholeSet,uploadWholeSet,wholeSetMatches} from '../../apps/web/src/builder/wholeSet.ts';
import {lightingWarning,readSetJson,requireSupportedButtons,setDigest,setInventory,validateSet} from '../../apps/web/src/builder/abi3Set.ts';
import {check} from './inputs.mjs';
import {withGlyphPort} from './glyph-serial.mjs';

export const glyphCommands = {
  'glyph-download': {files:0,options:['port','out']},
  'glyph-status': {files:'optional',options:['port']},
  'glyph-upload': {files:1,options:['port','from-version','confirm']},
};

async function saveNew(file, set) {
  const bytes = Buffer.from(JSON.stringify(set));
  await writeFile(file, bytes, {flag:'wx',mode:0o600,flush:true});
  check(bytes.equals(await readFile(file)), 'Could not verify the local copy. Check the destination folder.');
}

async function retain(file, set, digest) {
  const retained = join(dirname(file),'glyph-retry-'+digest+'.json');
  try {
    await saveNew(retained,set);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    check((await readFile(retained)).equals(Buffer.from(JSON.stringify(set))),
      'The existing retry copy does not match the proposed upload. Choose a fresh private folder.');
  }
  return retained;
}

export async function runGlyph(command, file, options, root) {
  const upload = command === 'glyph-upload';
  const download = command === 'glyph-download';
  const from = options['from-version'];
  if (download) check(options.out, 'Choose a new file with --out.');
  const set = file ? await validateSet(readSetJson(await readFile(file)), !upload) : undefined;
  const digest = set && await setDigest(set);
  if (upload) {
    check(from === 'recovery' || /^[a-f0-9]{64}$/.test(from ?? ''),
      'Use --from-version with the version from glyph-download or glyph-status.');
    check(set && options.confirm === digest,
      'Review all profiles, removals and defaults. Use --confirm with the exact set-validate digest.');
  }
  return withGlyphPort(root,options.port,async port=>{
    const current = await downloadWholeSet(port);
    const {version,recovery,stickClicks,animatedKeys} = current;
    const reviewed=set ?? current.set;
    const features={stickClicks,animatedKeys,
      ...(reviewed ? {lightingWarning:lightingWarning(reviewed,animatedKeys)} : {})};
    if (download) {
      check(current.set && !recovery, 'Glyph is in recovery. No file was written. Use glyph-status with your retained set.');
      // A downloaded set must have the same digest when reopened by set-validate.
      const saved = await validateSet(current.set);
      await saveNew(options.out,saved);
      return {status:'downloaded',version,...features,file:options.out,digest:await setDigest(saved),...setInventory(saved)};
    }
    const matched = Boolean(current.set && !recovery && set && await wholeSetMatches(set,current.set));
    if (!upload) {
      return {status:recovery?'recovery':!set?'ready':matched?'verified':'different',version,...features,
        digest,...(current.set && !recovery ? setInventory(current.set) : {})};
    }
    // A previous attempt may have completed even if the acknowledgement was lost.
    if (matched) return {status:'verified',version,digest,...features,written:false,...setInventory(current.set)};
    check(version === from && (recovery ? from === 'recovery' : current.set && from !== 'recovery'),
      'Glyph changed. Run glyph-status and review the current set or recovery state before another upload.');
    requireSupportedButtons(set,stickClicks);
    const retained = await retain(file,set,digest);
    try {
      const result = await uploadWholeSet(port,set,version);
      return {status:'verified',version:result.version,digest,retained,...features,written:true,...setInventory(result.set)};
    } catch (reason) {
      const error = Error(reason.message+' Upload unverified. Reconnect and run glyph-status with the retained file before retrying.');
      error.details = {status:'unverified',digest,retained};
      throw error;
    }
  });
}

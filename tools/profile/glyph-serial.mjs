import {spawn} from 'node:child_process';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {decodeWholeReply, encodeWholeRequest} from '@senscope/glyph-protocol/complete-package';

// Start an isolated interpreter only for an explicit device command. The worker
// never imports code from a project directory or interprets a shell command.
export async function withGlyphPort(root, port, work) {
  const interpreter = process.env.SENSCOPE_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const args = ['-I', '-B', '-u', join(root, 'tools/profile/glyph_serial.py')];
  if (port !== undefined) args.push(port);
  const child = spawn(interpreter, args, {cwd:root, windowsHide:true, stdio:['pipe','pipe','ignore']});
  let failure;
  const closed = new Promise(resolve => child.once('close', resolve));
  child.on('error', () => { failure = 'Could not start Python. Check SENSCOPE_PYTHON and the CLI setup.'; });
  child.stdin.on('error', () => { failure = 'The serial worker stopped accepting data.'; });
  const reader = createInterface({input:child.stdout});
  const lines = reader[Symbol.asyncIterator]();
  async function response() {
    // Includes the worker's bounded write and response timeouts.
    const timer = setTimeout(() => child.kill(), 70000);
    try {
      const {value,done} = await lines.next();
      if (done || failure) throw Error(failure ?? 'The serial worker stopped. Check the USB connection and Python setup.');
      const message = JSON.parse(value);
      if (typeof message.error === 'string') throw Error(message.error || 'Serial communication failed.');
      return message;
    } finally { clearTimeout(timer); }
  }
  try {
    if ((await response()).ready !== true) throw Error('Could not open a Glyph connection.');
    const exchange = async request => {
      child.stdin.write(Buffer.from(encodeWholeRequest(request)).toString('base64') + '\n');
      const {reply} = await response();
      if (typeof reply !== 'string') throw Error('Missing reply from Glyph.');
      return decodeWholeReply(Buffer.from(reply,'base64'));
    };
    return await work({exchange});
  } finally {
    child.stdin.end();
    const timer = setTimeout(() => child.kill(), 2000);
    try { await closed; } finally { clearTimeout(timer); reader.close(); }
  }
}

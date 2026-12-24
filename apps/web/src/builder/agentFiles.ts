export type FolderPicker = (options:{mode:"readwrite"}) => Promise<FileSystemDirectoryHandle>;

// Only address the named files in a handoff. Never enumerate the player's folder.
export async function writeOnce(folder:FileSystemDirectoryHandle, name:string, text:string) {
  const file=await folder.getFileHandle(name,{create:true});
  if ((await file.getFile()).size) throw Error("That handoff file already exists. Use a fresh private folder.");
  const output=await file.createWritable();
  try {
    await output.write(text);
    await output.close();
  } catch (reason) {
    await output.abort().catch(()=>undefined);
    throw reason;
  }
}

export async function readWhenReady(folder:FileSystemDirectoryHandle, name:string, limit:number) {
  try {
    const file=await (await folder.getFileHandle(name)).getFile();
    if (file.size>limit) throw Error("The returned file is too large.");
    if (file.size) return new Uint8Array(await file.arrayBuffer());
  } catch (reason) {
    if (!(reason instanceof DOMException && reason.name==="NotFoundError")) throw reason;
  }
  return undefined;
}

export async function verifyStart(folder:FileSystemDirectoryHandle, name:string, snapshot:string) {
  const original=await (await folder.getFileHandle(name)).getFile();
  if (original.size!==new TextEncoder().encode(snapshot).length || await original.text()!==snapshot)
    throw Error("The starting file changed. Share a fresh copy from Senscope.");
}
